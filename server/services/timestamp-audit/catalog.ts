import { z } from "zod";
import { field, id, revision as count } from "./fields";

const positive = z.number().int().positive().safe();
const counter = z.number().int().nonnegative().safe();
const batchPattern = /^taxonomy-move-\d{13}-[1-9]\d*$/;

// Bulk imports, candidate pairs and supplier requests without a returned
// link ID have no single row ID. Their exact fields define their scope.
function rule<T extends z.ZodRawShape>(
  status: string,
  fields: T,
  aggregateType?: string
) {
  return {
    status,
    after: z.strictObject({ status: z.literal(status), ...fields }),
    aggregateType,
  };
}
const itemSupplier = { itemId: positive, supplierId: positive };
export const catalogRules = {
  "catalog.items.create": rule("created", {}),
  "catalog.items.update": rule("update_accepted", {}),
  "catalog.items.reactivate": rule("reactivated", {}),
  "catalog.nodes.create": rule("created", {}),
  "catalog.nodes.update": rule("update_accepted", {}),
  "catalog.nodes.reactivate": rule("reactivated", {}),
  "catalog.units.create": rule("created", {}),
  "catalog.units.update": rule("update_accepted", {}),
  "catalog.units.reactivate": rule("reactivated", {}),
  "catalog.suppliers.create": rule("created", {}),
  "catalog.suppliers.update": rule("update_accepted", {}),
  "catalog.itemCandidates.linkExisting": rule("item_linked", {
    candidateId: positive,
  }),
  "catalog.suppliers.candidates.linkExisting": rule("supplier_linked", {
    candidateId: positive,
  }),
  "catalog.itemSuppliers.assign": rule("link_saved", {
    ...itemSupplier,
    action: z.enum(["created", "updated"]),
  }),
  "catalog.itemSuppliers.remove": rule(
    "removal_accepted",
    itemSupplier,
    "catalog_item_supplier_pair"
  ),
  "catalog.itemSuppliers.setPreferred": rule(
    "preference_accepted",
    itemSupplier,
    "catalog_item_supplier_pair"
  ),
  "catalog.importExport.importCommit": rule(
    "import_processed",
    { taxonomyCount: counter, itemsCount: counter },
    "catalog_import"
  ),
  "catalog.itemCandidates.approveNew": rule("item_approved", {
    candidateId: positive,
  }),
  "catalog.suppliers.candidates.approveNew": rule("supplier_approved", {
    candidateId: positive,
  }),
  "catalog.itemCandidates.markSameItem": rule("same_item", {
    secondaryCandidateId: positive,
  }),
  "catalog.itemCandidates.markNotSameItem": rule(
    "different_items",
    { candidateLowId: positive, candidateHighId: positive },
    "catalog_candidate_pair"
  ),
  "catalog.nodes.moveSubtree": rule("subtree_moved", {
    batchId: z.string().max(64).regex(batchPattern),
    oldParentId: positive.nullable(),
    targetParentId: positive.nullable(),
    nodeCount: positive,
    itemCount: counter,
  }),
  "catalog.items.delete": rule("deactivated", {}),
  "catalog.nodes.delete": rule("deactivated", {}),
  "catalog.units.delete": rule("deactivated", {}),
  "catalog.suppliers.delete": rule("deactivation_accepted", {}),
  "centerCategories.create": rule("created", {}),
  "centerCategories.update": rule("updated", {}),
  "centerCategories.delete": rule("delete_accepted", {}),
};
export function catalogRule(path: string) {
  return Object.hasOwn(catalogRules, path)
    ? catalogRules[path as keyof typeof catalogRules]
    : undefined;
}

