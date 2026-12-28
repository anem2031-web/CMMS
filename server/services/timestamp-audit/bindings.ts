// Explicit keys only. Never infer an entity from an arbitrary "id" or a request URL.
// An input key is usable only after a successful RPC input validation and result.
export type Binding = {
  entityType: string;
  source: "input" | "result" | "keyed" | "aggregate";
  key: string;
  reference?: string;
};
function input(entityType: string, key = "id", reference?: string): Binding {
  return { entityType, source: "input", key, reference };
}
function result(entityType: string, key = "id", reference?: string): Binding {
  return { entityType, source: "result", key, reference };
}
const order = input("purchase_order");
const item = input("purchase_order_item", "itemId");
const bundle = input("pricing_bundle");
const draft = result("settlement_draft", "draftId");
const count = input("inventory_count", "operationId");
const countItem = result("count_item", "countItemId");
const receipt = result("warehouse_receipt", "receiptId", "receiptNumber");
const warehouseReturn = result("warehouse_return", "returnId", "returnNumber");
const operational = result("operational_issue", "id", "orderNumber");
const operationalOrder = input("operational_issue", "orderId");
const supplierCase = input("supplier_return_case", "caseId");
const assignment = input("ticket_team_assignment", "assignmentId");
const need = input("ticket_material_need", "needId");
const requirement = input("pmv2_request_item", "requestItemId");

const ticket = input("ticket");
const ticketByTicketId = input("ticket", "ticketId");
const ticketItem = input("ticket_item", "ticketItemId");

const plan = input("pmv2_plan", "planId");
const taskItem = input("pmv2_task_item", "taskItemId");

