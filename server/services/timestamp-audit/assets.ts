import { z } from "zod";
import { field, id } from "./fields";

const positive = z.number().int().positive().safe();
function outcome(status: string) {
  return { status, after: z.strictObject({ status: z.literal(status) }) };
}
const spareStatus = "spare_part_linked";
// A successful RPC may acknowledge a request without reporting affected rows.
export const assetRules = {
  "assetCategories.create": outcome("created"),
  "assetCategories.update": outcome("update_accepted"),
  "assetCategories.delete": outcome("delete_accepted"),
  "assets.create": outcome("created"),
  "assets.update": outcome("updated"),
  "assets.delete": outcome("delete_accepted"),
  "assets.updateRfid": outcome("rfid_update_accepted"),
  "assets.linkRfidTag": outcome("rfid_link_accepted"),
  "assetDocuments.updateRfid": outcome("rfid_update_accepted"),
  "assetDocuments.linkRfidTag": outcome("rfid_link_accepted"),
  "assetDocuments.renamePhoto": outcome("photo_rename_accepted"),
  "assets.addSparePart": {
    status: spareStatus,
    after: z.strictObject({
      status: z.literal(spareStatus),
      assetId: positive,
      inventoryItemId: positive,
    }),
  },
  "assets.removeSparePart": outcome("unlink_accepted"),
  "assets.calculateMetrics": outcome("metrics_calculated"),
  "attachments.add": outcome("attachment_added"),
  "attachments.delete": outcome("delete_accepted"),
};
export function assetRule(path: string) {
  return Object.hasOwn(assetRules, path)
    ? assetRules[path as keyof typeof assetRules]
    : undefined;
}
type Meta = { hasUpdate?: boolean; assetId?: number; inventoryItemId?: number };
const editable = [
  "name",
  "description",
  "category",
  "brand",
  "model",
  "serialNumber",
  "siteId",
  "sectionId",
  "locationDetail",
  "status",
  "purchaseCost",
  "warrantyNotes",
  "photoUrl",
  "notes",
  "rfidTag",
  "categoryId",
];
// Retain no file paths, tag values, personal data, descriptions or amounts.
export function assetInput(path: string, input: unknown): Meta {
  if (path === "assets.addSparePart")
    return {
      assetId: id(field(input, "assetId")),
      inventoryItemId: id(field(input, "inventoryItemId")),
    };
  if (path === "assets.update")
    return {
      hasUpdate:
        editable.some(key => field(input, key) !== undefined) ||
        // The router converts empty date strings to undefined.
        Boolean(field(input, "purchaseDate") || field(input, "warrantyExpiry")),
    };
  return {};
}

export function assetDetails(
  path: string,
  target: number | undefined,
  meta: Meta,
  data: unknown
) {
  const incomplete = {
    outcome: "not_completed" as const,
    reasonCode: "INCOMPLETE",
  };
  const rule = assetRule(path);
  if (!target || !rule) return incomplete;
  const status = rule.status;
  const done = {
    outcome: "success" as const,
    entityId: target,
    after: { status },
  };
  switch (path) {
    case "assetCategories.create":
    case "assetCategories.update":
    case "assetCategories.delete":
    case "assets.create":
    case "attachments.add":
      return field(data, "id") === target ? done : incomplete;
    case "assets.update":
      // updateAsset may return { success: true } when its follow-up read found no row.
      return meta.hasUpdate && field(data, "id") === target ? done : incomplete;
    case "assets.addSparePart": {
      const { assetId, inventoryItemId } = meta;
      return assetId && inventoryItemId && field(data, "id") === target
        ? { ...done, after: { status, assetId, inventoryItemId } }
        : incomplete;
    }
    case "assets.calculateMetrics":
      // The service returns the metrics row it read before writing the new values.
      return field(data, "assetId") === target && id(field(data, "id"))
        ? done
        : incomplete;
    case "assetDocuments.renamePhoto": {
      const url = field(data, "url");
      const prefix = "/api/media?key=";
      return typeof url === "string" &&
        url.startsWith(prefix) &&
        url.length > prefix.length
        ? done
        : incomplete;
    }
    case "assets.delete":
    case "assets.updateRfid":
    case "assets.linkRfidTag":
    case "assetDocuments.updateRfid":
    case "assetDocuments.linkRfidTag":
    case "assets.removeSparePart":
    case "attachments.delete":
      return field(data, "success") === true ? done : incomplete;
    default:
      return incomplete;
  }
}