// Only keep a presence flag for updates. A node's code is checked for
// equality by the router and excluded from its ordinary update payload.
const names = ["nameAr", "nameEn"];
const nodeFields = [...names, "nameUr", "isActive"];
const itemFields = [
  ...nodeFields,
  "descriptionAr",
  "descriptionEn",
  "descriptionUr",
  "nodeId",
  "unit",
  "manufacturer",
  "image",
];
const supplierFields = [
  ...names,
  "contactName",
  "phone",
  "email",
  "address",
  "taxNumber",
  "vatUnregistered",
  "commercialRegistration",
  "country",
  "notes",
  "isManufacturer",
  "isActive",
];
type Meta = {
  hasUpdate?: boolean;
  requestedId?: number;
  itemId?: number;
  supplierId?: number;
  taxonomyCount?: number;
  itemsCount?: number;
  candidateId?: number;
  otherCandidateId?: number;
  primaryCandidateId?: number;
  targetParentId?: number | null;
};
function length(value: unknown) {
  return Array.isArray(value) ? count(field(value, "length")) : undefined;
}
function parent(value: unknown) {
  return value === null ? null : id(value);
}
export function catalogInput(path: string, input: unknown): Meta {
  const read = (name: string) => field(input, name);
  const submitted = (keys: string[]) =>
    keys.some(key => read(key) !== undefined);
  switch (path) {
    case "catalog.items.update": {
      const code = read("code");
      return {
        hasUpdate:
          submitted(itemFields) ||
          (typeof code === "string" && code.trim().length > 0),
      };
    }
    case "catalog.nodes.update":
      return { hasUpdate: submitted(nodeFields) };
    case "catalog.units.update":
      return { hasUpdate: submitted(names) };
    case "catalog.suppliers.update":
      return { hasUpdate: submitted(supplierFields) };
    case "catalog.itemCandidates.linkExisting":
      return {
        candidateId: id(read("candidateId")),
        requestedId: id(read("catalogItemId")),
      };
    case "catalog.suppliers.candidates.linkExisting":
      return {
        candidateId: id(read("candidateId")),
        requestedId: id(read("supplierId")),
      };
    case "catalog.itemSuppliers.assign":
    case "catalog.itemSuppliers.remove":
    case "catalog.itemSuppliers.setPreferred":
      return { itemId: id(read("itemId")), supplierId: id(read("supplierId")) };
    case "catalog.importExport.importCommit": {
      const parsed = read("parsed");
      return {
        taxonomyCount: length(field(parsed, "taxonomyNodes")),
        itemsCount: length(field(parsed, "items")),
      };
    }
    case "catalog.nodes.moveSubtree":
      return { targetParentId: parent(read("targetParentId")) };
    case "catalog.itemCandidates.approveNew":
    case "catalog.suppliers.candidates.approveNew":
      return { candidateId: id(read("candidateId")) };
    case "catalog.itemCandidates.markSameItem":
    case "catalog.itemCandidates.markNotSameItem":
      return {
        candidateId: id(read("candidateId")),
        otherCandidateId: id(read("otherCandidateId")),
        primaryCandidateId: id(read("primaryCandidateId")),
      };
    default:
      return {};
  }
}

// Validate related fields again at the last boundary, even for a direct
// caller of the audit service. A preview never has a committed batch ID.
export function validCatalogSnapshot(
  path: string,
  target: number | undefined,
  after: unknown,
  actorId?: number
) {
  const read = (key: string) => field(after, key);
  switch (path) {
    case "catalog.itemCandidates.markSameItem":
      return read("secondaryCandidateId") !== target;
    case "catalog.itemCandidates.markNotSameItem":
      return Number(read("candidateLowId")) < Number(read("candidateHighId"));
    case "catalog.nodes.moveSubtree":
      return (
        !!actorId &&
        String(read("batchId")).endsWith("-" + actorId) &&
        read("targetParentId") !== target &&
        read("oldParentId") !== target &&
        read("targetParentId") !== read("oldParentId")
      );
    default:
      return true;
  }
}

