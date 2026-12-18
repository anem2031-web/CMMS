import { z } from "zod";
import { field } from "./fields";

// Only reviewed translation keys may be stored verbatim. A contract test
// compares this allowlist with the engine without loading that engine here.
const reviewed: Readonly<Record<string, readonly string[]>> = {
  TICKET: [
    "title",
    "description",
    "repairNotes",
    "inspectionNotes",
    "inspectionReturnReason",
    "justification",
    "triageNotes",
    "materialsUsed",
    "maintenanceRoutingNote",
  ],
  TICKET_ITEM: [
    "title",
    "description",
    "routingNote",
    "justification",
    "repairNotes",
    "materialsUsed",
  ],
  TICKET_TASK: ["title", "description"],
  TICKET_STATUS_HISTORY: ["notes"],
  TICKET_DEPARTMENT: ["routingNote", "organizationalTitle"],
  INSPECTION_RESULT: [
    "rootCause",
    "findings",
    "recommendedAction",
    "inspectionNotes",
    "returnReason",
  ],
  PO: ["notes", "accountingNotes", "managementNotes", "rejectionReason"],
  PO_ITEM: [
    "itemName",
    "description",
    "notes",
    "delegateChangeReason",
    "managementRejectionReason",
    "itemRevisionNote",
    "purchaseCancelReason",
    "returnReason",
  ],
  PO_BATCH: ["accountingNotes", "managementNotes", "rejectionReason"],
  PO_PACKAGE: ["notes"],
  PO_COMMENT: ["note"],
  PO_ITEM_HISTORY: ["note"],
  EXTERNAL_MAINTENANCE_JOB: [
    "assetName",
    "assetBeforeCondition",
    "warehouseNotes",
    "gateExitNotes",
    "gateEntryNotes",
    "returnCondition",
    "warehouseReturnNotes",
    "handoverNotes",
  ],
  DELIVERY_DOCUMENT: ["itemName", "notes"],
  RETURN_DOCUMENT: ["itemName", "reason"],
  INVENTORY: ["itemName", "description"],
  SITE: ["name"],
  SECTION: ["name"],
  ASSET: ["name", "description", "notes"],
  CENTER_CATEGORY: ["name"],
  ASSET_CATEGORY: ["name"],
  USER: ["name"],
  NOTIFICATION: ["title", "message"],
  PM_PLAN: ["title", "description"],
  PM_WORK_ORDER: ["title", "technicianNotes"],
  PM_RESULT: ["fixNotes"],
  PM_SESSION: ["generalNotes"],
  PM_CHECKLIST: ["text"],
  PMV2_SPECIALTY: ["name", "description"],
  PMV2_CHECKLIST: ["name", "description"],
  PMV2_CHECKLIST_ITEM: ["title"],
  PMV2_PROGRAM: ["title"],
  PMV2_TASK_ITEM: ["titleSnapshot"],
  PMV2_ITEM_ACTION: ["note"],
  TICKET_TEAM_ACTION: ["note"],
  PMV2_MATERIAL_REQUEST_ITEM: ["itemNameSnapshot"],
  PMV2_DAILY_REPORT_REVIEW: ["note"],
};

const status = "manual_override_accepted";
const target = z
  .strictObject({
    sourceType: z
      .string()
      .max(50)
      .regex(/^[a-zA-Z0-9_]+$/),
    fieldName: z.string().max(100),
    languageCode: z.enum(["ar", "en", "ur"]),
  })
  .refine(({ sourceType, fieldName }) => {
    const key = sourceType.toUpperCase();
    return Object.hasOwn(reviewed, key) && reviewed[key]!.includes(fieldName);
  });

export const overrideRule = {
  path: "translation.manualOverride",
  entityType: "translation_target",
  status,
  after: target.safeExtend({ status: z.literal(status) }),
};

export function overrideInput(input: unknown) {
  return target.safeParse({
    sourceType: field(input, "entityType"),
    fieldName: field(input, "fieldName"),
    languageCode: field(input, "languageCode"),
  }).data;
}

export function overrideDetails(
  entityId: number | undefined,
  meta: ReturnType<typeof overrideInput>,
  data: unknown
) {
  if (!entityId || !meta || field(data, "success") !== true)
    return { outcome: "not_completed" as const, reasonCode: "INCOMPLETE" };
  // The router acknowledges the request without returning a translation row or version.
  return { outcome: "success" as const, entityId, after: { status, ...meta } };
}