export const bindings: Readonly<Record<string, Binding>> = {
  "operationalIssues.create": operational,
  "operationalIssues.createPrepared": operational,
  "operationalIssues.approve": input("operational_issue"),
  "operationalIssues.cancel": input("operational_issue"),
  "operationalIssues.issue": operationalOrder,
  "operationalIssues.issuePrepared": operationalOrder,
  "operationalIssues.returnMaterial": operationalOrder,
  "operationalIssues.addToPurchaseDraft": input(
    "operational_issue_item",
    "itemId",
    "poNumber"
  ),

  "inventory.create": result("inventory"),
  "inventory.update": input("inventory"),
  "inventory.delete": input("inventory"),
  "inventory.addTransaction": input("inventory", "inventoryId"),
  "inventory.approveIssueUnitConversion": input("inventory", "inventoryId"),
  "inventory.matchCatalogIssueUnit": input("inventory", "inventoryId"),
  "inventory.deliverToRequester": input(
    "inventory",
    "inventoryId",
    "deliveryNumber"
  ),
  "warehouse.create": result("warehouse"),
  "warehouse.update": input("warehouse"),
  "warehouse.confirmDeliveryToWarehouse": item,
  "warehouse.confirmDeliveryToRequester": item,
  "warehouseIssueBatches.create": result(
    "warehouse_issue_batch",
    "id",
    "issueNumber"
  ),
  "transfers.createBatch": result("transfer_batch", "batchId", "batchNumber"),
  "disposal.create": result(
    "disposal",
    "disposalOperationId",
    "operationNumber"
  ),

  // The legacy procedure rejects calls. No inferred receipt is recorded.
  "warehouseReceipts.receiveFromPurchase": input(
    "purchase_order",
    "purchaseOrderId"
  ),
  "warehouseReceiptsV2.receiveStandaloneV2": receipt,
  "warehouseReceiptsV2.receiveFromPurchaseV2": receipt,
  "invoiceDraft.analyzeAndSave": result("ocr_job", "ocrJobId"),
  // One order can produce multiple draft receipts.
  "invoiceDraft.createDraft": input("purchase_order", "purchaseOrderId"),
  "invoiceDraft.updateDraftItem": input("receipt_item", "itemId"),
  "invoiceDraft.approveDraft": receipt,
  "warehouseReturns.create": warehouseReturn,
  "warehouseReturns.createRecipientReturn": warehouseReturn,
  "supplierReturns.create": result("supplier_return_case", "caseId"),
  "supplierReturns.command": supplierCase,
  "supplierReturns.chooseReplacement": supplierCase,
  "supplierReturns.cancelAfterRefund": supplierCase,
  "supplierReturns.confirmRefund": supplierCase,

  "inventoryCount.createOperation": result(
    "inventory_count",
    "operationId",
    "operationNumber"
  ),
  "inventoryCount.deleteOperation": count,
  "inventoryCount.completeOperation": count,
  "inventoryCount.openingBalanceImportCommit": input(
    "inventory_count",
    "operationId",
    "operationNumber"
  ),
  "inventoryCount.addItem": countItem,
  "inventoryCount.addNewItem": countItem,
  "inventoryCount.scanItem": countItem,
  "inventoryCount.scanLot": countItem,
  "inventoryCount.recordItem": input("count_item", "countItemId"),
  "inventoryCount.saveSettlementDraft": draft,
  "inventoryCount.submitSettlementDraft": draft,
  "inventoryCount.returnSettlementDraft": draft,
  "inventoryCount.approveSettlementDraft": result(
    "settlement_draft",
    "draftId",
    "settlementNumber"
  ),
  "inventoryCount.requestCountCorrection": draft,
  "inventoryCount.correctCount": draft,
  "inventoryCount.applySettlement": result(
    "settlement",
    "settlementId",
    "settlementNumber"
  ),

  "delegatePricingBundles.add": result("pricing_bundle"),
  "delegatePricingBundles.remove": bundle,
  "delegatePricingBundles.send": bundle,
  "delegatePricingBundles.approveAccounting": bundle,
  "delegatePricingBundles.approveManagement": bundle,
  "delegatePricingBundles.resumeApproval": bundle,
  "delegatePricingBundles.retrySync": bundle,
  "delegatePricingBundles.archive": bundle,
  "purchasePackages.create": result("purchase_package", "id", "packageNumber"),
  "purchasePackages.addOrder": input("purchase_package", "packageId"),
  "purchasePackages.removeOrder": input("purchase_order", "orderId"),
  "purchasePackages.delete": input("purchase_package"),
  "purchasePackages.submitPackageBatch": input(
    "purchase_package",
    "packageId",
    "submissionNumber"
  ),
  "purchasePackages.approveAccountingSubmission": result(
    "package_submission",
    "submissionId",
    "submissionNumber"
  ),
  "purchasePackages.approveManagementSubmission": result(
    "package_submission",
    "submissionId",
    "submissionNumber"
  ),
  "purchaseSpecifications.decide": result("inventory_lot"),
  "purchaseSupplyWait.save": item,
  "purchaseCategories.create": result("purchase_category"),
  "purchaseCategories.update": input("purchase_category"),
  "purchaseCategories.delete": input("purchase_category"),

  "purchaseOrders.create": result("purchase_order", "id", "poNumber"),
  "purchaseOrders.saveDraft": result("purchase_order", "id", "poNumber"),
  "purchaseOrders.submitDraft": order,
  "purchaseOrders.updateDraft": order,
  "purchaseOrders.update": order,
  "purchaseOrders.delete": order,
  "purchaseOrders.close": order,
  "purchaseOrders.reject": order,
  "purchaseOrders.requestRevision": order,
  "purchaseOrders.resubmit": order,
  "purchaseOrders.reviewItems": input("purchase_order", "poId"),
  "purchaseOrders.estimateCost": input("purchase_order", "purchaseOrderId"),
  "purchaseOrders.submitPricedBatch": result(
    "pricing_batch",
    "batchId",
    "batchNumber"
  ),
  "purchaseOrders.approveAccounting": order,
  "purchaseOrders.approveManagement": order,
  "purchaseOrders.approveAccountingBatch": input("pricing_batch", "batchId"),
  "purchaseOrders.approveManagementBatch": input("pricing_batch", "batchId"),
  "purchaseOrders.rejectAccountingBatchItem": item,
  "purchaseOrders.deleteItem": input("purchase_order_item"),
  "purchaseOrders.editItem": input("purchase_order_item"),
  "purchaseOrders.editAndResubmitReturnedItem": input("purchase_order_item"),
  "purchaseOrders.requestItemRevision": item,
  "purchaseOrders.resubmitItemRevision": item,
  "purchaseOrders.assignOwnDelegateItem": item,
  "purchaseOrders.requestDelegateChange": item,
  "purchaseOrders.resolveDelegateChange": item,
  "purchaseOrders.cancelItem": item,
  "purchaseOrders.cancelItemPurchase": item,
  "purchaseOrders.resubmitCancelledPurchase": item,
  "purchaseOrders.finalizeCancelledItem": item,
  "purchaseOrders.confirmItemPurchase": item,
  "purchaseOrders.confirmDeliveryToWarehouse": item,
  "purchaseOrders.confirmDeliveryToRequester": item,
  "purchaseOrders.issueLegacyTicketMaterial": result(
    "delivery_document",
    "deliveryDocumentId",
    "deliveryNumber"
  ),
  "purchaseOrders.deliverInventoryItem": input(
    "inventory",
    "inventoryId",
    "deliveryNumber"
  ),
  "purchaseOrders.deliverInventoryBook": input("catalog_item", "catalogItemId"),

  // Team work uses the assignment, not the parent ticket or an individual visit.
  "ticketTeamAssignments.assign": result(
    "ticket_team_assignment",
    "assignmentId",
    "ticketNumber"
  ),
  "ticketTeamExecution.startItem": assignment,
  "ticketTeamExecution.resumeItem": assignment,
  "ticketTeamExecution.outcome": assignment,
  "ticketTeamExecution.endVisit": assignment,
  "ticketTeamExecution.beginMaterialNeed": assignment,
  "ticketTeamExecution.registerMaterialNeed": assignment,
  "ticketTeamExecution.request": assignment,
  "ticketTeamExecution.review": assignment,
  // prepareSupply is a preview. These two commands act on an actual need.
  "ticketTeamExecution.resolve": need,
  "ticketTeamExecution.provide": need,

  // Warehouse-facing handoffs.
  "ticketTeamExecution.issue": need,
  "ticketTeamExecution.transferFromForm": result(
    "transfer_batch",
    "batchId",
    "batchNumber"
  ),
  "ticketTeamExecution.receive": need,
  "ticketTeamExecution.purchaseReceipt": input("ticket_supply", "supplyId"),
  "ticketTeamExecution.returnMaterial": need,
  "pmv2.warehouse.resolveMaterialIdentity": requirement,
  "pmv2.warehouse.prepareTransferHandoff": requirement,
  "pmv2.warehouse.preparePurchaseHandoff": requirement,
  "pmv2.warehouse.linkPurchaseOrder": input(
    "pmv2_request_item",
    "requestItemId",
    "poNumber"
  ),
  "pmv2.warehouse.linkConfirmedTransfers": requirement,
  "pmv2.warehouse.issueReadyRequirement": input(
    "pmv2_route_action",
    "routeDecisionActionId"
  ),
  "pmv2.warehouse.linkConfirmedDelivery": input(
    "pmv2_route_action",
    "routeDecisionActionId"
  ),
  "pmv2.warehouse.confirmPendingReturn": input(
    "pmv2_declaration_action",
    "declarationActionId"
  ),

  // Report and triage. The alternate creation endpoint can return a bare insert ID.
  "tickets.create": result("ticket", "id", "ticketNumber"),
  "tickets.createTicket": result("ticket"),
  "tickets.update": ticket,
  "tickets.delete": ticket,
  "tickets.submitForTriage": ticket,
  "tickets.triage": ticket,
  "tickets.triageMulti": ticket,
  "tickets.triageTicket": ticket,
  "tickets.approve": ticket,
  "tickets.assign": ticket,

  // A task may already have a child. Link the returned ticket, never its parent.
  "tickets.createDepartmentTask": result("ticket_task", "taskId"),
  "tickets.assignDepartmentTask": input("ticket_task", "taskId"),
  "tickets.promoteDepartmentTask": result("ticket", "ticketId", "ticketNumber"),

  // Inspection, execution and closure. An item and its ticket have independent IDs.
  "tickets.inspectTicket": ticket,
  "tickets.reviewInspection": ticket,
  "tickets.approveWork": ticket,
  "tickets.approveWorkForItem": ticketItem,
  "tickets.startRepair": ticket,
  "tickets.startRepairForItem": ticketItem,
  "tickets.requestPurchase": ticket,
  "tickets.completeRepair": ticket,
  "tickets.completeRepairForItem": ticketItem,
  "tickets.completeWithParts": ticket,
  "tickets.markRepaired": ticket,
  "tickets.markVerified": ticket,
  "tickets.markReadyForClosure": ticket,
  "tickets.closeTicketItem": ticketItem,
  "tickets.close": ticket,
  "tickets.closeBySupervisor": ticket,
  "tickets.finalClose": ticket,
  "tickets.closeParentTicket": ticket,
  "tickets.confirmCompletion": ticket,

  // IT material requests return an assignment. A returned purchase need has its own ID.
  "tickets.routeGeneralTicketToIt": ticketByTicketId,
  "tickets.claimItTicket": ticketByTicketId,
  "tickets.handoverItTicket": ticketByTicketId,
  "tickets.transferItTicket": ticket,
  "tickets.startItExecution": ticketByTicketId,
  "tickets.recordItExecutionOutcome": ticketByTicketId,
  "tickets.requestItMaterials": result(
    "ticket_team_assignment",
    "assignmentId"
  ),
  "tickets.submitItPurchaseNeed": ticketByTicketId,
  "tickets.returnItPurchaseNeed": input("it_purchase_need"),

  // Reviews concern a specific ticket item and the corresponding return record.
  "externalMaintenance.returnForRouteReview": ticketItem,
  "externalMaintenance.decideRouteReview": input(
    "external_route_review",
    "returnId"
  ),

  // Keep the external job as the target even when the response also includes a PO.
  "externalMaintenance.prepareByWarehouse": result(
    "external_maintenance_job",
    "jobId",
    "exitDocumentNumber"
  ),
  "externalMaintenance.decideDelegateReceipt": result(
    "external_maintenance_job",
    "jobId",
    "exitDocumentNumber"
  ),
  "externalMaintenance.approveGateExit": input(
    "external_maintenance_job",
    "jobId",
    "poNumber"
  ),
  "externalMaintenance.approveGateEntry": input(
    "external_maintenance_job",
    "jobId"
  ),
  "externalMaintenance.receiveByWarehouse": input(
    "external_maintenance_job",
    "jobId",
    "returnDocumentNumber"
  ),
  "externalMaintenance.handoverByWarehouse": input(
    "external_maintenance_job",
    "jobId",
    "handoverDocumentNumber"
  ),

  // Plan, item and target creations return their own IDs. Updates of a team
  // or program only acknowledge a request and require the input ID.
  "pmv2.simplified.create": result("pmv2_plan"),
  "pmv2.simplified.addItem": result("pmv2_plan_item"),
  "pmv2.simplified.updatePlan": result("pmv2_plan"),
  "pmv2.simplified.updateItem": result("pmv2_plan_item"),
  "pmv2.organization.teams.create": result("pmv2_team"),
  "pmv2.organization.teams.update": input("pmv2_team"),
  "pmv2.programs.create": result("pmv2_program"),
  "pmv2.programs.update": input("pmv2_program"),
  "pmv2.programs.targets.add": result("pmv2_program_target"),

  // Maintenance setup. Checklist entries have their own IDs, separate from
  // the containing checklist, simplified plan items and execution items.
  "pmv2.organization.specialties.create": result("pmv2_specialty"),
  "pmv2.organization.specialties.update": input("pmv2_specialty"),
  "pmv2.checklists.create": result("pmv2_checklist"),
  "pmv2.checklists.update": input("pmv2_checklist"),
  "pmv2.checklists.items.create": result("pmv2_checklist_item"),
  "pmv2.checklists.items.update": input("pmv2_checklist_item"),

  // PMV2 management operations with validated references instead of row IDs.
  "pmv2.monitoring.runAlertSweep": {
    entityType: "pmv2_alert_sweep",
    source: "keyed",
    key: "generatedAt",
  },
  "pmv2.monitoring.updateSlaRule": {
    entityType: "pmv2_sla_rule",
    source: "keyed",
    key: "roleKey",
  },
  "pmv2.scheduler.runForDate": {
    entityType: "pmv2_scheduler_run",
    source: "keyed",
    key: "date",
  },
  "pmv2.reports.clearReview": {
    entityType: "pmv2_daily_review",
    source: "keyed",
    key: "date",
  },
  "pmv2.reports.markReviewed": result("pmv2_daily_review"),
  "pmv2.organization.teams.members.add": result("pmv2_team_member"),
  "pmv2.organization.teams.members.deactivate": input("pmv2_team_member"),
  "pmv2.simplified.activate": plan,
  "pmv2.simplified.pause": plan,
  "pmv2.simplified.resume": plan,
  "pmv2.simplified.deletePlan": plan,
  "pmv2.simplified.disableItem": result("pmv2_plan_item"),

  // Actions on execution items, visit closure and the technician's own supply.
  "pmv2.technician.startItem": taskItem,
  "pmv2.technician.resumeItem": taskItem,
  "pmv2.technician.submitBasicResult": taskItem,
  "pmv2.technician.submitDependencyResult": taskItem,
  "pmv2.technician.endVisit": result("pmv2_visit", "visitId"),
  "pmv2.technician.submitMaterialNeed": taskItem,
  "pmv2.technician.submitAndReceiveMaterialNeed": taskItem,
  "pmv2.technician.receiveReadyMaterial": input(
    "pmv2_route_action",
    "routeDecisionActionId"
  ),

  // $value denotes a scalar ID in the declared source, never an object with an id.
  "catalog.items.create": result("catalog_item", "$value"),
  "catalog.items.update": input("catalog_item"),
  "catalog.items.reactivate": input("catalog_item", "$value"),
  "catalog.nodes.create": result("catalog_node", "$value"),
  "catalog.nodes.update": input("catalog_node"),
  "catalog.nodes.reactivate": input("catalog_node", "$value"),
  "catalog.units.create": result("catalog_unit", "$value"),
  "catalog.units.update": input("catalog_unit"),
  "catalog.units.reactivate": input("catalog_unit", "$value"),
  "catalog.suppliers.create": result("catalog_supplier", "$value"),
  "catalog.suppliers.update": input("catalog_supplier"),
  "catalog.itemCandidates.linkExisting": result(
    "catalog_item",
    "catalogItemId"
  ),
  "catalog.suppliers.candidates.linkExisting": result(
    "catalog_supplier",
    "supplierId"
  ),
  "catalog.itemSuppliers.assign": result("catalog_item_supplier"),
  "catalog.itemSuppliers.remove": {
    entityType: "catalog_item_supplier_pair",
    source: "aggregate",
    key: "itemId",
  },
  "catalog.itemSuppliers.setPreferred": {
    entityType: "catalog_item_supplier_pair",
    source: "aggregate",
    key: "itemId",
  },
  "catalog.items.delete": input("catalog_item", "$value"),
  "catalog.nodes.delete": input("catalog_node", "$value"),
  "catalog.units.delete": input("catalog_unit", "$value"),
  "catalog.suppliers.delete": input("catalog_supplier", "$value"),
  "catalog.nodes.moveSubtree": input("catalog_node", "nodeId"),
  "catalog.itemCandidates.approveNew": result("catalog_item", "catalogItemId"),
  "catalog.suppliers.candidates.approveNew": result(
    "catalog_supplier",
    "supplierId"
  ),
  "catalog.itemCandidates.markSameItem": result(
    "catalog_item_candidate",
    "primaryCandidateId"
  ),
  "catalog.itemCandidates.markNotSameItem": {
    entityType: "catalog_candidate_pair",
    source: "aggregate",
    key: "candidateId",
  },
  "catalog.importExport.importCommit": {
    entityType: "catalog_import",
    source: "aggregate",
    key: "parsed",
  },

  // Two public names point to the same router. Observe only the called name.
  "centerCategories.create": result("purchase_category"),
  "centerCategories.update": input("purchase_category"),
  "centerCategories.delete": input("purchase_category"),

  "assetCategories.create": result("asset_category"),
  "assetCategories.update": input("asset_category"),
  "assetCategories.delete": input("asset_category"),
  "assets.create": result("asset"),
  "assets.update": input("asset"),
  "assets.delete": input("asset"),
  "assets.updateRfid": input("asset"),
  "assets.linkRfidTag": input("asset", "assetId"),
  "assetDocuments.updateRfid": input("asset"),
  "assetDocuments.linkRfidTag": input("asset", "assetId"),
  "assetDocuments.renamePhoto": input("asset", "assetId"),
  "assets.addSparePart": result("asset_spare_part"),
  "assets.removeSparePart": input("asset_spare_part"),
  "assets.calculateMetrics": input("asset", "assetId"),
  "attachments.add": result("attachment"),
  "attachments.delete": input("attachment"),
  "maintenanceTeams.create": result("maintenance_team"),
  "maintenanceTeams.save": input("maintenance_team", "teamId"),
  "maintenanceTeams.setActive": input("maintenance_team", "teamId"),
  "maintenanceTeams.setMembership": input("maintenance_team", "teamId"),
  "sections.create": result("section"),
  "sections.update": input("section"),
  "sections.delete": input("section"),
  "sites.create": result("site"),
  "sites.update": input("site"),
  "sites.delete": input("site"),
  "technicians.create": result("technician"),
  "technicians.update": input("technician"),
  "technicians.delete": input("technician"),
  "users.updateSpecialty": input("user", "userId"),
  "improvementIdeas.create": result("improvement_idea", "id", "requestNumber"),
  "improvementIdeas.classify": input("improvement_idea"),
  "improvementIdeas.saveCostStudy": input("improvement_idea"),
  "improvementIdeas.savePlan": input("improvement_idea"),
  "improvementIdeas.decide": input("improvement_idea"),
  "improvementIdeas.linkToTicket": input("improvement_idea"),
  "improvementIdeas.linkToPurchaseOrder": input("improvement_idea"),
  "improvementIdeas.complete": input("improvement_idea"),
  "improvementIdeas.delete": input("improvement_idea"),
  "ticketTeamExecution.prepareSupply": result("ticket_material_need", "needId"),
  "translation.manualOverride": input("translation_target", "entityId"),
  "pscmDraftPricing.price": input("pscm_draft_pricing"),
  "pscmFulfillment.issue": input(
    "purchase_order_item",
    "purchaseOrderItemId",
    "deliveryNumber"
  ),
};