function pending(reasonCode = "INCOMPLETE") {
  return { outcome: "not_completed" as const, reasonCode };
}
export function catalogDetails(
  path: string,
  target: number | undefined,
  meta: Meta,
  data: unknown,
  actorId: number
) {
  const status = catalogRule(path)!.status;
  const read = (key: string) => field(data, key);
  function done(details: Record<string, number | string | null> = {}) {
    const after = { status, ...details };
    return validCatalogSnapshot(path, target, after, actorId)
      ? { outcome: "success" as const, entityId: target, after }
      : pending();
  }
  if (path === "catalog.importExport.importCommit") {
    const taxonomyCount = count(read("taxonomyCount")),
      itemsCount = count(read("itemsCount"));
    if (
      read("success") !== true ||
      taxonomyCount === undefined ||
      itemsCount === undefined ||
      meta.taxonomyCount === undefined ||
      meta.itemsCount === undefined ||
      taxonomyCount > meta.taxonomyCount ||
      itemsCount > meta.itemsCount
    )
      return pending();
    if (taxonomyCount < meta.taxonomyCount || itemsCount < meta.itemsCount)
      return pending("PARTIAL");
    return done({ taxonomyCount, itemsCount });
  }
  if (
    path === "catalog.itemCandidates.markNotSameItem" ||
    path === "catalog.itemCandidates.markSameItem"
  ) {
    const a = meta.candidateId,
      b = meta.otherCandidateId;
    if (read("success") !== true || !a || !b || a === b) return pending();
    if (path === "catalog.itemCandidates.markNotSameItem")
      return done({
        candidateLowId: Math.min(a, b),
        candidateHighId: Math.max(a, b),
      });
    if (
      !target ||
      target !== meta.primaryCandidateId ||
      (target !== a && target !== b)
    )
      return pending();
    const secondaryCandidateId = target === a ? b : a;
    return read("secondaryCandidateId") === secondaryCandidateId
      ? done({ secondaryCandidateId })
      : pending();
  }
  if (
    path === "catalog.itemSuppliers.assign" ||
    path === "catalog.itemSuppliers.remove" ||
    path === "catalog.itemSuppliers.setPreferred"
  ) {
    const { itemId, supplierId } = meta;
    if (!itemId || !supplierId) return pending();
    if (path === "catalog.itemSuppliers.assign") {
      // The router labels both an edit and a restored link as "updated".
      const action = read("action");
      return target && (action === "created" || action === "updated")
        ? done({ itemId, supplierId, action })
        : pending();
    }
    // Both routes can acknowledge an unchanged or absent relationship.
    return read("success") === true ? done({ itemId, supplierId }) : pending();
  }
  if (!target) return pending();
  switch (path) {
    case "catalog.items.create":
    case "catalog.nodes.create":
    case "catalog.units.create":
    case "catalog.suppliers.create":
      return data === target ? done() : pending();
    case "catalog.items.reactivate":
    case "catalog.nodes.reactivate":
    case "catalog.units.reactivate":
      return data === undefined ? done() : pending();
    case "catalog.items.update":
    case "catalog.nodes.update":
    case "catalog.units.update":
      return meta.hasUpdate && data === undefined ? done() : pending();
    case "catalog.suppliers.update":
      return meta.hasUpdate && read("success") === true ? done() : pending();
    case "catalog.itemCandidates.linkExisting":
    case "catalog.suppliers.candidates.linkExisting":
      return read("success") === true &&
        meta.candidateId &&
        meta.requestedId === target
        ? done({ candidateId: meta.candidateId })
        : pending();
    case "catalog.nodes.moveSubtree": {
      const plan = read("plan"),
        batchId = read("batchId");
      const nodes = field(plan, "nodeChanges"),
        root = field(nodes, "0");
      const nodeCount = length(nodes),
        itemCount = length(field(plan, "itemChanges"));
      const oldParentId = parent(field(plan, "oldParentId")),
        targetParentId = meta.targetParentId;
      if (
        typeof batchId !== "string" ||
        !batchPattern.test(batchId) ||
        length(read("blockers")) !== 0 ||
        field(plan, "nodeId") !== target ||
        targetParentId === undefined ||
        oldParentId === undefined ||
        field(plan, "targetParentId") !== targetParentId ||
        !nodeCount ||
        itemCount === undefined ||
        length(field(plan, "subtreeNodeIds")) !== nodeCount ||
        field(root, "id") !== target ||
        field(root, "oldParentId") !== oldParentId ||
        field(root, "newParentId") !== targetParentId
      )
        return pending();
      return done({
        batchId,
        oldParentId,
        targetParentId,
        nodeCount,
        itemCount,
      });
    }
    case "catalog.itemCandidates.approveNew":
    case "catalog.suppliers.candidates.approveNew":
      return read("success") === true && meta.candidateId
        ? done({ candidateId: meta.candidateId })
        : pending();
    case "catalog.items.delete":
    case "catalog.nodes.delete":
    case "catalog.units.delete":
      return data === undefined ? done() : pending();
    case "catalog.suppliers.delete":
    case "centerCategories.delete":
      return read("success") === true ? done() : pending();
    case "centerCategories.create":
    case "centerCategories.update":
      return read("id") === target ? done() : pending();
    default:
      return pending();
  }
}
