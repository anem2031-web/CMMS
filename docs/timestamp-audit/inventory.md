# فهرس إجراءات CMMS وحقول الوقت

اقرأ [مفتاح التصنيف وحدود الحصر](01-current-state.md) قبل استخدام الفهرس. يصف عمود «المطلوب» مستوى مقترحًا للتوثيق. الشرطة في عمود «موضع تسجيل» تعني أن الفحص المحلي لم يجد أحد الاستدعاءات المحددة داخل التعريف نفسه، وقد تتولى الخدمة التسجيل.

المصدر هو نوع `appRouter` في [index.ts:93](../../server/routers/index.ts#L93). عدد الأسماء 794، ومواضع التعريف المختلفة 790. لا إجراءات في `assetMaintenance` حاليًا. المسارات التي تبدأ بـ `purchaseCategories` أسماء بديلة لـ `centerCategories`.

## التوزيع حسب الوحدة

| الوحدة | قراءات | تنفيذ | تتبّع مشروط | كل الأسماء |
|---|---|---|---|---|
| `systemUsage` | 2 | 1 | 0 | 3 |
| `yourWork` | 1 | 0 | 0 | 1 |
| `achievement` | 4 | 0 | 0 | 4 |
| `system` | 1 | 1 | 1 | 2 |
| `translation` | 6 | 4 | 0 | 10 |
| `auth` | 1 | 3 | 0 | 4 |
| `users` | 3 | 8 | 8 | 11 |
| `sites` | 1 | 3 | 3 | 4 |
| `sections` | 1 | 3 | 3 | 4 |
| `technicians` | 2 | 3 | 3 | 5 |
| `tickets` | 13 | 54 | 54 | 67 |
| `operationalIssues` | 9 | 7 | 7 | 16 |
| `delegatePricingBundles` | 6 | 9 | 9 | 15 |
| `pscmDraftPricing` | 2 | 1 | 1 | 3 |
| `approvedPricingDocuments` | 1 | 1 | 0 | 2 |
| `purchaseSpecifications` | 4 | 1 | 1 | 5 |
| `pscmFulfillment` | 2 | 1 | 1 | 3 |
| `purchaseSupplyWait` | 1 | 1 | 1 | 2 |
| `purchaseOrders` | 21 | 37 | 37 | 58 |
| `purchasePackages` | 5 | 7 | 7 | 12 |
| `centerCategories` | 1 | 3 | 3 | 4 |
| `purchaseCategories` | 1 | 3 | 3 | 4 |
| `deliveryDocuments` | 2 | 2 | 2 | 4 |
| `warehouseRequestDocuments` | 2 | 1 | 1 | 3 |
| `returnDocuments` | 1 | 1 | 1 | 2 |
| `inventory` | 14 | 9 | 9 | 23 |
| `warehouseReceipts` | 5 | 3 | 3 | 8 |
| `warehouseReceiptsV2` | 7 | 5 | 5 | 12 |
| `invoiceDraft` | 3 | 4 | 4 | 7 |
| `inventoryCount` | 10 | 19 | 19 | 29 |
| `warehouseReturns` | 3 | 4 | 4 | 7 |
| `supplierReturns` | 4 | 5 | 5 | 9 |
| `stock` | 2 | 0 | 0 | 2 |
| `warehouse` | 2 | 4 | 4 | 6 |
| `warehouseIssueBatches` | 2 | 3 | 3 | 5 |
| `transfers` | 2 | 2 | 2 | 4 |
| `disposal` | 2 | 2 | 2 | 4 |
| `inventoryReconciliation` | 1 | 0 | 0 | 1 |
| `assets` | 10 | 8 | 8 | 18 |
| `assetHistory` | 3 | 0 | 0 | 3 |
| `assetDocuments` | 0 | 3 | 3 | 3 |
| `nfc` | 1 | 1 | 1 | 2 |
| `inspectionResults` | 3 | 1 | 1 | 4 |
| `assetCategories` | 1 | 3 | 3 | 4 |
| `notifications` | 3 | 2 | 0 | 5 |
| `push` | 2 | 2 | 0 | 4 |
| `upload` | 0 | 1 | 1 | 1 |
| `attachments` | 2 | 2 | 2 | 4 |
| `reports` | 12 | 0 | 0 | 12 |
| `materialCosts` | 4 | 0 | 0 | 4 |
| `analytics` | 5 | 0 | 0 | 5 |
| `maintenanceReports` | 4 | 0 | 0 | 4 |
| `inventoryReports` | 8 | 0 | 0 | 8 |
| `ai` | 0 | 1 | 0 | 1 |
| `image` | 0 | 1 | 0 | 1 |
| `llm` | 0 | 1 | 0 | 1 |
| `dashboard` | 4 | 0 | 0 | 4 |
| `kpi` | 2 | 0 | 0 | 2 |
| `audit` | 1 | 1 | 0 | 2 |
| `backups` | 1 | 3 | 3 | 4 |
| `preventive` | 16 | 21 | 21 | 37 |
| `pmPlans` | 5 | 6 | 6 | 11 |
| `catalog` | 19 | 33 | 33 | 52 |
| `catalogIntegrationTokens` | 1 | 2 | 2 | 3 |
| `improvementIdeas` | 7 | 9 | 9 | 16 |
| `construction` | 31 | 47 | 47 | 78 |
| `externalMaintenance` | 7 | 8 | 8 | 15 |
| `pmv2` | 44 | 44 | 44 | 88 |
| `maintenanceTeams` | 1 | 4 | 4 | 5 |
| `ticketTeamAssignments` | 4 | 1 | 1 | 5 |
| `ticketTeamExecution` | 7 | 16 | 16 | 23 |

## مسجّل العمليات العام

| تصنيف المرور | عدد الأسماء |
|---|---|
| استقبال | 1 |
| قراءة | 358 |
| مشروط | 419 |
| مستثنى | 14 |
| دخول مستقل | 1 |
| مسار خاص | 1 |

## المستوى المقترح لمسارات tRPC

| المطلوب | عدد الأسماء |
|---|---|
| تقني | 6 |
| حساس | 29 |
| استعراض | 353 |
| نشاط | 7 |
| معاملة | 370 |
| وثيقة | 18 |
| خدمة | 11 |

## نقاط HTTP المباشرة والتكاملات

| الطريقة | المسار | المطلوب | موضع التعريف |
|---|---|---|---|
| GET | `/api/health` | تقني | [index.ts:362](../../server/_core/index.ts#L362) |
| GET | `/api/media` | وثيقة | [index.ts:456](../../server/_core/index.ts#L456) |
| POST | `/api/upload-url` | وثيقة | [index.ts:526](../../server/_core/index.ts#L526) |
| POST | `/api/upload` | وثيقة | [index.ts:551](../../server/_core/index.ts#L551) |
| GET | `/api/reports/inventory/foundation-preview.xlsx` | وثيقة | [index.ts:637](../../server/_core/index.ts#L637) |
| GET | `/api/reports/inventory/foundation-preview.pdf` | وثيقة | [index.ts:649](../../server/_core/index.ts#L649) |
| GET | `/api/reports/inventory/foundation-preview/print` | وثيقة | [index.ts:661](../../server/_core/index.ts#L661) |
| GET | `/api/reports/inventory/stock-balance.xlsx` | وثيقة | [index.ts:685](../../server/_core/index.ts#L685) |
| GET | `/api/reports/inventory/stock-balance.pdf` | وثيقة | [index.ts:697](../../server/_core/index.ts#L697) |
| GET | `/api/reports/inventory/stock-balance/print` | وثيقة | [index.ts:709](../../server/_core/index.ts#L709) |
| GET | `/api/reports/inventory/movements.xlsx` | وثيقة | [index.ts:740](../../server/_core/index.ts#L740) |
| GET | `/api/reports/inventory/movements.pdf` | وثيقة | [index.ts:752](../../server/_core/index.ts#L752) |
| GET | `/api/reports/inventory/movements/print` | وثيقة | [index.ts:764](../../server/_core/index.ts#L764) |
| GET | `/api/reports/inventory/valuation.xlsx` | وثيقة | [index.ts:789](../../server/_core/index.ts#L789) |
| GET | `/api/reports/inventory/valuation.pdf` | وثيقة | [index.ts:801](../../server/_core/index.ts#L801) |
| GET | `/api/reports/inventory/valuation/print` | وثيقة | [index.ts:813](../../server/_core/index.ts#L813) |
| GET | `/api/reports/inventory/valuation/by-warehouse.xlsx` | وثيقة | [index.ts:829](../../server/_core/index.ts#L829) |
| GET | `/api/reports/inventory/valuation/by-warehouse.pdf` | وثيقة | [index.ts:841](../../server/_core/index.ts#L841) |
| GET | `/api/reports/inventory/valuation/by-warehouse/print` | وثيقة | [index.ts:853](../../server/_core/index.ts#L853) |
| GET | `/api/reports/inventory/valuation/by-category.xlsx` | وثيقة | [index.ts:865](../../server/_core/index.ts#L865) |
| GET | `/api/reports/inventory/valuation/by-category.pdf` | وثيقة | [index.ts:877](../../server/_core/index.ts#L877) |
| GET | `/api/reports/inventory/valuation/by-category/print` | وثيقة | [index.ts:889](../../server/_core/index.ts#L889) |
| GET | `/api/reports/inventory/valuation/accounting-review.xlsx` | وثيقة | [index.ts:913](../../server/_core/index.ts#L913) |
| GET | `/api/reports/inventory/valuation/accounting-review.pdf` | وثيقة | [index.ts:925](../../server/_core/index.ts#L925) |
| GET | `/api/reports/inventory/valuation/accounting-review/print` | وثيقة | [index.ts:937](../../server/_core/index.ts#L937) |
| GET | `/api/reports/inventory/analytics.xlsx` | وثيقة | [index.ts:966](../../server/_core/index.ts#L966) |
| GET | `/api/reports/inventory/analytics.pdf` | وثيقة | [index.ts:978](../../server/_core/index.ts#L978) |
| GET | `/api/reports/inventory/analytics/print` | وثيقة | [index.ts:990](../../server/_core/index.ts#L990) |
| GET | `/api/export/tickets` | وثيقة | [index.ts:1002](../../server/_core/index.ts#L1002) |
| GET | `/api/export/purchase-orders` | وثيقة | [index.ts:1011](../../server/_core/index.ts#L1011) |
| GET | `/api/export/technician-performance` | وثيقة | [index.ts:1020](../../server/_core/index.ts#L1020) |
| GET | `/api/export/audit-log` | حساس | [index.ts:1032](../../server/_core/index.ts#L1032) |
| POST | `/api/export/inventory` | وثيقة | [index.ts:1076](../../server/_core/index.ts#L1076) |
| GET | `/api/export/preventive-plans` | وثيقة | [index.ts:1078](../../server/_core/index.ts#L1078) |
| GET | `/api/export/pm-work-orders` | وثيقة | [index.ts:1087](../../server/_core/index.ts#L1087) |
| GET | `/api/export/workflow-guide` | وثيقة | [index.ts:1096](../../server/_core/index.ts#L1096) |
| GET | `/api/export/pm-work-order/:id` | وثيقة | [index.ts:1106](../../server/_core/index.ts#L1106) |
| GET | `/api/export/my-items-pdf` | وثيقة | [index.ts:1118](../../server/_core/index.ts#L1118) |
| GET | `/api/achievement/tickets/:id/pdf` | وثيقة | [index.ts:1128](../../server/_core/index.ts#L1128) |
| GET | `/api/tickets/:id/pdf` | وثيقة | [index.ts:1132](../../server/_core/index.ts#L1132) |
| POST | `/api/export/html-to-pdf` | وثيقة | [index.ts:1177](../../server/_core/index.ts#L1177) |
| GET | `/api/export/po/:id/pdf` | وثيقة | [index.ts:1195](../../server/_core/index.ts#L1195) |
| GET | `/api/oauth/callback` | حساس | [oauth.ts:14](../../server/_core/oauth.ts#L14) |
| GET | `/api/v1/catalog/items` | استعراض | [catalogIntegrationRoutes.ts:164](../../server/services/catalog/catalogIntegrationRoutes.ts#L164) |
| GET | `/api/v1/catalog/pscm/items` | استعراض | [catalogIntegrationRoutes.ts:164](../../server/services/catalog/catalogIntegrationRoutes.ts#L164) |
| GET | `/api/v1/catalog/items/:itemId/image/:attachmentId` | وثيقة | [catalogIntegrationRoutes.ts:194](../../server/services/catalog/catalogIntegrationRoutes.ts#L194) |
| GET/HEAD | `/api/v1/pscm/references` | استعراض | [reference-routes.ts:47](../../server/services/pscm/reference-routes.ts#L47) |
| POST | `/api/v1/pscm/draft-pricing` | معاملة | [draft-pricing-routes.ts:22](../../server/services/pscm/draft-pricing-routes.ts#L22) |
| POST | `/api/v1/pscm/purchase-requests` | معاملة | [purchase-request-routes.ts:130](../../server/services/pscm/purchase-request-routes.ts#L130) |
| POST | `/api/v1/pscm/fulfillment` | استعراض | [purchase-request-routes.ts:156](../../server/services/pscm/purchase-request-routes.ts#L156) |
| POST | `/api/v1/pscm/material-costs` | استعراض | [purchase-request-routes.ts:157](../../server/services/pscm/purchase-request-routes.ts#L157) |

## المهام المتكررة

| الدالة | الفترة بالرمز | المطلوب | الموضع |
|---|---|---|---|
| `runTranslationRecovery` | `THIRTY_MINUTES` | آلي | [index.ts:1317](../../server/_core/index.ts#L1317) |
| `runTechnicianOverdueJob` | `ONE_HOUR` | آلي | [index.ts:1323](../../server/_core/index.ts#L1323) |
| `runPMAutomationJob` | `SIX_HOURS` | آلي | [index.ts:1329](../../server/_core/index.ts#L1329) |
| `runPmv2SchedulerJob` | `PMV2_ONE_HOUR` | آلي | [index.ts:1336](../../server/_core/index.ts#L1336) |
| `runPMWorkOrderReminderJob` | `TWO_HOURS` | آلي | [index.ts:1343](../../server/_core/index.ts#L1343) |
| `runSlaOverduePushJob` | `SIX_HOURS_MS` | آلي | [index.ts:1350](../../server/_core/index.ts#L1350) |
| `runBackupCleanupJob` | `ONE_DAY_MS` | آلي | [index.ts:1357](../../server/_core/index.ts#L1357) |
| `runConstructionAutomation` | `FIVE_MINUTES` | آلي | [index.ts:1364](../../server/_core/index.ts#L1364) |
| `pmv2AlertService.sweep` | `FIVE_MINUTES` | آلي | [alert-scheduler.ts:14](../../server/pmv2/monitoring/alert-scheduler.ts#L14) |

## مسارات الشاشات

| المسار | المكوّن | المطلوب عند الفتح المقصود | الموضع |
|---|---|---|---|
| `/login` | `Login` | استعراض | [App.tsx:101](../../client/src/App.tsx#L101) |
| `/` | `Home` | استعراض | [App.tsx:108](../../client/src/App.tsx#L108) |
| `/maintenance-teams` | `MaintenanceTeams` | استعراض | [App.tsx:109](../../client/src/App.tsx#L109) |
| `/maintenance-team-tickets` | `AssignedMaintenanceTickets` | استعراض | [App.tsx:110](../../client/src/App.tsx#L110) |
| `/tickets` | `Tickets` | استعراض | [App.tsx:111](../../client/src/App.tsx#L111) |
| `/delegate-pricing-bundles` | `DelegatePricingBundles` | استعراض | [App.tsx:112](../../client/src/App.tsx#L112) |
| `/pscm-draft-pricing` | `PscmDraftPricing` | استعراض | [App.tsx:113](../../client/src/App.tsx#L113) |
| `/operational-issues` | `OperationalIssues` | استعراض | [App.tsx:114](../../client/src/App.tsx#L114) |
| `/improvement-ideas` | `ImprovementIdeas` | استعراض | [App.tsx:115](../../client/src/App.tsx#L115) |
| `/tickets/new` | `CreateTicket` | استعراض | [App.tsx:116](../../client/src/App.tsx#L116) |
| `/tickets/inbox` | `TicketsInbox` | استعراض | [App.tsx:118](../../client/src/App.tsx#L118) |
| `/tickets/:id` | `TicketDetail` | استعراض | [App.tsx:119](../../client/src/App.tsx#L119) |
| `/achievement` | `Achievement` | استعراض | [App.tsx:120](../../client/src/App.tsx#L120) |
| `/your-work` | `YourWork` | استعراض | [App.tsx:121](../../client/src/App.tsx#L121) |
| `/system-usage` | `SystemUsage` | حساس | [App.tsx:122](../../client/src/App.tsx#L122) |
| `/purchase-orders` | `PurchaseOrders` | استعراض | [App.tsx:123](../../client/src/App.tsx#L123) |
| `/purchase-orders/new` | `CreatePurchaseOrder` | استعراض | [App.tsx:124](../../client/src/App.tsx#L124) |
| `/purchase-orders/edit-draft/:id` | `CreatePurchaseOrder` | استعراض | [App.tsx:125](../../client/src/App.tsx#L125) |
| `/purchase-packages/:id` | `PurchaseBatchDetail` | استعراض | [App.tsx:128](../../client/src/App.tsx#L128) |
| `/purchase-orders/:id` | `PurchaseOrderDetail` | استعراض | [App.tsx:129](../../client/src/App.tsx#L129) |
| `/purchase-cycle` | `PurchaseCycle` | استعراض | [App.tsx:130](../../client/src/App.tsx#L130) |
| `/external-maintenance` | `ExternalMaintenance` | استعراض | [App.tsx:131](../../client/src/App.tsx#L131) |
| `/documents` | `DocumentsCenter` | استعراض | [App.tsx:132](../../client/src/App.tsx#L132) |
| `/item-tracker` | `ItemTracker` | استعراض | [App.tsx:133](../../client/src/App.tsx#L133) |
| `/my-items` | `MyItems` | استعراض | [App.tsx:134](../../client/src/App.tsx#L134) |
| `/inventory` | `Inventory` | استعراض | [App.tsx:135](../../client/src/App.tsx#L135) |
| `/inventory-operations` | `InventoryOperations` | استعراض | [App.tsx:136](../../client/src/App.tsx#L136) |
| `/inventory-settlement-review` | `InventorySettlementReview` | استعراض | [App.tsx:137](../../client/src/App.tsx#L137) |
| `/inventory/reconciliation` | `InventoryReconciliation` | استعراض | [App.tsx:138](../../client/src/App.tsx#L138) |
| `/inventory/reports/stock-balance` | `InventoryStockBalanceReport` | استعراض | [App.tsx:139](../../client/src/App.tsx#L139) |
| `/inventory/reports/movements` | `InventoryMovementReport` | استعراض | [App.tsx:140](../../client/src/App.tsx#L140) |
| `/inventory/reports/valuation` | `InventoryValuationReport` | استعراض | [App.tsx:141](../../client/src/App.tsx#L141) |
| `/inventory/reports/analytics` | `InventoryAnalyticsReport` | استعراض | [App.tsx:142](../../client/src/App.tsx#L142) |
| `/inventory/reports` | `InventoryReportsCenter` | استعراض | [App.tsx:143](../../client/src/App.tsx#L143) |
| `/reports` | `Reports` | استعراض | [App.tsx:144](../../client/src/App.tsx#L144) |
| `/reports/technicians` | `TechnicianReport` | استعراض | [App.tsx:145](../../client/src/App.tsx#L145) |
| `/reports/purchase-cycle` | `PurchaseCycleReport` | استعراض | [App.tsx:146](../../client/src/App.tsx#L146) |
| `/reports/maintenance-cycle` | `MaintenanceCycleReport` | استعراض | [App.tsx:147](../../client/src/App.tsx#L147) |
| `/reports/section-report` | `SectionReport` | استعراض | [App.tsx:148](../../client/src/App.tsx#L148) |
| `/reports/preventive` | `PreventiveReport` | استعراض | [App.tsx:149](../../client/src/App.tsx#L149) |
| `/users` | `UsersPage` | استعراض | [App.tsx:150](../../client/src/App.tsx#L150) |
| `/sites` | `Sites` | استعراض | [App.tsx:151](../../client/src/App.tsx#L151) |
| `/sections` | `Sections` | استعراض | [App.tsx:152](../../client/src/App.tsx#L152) |
| `/technicians` | `Technicians` | استعراض | [App.tsx:153](../../client/src/App.tsx#L153) |
| `/notifications` | `Notifications` | استعراض | [App.tsx:154](../../client/src/App.tsx#L154) |
| `/audit-log` | `AuditLog` | استعراض | [App.tsx:155](../../client/src/App.tsx#L155) |
| `/ai-assistant` | `AIAssistant` | استعراض | [App.tsx:156](../../client/src/App.tsx#L156) |
| `/translation-monitor` | `TranslationMonitor` | استعراض | [App.tsx:157](../../client/src/App.tsx#L157) |
| `/backup` | `Backup` | استعراض | [App.tsx:158](../../client/src/App.tsx#L158) |
| `/assets` | `Assets` | استعراض | [App.tsx:159](../../client/src/App.tsx#L159) |
| `/assets/history` | `AssetHistory` | استعراض | [App.tsx:160](../../client/src/App.tsx#L160) |
| `/assets/metrics` | `AssetMetrics` | استعراض | [App.tsx:161](../../client/src/App.tsx#L161) |
| `/preventive` | `PreventiveMaintenance` | استعراض | [App.tsx:162](../../client/src/App.tsx#L162) |
| `/scheduled-maintenance/my-tasks` | `MyTasksPage` | استعراض | [App.tsx:163](../../client/src/App.tsx#L163) |
| `/scheduled-maintenance/warehouse-requests` | `WarehouseRequestsPage` | استعراض | [App.tsx:164](../../client/src/App.tsx#L164) |
| `/scheduled-maintenance/reports` | `Pmv2MaintenanceReports` | استعراض | [App.tsx:165](../../client/src/App.tsx#L165) |
| `/scheduled-maintenance` | `ScheduledMaintenance` | استعراض | [App.tsx:166](../../client/src/App.tsx#L166) |
| `/triage` | `TriageDashboard` | استعراض | [App.tsx:167](../../client/src/App.tsx#L167) |
| `/gate-security` | `GateSecurity` | استعراض | [App.tsx:168](../../client/src/App.tsx#L168) |
| `/scan-asset` | `ScanAsset` | استعراض | [App.tsx:169](../../client/src/App.tsx#L169) |
| `/reports/cost` | `CostReport` | استعراض | [App.tsx:170](../../client/src/App.tsx#L170) |
| `/asset/:id` | `AssetDetail` | استعراض | [App.tsx:171](../../client/src/App.tsx#L171) |
| `/tag/:rfidTag` | `NfcRedirect` | استعراض | [App.tsx:172](../../client/src/App.tsx#L172) |
| `/asset-categories` | `AssetCategories` | استعراض | [App.tsx:173](../../client/src/App.tsx#L173) |
| `/center-categories` | `PurchaseCategories` | استعراض | [App.tsx:174](../../client/src/App.tsx#L174) |
| `/purchase-categories` | `PurchaseCategories` | استعراض | [App.tsx:175](../../client/src/App.tsx#L175) |
| `/warehouse/receive` | `NotFound` | استعراض | [App.tsx:177](../../client/src/App.tsx#L177) |
| `/warehouse/receive-v2` | `WarehouseReceiveV2` | استعراض | [App.tsx:178](../../client/src/App.tsx#L178) |
| `/inventory/receive` | `InventoryStandaloneReceive` | استعراض | [App.tsx:179](../../client/src/App.tsx#L179) |
| `/warehouse/invoice-draft` | `NotFound` | استعراض | [App.tsx:185](../../client/src/App.tsx#L185) |
| `/warehouse/return` | `WarehouseReturn` | استعراض | [App.tsx:187](../../client/src/App.tsx#L187) |
| `/warehouses` | `Warehouses` | استعراض | [App.tsx:188](../../client/src/App.tsx#L188) |
| `/warehouse/transfer` | `WarehouseTransfer` | استعراض | [App.tsx:189](../../client/src/App.tsx#L189) |
| `/warehouse/issue` | `WarehouseIssue` | استعراض | [App.tsx:190](../../client/src/App.tsx#L190) |
| `/warehouse/returns` | `WarehouseReturnsList` | استعراض | [App.tsx:191](../../client/src/App.tsx#L191) |
| `/warehouse-returns-followup` | `WarehouseReturnFollowup` | استعراض | [App.tsx:192](../../client/src/App.tsx#L192) |
| `/returns-center` | `ReturnsCenter` | استعراض | [App.tsx:193](../../client/src/App.tsx#L193) |
| `/inspection-dashboard` | `Dashboard` | استعراض | [App.tsx:194](../../client/src/App.tsx#L194) |
| `/catalog` | `CatalogDashboard` | استعراض | [App.tsx:195](../../client/src/App.tsx#L195) |
| `/construction/tickets` | `ConstructionTickets` | استعراض | [App.tsx:197](../../client/src/App.tsx#L197) |
| `/construction` | `ConstructionDashboard` | استعراض | [App.tsx:198](../../client/src/App.tsx#L198) |
| `/construction/projects` | `ProjectsList` | استعراض | [App.tsx:199](../../client/src/App.tsx#L199) |
| `/construction/projects/new` | `ProjectForm` | استعراض | [App.tsx:200](../../client/src/App.tsx#L200) |
| `/construction/projects/:id/edit` | `ProjectForm` | استعراض | [App.tsx:201](../../client/src/App.tsx#L201) |
| `/construction/projects/:id` | `ProjectDetail` | استعراض | [App.tsx:202](../../client/src/App.tsx#L202) |
| `/construction/reports` | `ConstructionReports` | استعراض | [App.tsx:203](../../client/src/App.tsx#L203) |
| `/404` | `NotFound` | استعراض | [App.tsx:204](../../client/src/App.tsx#L204) |

## إجراءات systemUsage

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `systemUsage.record` | mutation | استقبال | تقني | [system-usage.router.ts:14](../../server/routers/system-usage.router.ts#L14) | — |
| `systemUsage.summary` | query | قراءة | حساس | [system-usage.router.ts:16](../../server/routers/system-usage.router.ts#L16) | — |
| `systemUsage.timeline` | query | قراءة | حساس | [system-usage.router.ts:18](../../server/routers/system-usage.router.ts#L18) | — |

## إجراءات yourWork

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `yourWork.list` | query | قراءة | استعراض | [your-work.router.ts:9](../../server/routers/your-work.router.ts#L9) | — |

## إجراءات achievement

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `achievement.tickets` | query | قراءة | استعراض | [achievement.router.ts:92](../../server/routers/achievement.router.ts#L92) | — |
| `achievement.ticketJourney` | query | قراءة | استعراض | [achievement.router.ts:96](../../server/routers/achievement.router.ts#L96) | — |
| `achievement.purchaseItems` | query | قراءة | استعراض | [achievement.router.ts:98](../../server/routers/achievement.router.ts#L98) | — |
| `achievement.purchaseItem` | query | قراءة | استعراض | [achievement.router.ts:119](../../server/routers/achievement.router.ts#L119) | — |

## إجراءات system

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `system.health` | query | قراءة | تقني | [systemRouter.ts:6](../../server/_core/systemRouter.ts#L6) | — |
| `system.notifyOwner` | mutation | مشروط | نشاط | [systemRouter.ts:16](../../server/_core/systemRouter.ts#L16) | — |

## إجراءات translation

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `translation.queueTranslation` | mutation | مستثنى | نشاط | [translation.ts:27](../../server/routers/translation/translation.ts#L27) | — |
| `translation.getEntityTranslations` | query | قراءة | استعراض | [translation.ts:49](../../server/routers/translation/translation.ts#L49) | — |
| `translation.getBatchTranslations` | query | قراءة | استعراض | [translation.ts:68](../../server/routers/translation/translation.ts#L68) | — |
| `translation.manualOverride` | mutation | مستثنى | معاملة | [translation.ts:87](../../server/routers/translation/translation.ts#L87) | — |
| `translation.getVersionHistory` | query | قراءة | استعراض | [translation.ts:119](../../server/routers/translation/translation.ts#L119) | — |
| `translation.retryFailed` | mutation | مستثنى | نشاط | [translation.ts:138](../../server/routers/translation/translation.ts#L138) | — |
| `translation.getStats` | query | قراءة | استعراض | [translation.ts:155](../../server/routers/translation/translation.ts#L155) | — |
| `translation.getJobs` | query | قراءة | استعراض | [translation.ts:162](../../server/routers/translation/translation.ts#L162) | — |
| `translation.setLanguage` | mutation | مستثنى | نشاط | [translation.ts:176](../../server/routers/translation/translation.ts#L176) | — |
| `translation.getEntityFieldMap` | query | قراءة | استعراض | [translation.ts:188](../../server/routers/translation/translation.ts#L188) | — |

## إجراءات auth

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `auth.me` | query | قراءة | تقني | [auth.router.ts:16](../../server/routers/auth/auth.router.ts#L16) | — |
| `auth.logout` | mutation | مستثنى | حساس | [auth.router.ts:26](../../server/routers/auth/auth.router.ts#L26) | — |
| `auth.login` | mutation | دخول مستقل | حساس | [auth.router.ts:32](../../server/routers/auth/auth.router.ts#L32) | [دخول 55](../../server/routers/auth/auth.router.ts#L55) |
| `auth.changePassword` | mutation | مستثنى | حساس | [auth.router.ts:66](../../server/routers/auth/auth.router.ts#L66) | — |

## إجراءات users

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `users.list` | query | قراءة | استعراض | [users.router.ts:13](../../server/routers/users/users.router.ts#L13) | — |
| `users.byRole` | query | قراءة | استعراض | [users.router.ts:22](../../server/routers/users/users.router.ts#L22) | — |
| `users.updateRole` | mutation | مشروط | حساس | [users.router.ts:31](../../server/routers/users/users.router.ts#L31) | [تدقيق 37](../../server/routers/users/users.router.ts#L37) |
| `users.update` | mutation | مشروط | حساس | [users.router.ts:43](../../server/routers/users/users.router.ts#L43) | [تدقيق 63](../../server/routers/users/users.router.ts#L63) |
| `users.updateSignature` | mutation | مشروط | حساس | [users.router.ts:70](../../server/routers/users/users.router.ts#L70) | [تدقيق 80](../../server/routers/users/users.router.ts#L80) |
| `users.create` | mutation | مشروط | حساس | [users.router.ts:92](../../server/routers/users/users.router.ts#L92) | [تدقيق 114](../../server/routers/users/users.router.ts#L114) |
| `users.resetPassword` | mutation | مشروط | حساس | [users.router.ts:119](../../server/routers/users/users.router.ts#L119) | [تدقيق 128](../../server/routers/users/users.router.ts#L128) |
| `users.delete` | mutation | مشروط | حساس | [users.router.ts:132](../../server/routers/users/users.router.ts#L132) | [تدقيق 151](../../server/routers/users/users.router.ts#L151) |
| `users.toggleActive` | mutation | مشروط | حساس | [users.router.ts:156](../../server/routers/users/users.router.ts#L156) | [تدقيق 167](../../server/routers/users/users.router.ts#L167) |
| `users.listTechnicians` | query | قراءة | استعراض | [users.router.ts:172](../../server/routers/users/users.router.ts#L172) | — |
| `users.updateSpecialty` | mutation | مشروط | معاملة | [users.router.ts:181](../../server/routers/users/users.router.ts#L181) | — |

## إجراءات sites

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `sites.list` | query | قراءة | استعراض | [sites.router.ts:11](../../server/routers/sites/sites.router.ts#L11) | — |
| `sites.create` | mutation | مشروط | معاملة | [sites.router.ts:20](../../server/routers/sites/sites.router.ts#L20) | [تدقيق 39](../../server/routers/sites/sites.router.ts#L39) |
| `sites.update` | mutation | مشروط | معاملة | [sites.router.ts:45](../../server/routers/sites/sites.router.ts#L45) | [تدقيق 73](../../server/routers/sites/sites.router.ts#L73) |
| `sites.delete` | mutation | مشروط | معاملة | [sites.router.ts:79](../../server/routers/sites/sites.router.ts#L79) | [تدقيق 83](../../server/routers/sites/sites.router.ts#L83) |

## إجراءات sections

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `sections.list` | query | قراءة | استعراض | [sections.router.ts:10](../../server/routers/sections/sections.router.ts#L10) | — |
| `sections.create` | mutation | مشروط | معاملة | [sections.router.ts:15](../../server/routers/sections/sections.router.ts#L15) | [تدقيق 25](../../server/routers/sections/sections.router.ts#L25) |
| `sections.update` | mutation | مشروط | معاملة | [sections.router.ts:32](../../server/routers/sections/sections.router.ts#L32) | [تدقيق 49](../../server/routers/sections/sections.router.ts#L49) |
| `sections.delete` | mutation | مشروط | معاملة | [sections.router.ts:56](../../server/routers/sections/sections.router.ts#L56) | [تدقيق 58](../../server/routers/sections/sections.router.ts#L58) |

## إجراءات technicians

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `technicians.list` | query | قراءة | استعراض | [technicians.router.ts:7](../../server/routers/technicians/technicians.router.ts#L7) | — |
| `technicians.create` | mutation | مشروط | معاملة | [technicians.router.ts:11](../../server/routers/technicians/technicians.router.ts#L11) | [تدقيق 30](../../server/routers/technicians/technicians.router.ts#L30) |
| `technicians.update` | mutation | مشروط | معاملة | [technicians.router.ts:34](../../server/routers/technicians/technicians.router.ts#L34) | [تدقيق 53](../../server/routers/technicians/technicians.router.ts#L53) |
| `technicians.delete` | mutation | مشروط | معاملة | [technicians.router.ts:57](../../server/routers/technicians/technicians.router.ts#L57) | [تدقيق 59](../../server/routers/technicians/technicians.router.ts#L59) |
| `technicians.getOpenTicketCounts` | query | قراءة | استعراض | [technicians.router.ts:63](../../server/routers/technicians/technicians.router.ts#L63) | — |

## إجراءات tickets

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `tickets.history` | query | قراءة | استعراض | [tickets.history.ts:10](../../server/routers/tickets/tickets.history.ts#L10) | — |
| `tickets.requestPurchase` | mutation | مشروط | معاملة | [tickets.purchase.ts:9](../../server/routers/tickets/tickets.purchase.ts#L9) | [حالة 22](../../server/routers/tickets/tickets.purchase.ts#L22) |
| `tickets.approveGateExit` | mutation | مشروط | معاملة | [tickets.external.ts:12](../../server/routers/tickets/tickets.external.ts#L12) | — |
| `tickets.markExternalRepairDone` | mutation | مشروط | معاملة | [tickets.external.ts:19](../../server/routers/tickets/tickets.external.ts#L19) | — |
| `tickets.approveGateEntry` | mutation | مشروط | معاملة | [tickets.external.ts:29](../../server/routers/tickets/tickets.external.ts#L29) | — |
| `tickets.listForGate` | query | قراءة | استعراض | [tickets.external.ts:36](../../server/routers/tickets/tickets.external.ts#L36) | — |
| `tickets.closeParentTicket` | mutation | مشروط | معاملة | [tickets.closure.ts:91](../../server/routers/tickets/tickets.closure.ts#L91) | [حالة 151](../../server/routers/tickets/tickets.closure.ts#L151)، [تدقيق 155](../../server/routers/tickets/tickets.closure.ts#L155) |
| `tickets.getConfirmation` | query | قراءة | استعراض | [tickets.closure.ts:170](../../server/routers/tickets/tickets.closure.ts#L170) | — |
| `tickets.close` | mutation | مشروط | معاملة | [tickets.closure.ts:183](../../server/routers/tickets/tickets.closure.ts#L183) | [حالة 223](../../server/routers/tickets/tickets.closure.ts#L223)، [تدقيق 224](../../server/routers/tickets/tickets.closure.ts#L224) |
| `tickets.markReadyForClosure` | mutation | مشروط | معاملة | [tickets.closure.ts:235](../../server/routers/tickets/tickets.closure.ts#L235) | [حالة 260](../../server/routers/tickets/tickets.closure.ts#L260) |
| `tickets.closeBySupervisor` | mutation | مشروط | معاملة | [tickets.closure.ts:273](../../server/routers/tickets/tickets.closure.ts#L273) | [حالة 296](../../server/routers/tickets/tickets.closure.ts#L296)، [تدقيق 297](../../server/routers/tickets/tickets.closure.ts#L297) |
| `tickets.finalClose` | mutation | مشروط | معاملة | [tickets.closure.ts:312](../../server/routers/tickets/tickets.closure.ts#L312) | [حالة 329](../../server/routers/tickets/tickets.closure.ts#L329)، [تدقيق 330](../../server/routers/tickets/tickets.closure.ts#L330) |
| `tickets.completeWithParts` | mutation | مشروط | معاملة | [tickets.closure.ts:341](../../server/routers/tickets/tickets.closure.ts#L341) | [حالة 374](../../server/routers/tickets/tickets.closure.ts#L374) |
| `tickets.confirmCompletion` | mutation | مشروط | معاملة | [tickets.closure.ts:397](../../server/routers/tickets/tickets.closure.ts#L397) | [حالة 419](../../server/routers/tickets/tickets.closure.ts#L419)، [تدقيق 420](../../server/routers/tickets/tickets.closure.ts#L420) |
| `tickets.approve` | mutation | مشروط | معاملة | [tickets.approvals.ts:36](../../server/routers/tickets/tickets.approvals.ts#L36) | [حالة 47](../../server/routers/tickets/tickets.approvals.ts#L47) |
| `tickets.assign` | mutation | مشروط | معاملة | [tickets.approvals.ts:59](../../server/routers/tickets/tickets.approvals.ts#L59) | [حالة 131](../../server/routers/tickets/tickets.approvals.ts#L131)، [تدقيق 132](../../server/routers/tickets/tickets.approvals.ts#L132) |
| `tickets.assignForInspection` | mutation | مشروط | معاملة | [tickets.approvals.ts:146](../../server/routers/tickets/tickets.approvals.ts#L146) | — |
| `tickets.startRepair` | mutation | مشروط | معاملة | [tickets.approvals.ts:157](../../server/routers/tickets/tickets.approvals.ts#L157) | [حالة 176](../../server/routers/tickets/tickets.approvals.ts#L176) |
| `tickets.completeRepair` | mutation | مشروط | معاملة | [tickets.approvals.ts:185](../../server/routers/tickets/tickets.approvals.ts#L185) | [حالة 224](../../server/routers/tickets/tickets.approvals.ts#L224) |
| `tickets.startRepairForItem` | mutation | مشروط | معاملة | [tickets.approvals.ts:244](../../server/routers/tickets/tickets.approvals.ts#L244) | [حالة 280](../../server/routers/tickets/tickets.approvals.ts#L280) |
| `tickets.completeRepairForItem` | mutation | مشروط | معاملة | [tickets.approvals.ts:295](../../server/routers/tickets/tickets.approvals.ts#L295) | [حالة 333](../../server/routers/tickets/tickets.approvals.ts#L333) |
| `tickets.closeTicketItem` | mutation | مشروط | معاملة | [tickets.approvals.ts:353](../../server/routers/tickets/tickets.approvals.ts#L353) | [حالة 370](../../server/routers/tickets/tickets.approvals.ts#L370)، [تدقيق 377](../../server/routers/tickets/tickets.approvals.ts#L377) |
| `tickets.submitForTriage` | mutation | مشروط | معاملة | [tickets.workflow.ts:448](../../server/routers/tickets/tickets.workflow.ts#L448) | [حالة 453](../../server/routers/tickets/tickets.workflow.ts#L453) |
| `tickets.triage` | mutation | مشروط | معاملة | [tickets.workflow.ts:465](../../server/routers/tickets/tickets.workflow.ts#L465) | — |
| `tickets.triageMulti` | mutation | مشروط | معاملة | [tickets.workflow.ts:495](../../server/routers/tickets/tickets.workflow.ts#L495) | — |
| `tickets.departmentPlan` | query | قراءة | استعراض | [tickets.workflow.ts:516](../../server/routers/tickets/tickets.workflow.ts#L516) | — |
| `tickets.createDepartmentTask` | mutation | مشروط | معاملة | [tickets.workflow.ts:559](../../server/routers/tickets/tickets.workflow.ts#L559) | [تدقيق 607](../../server/routers/tickets/tickets.workflow.ts#L607) |
| `tickets.assignDepartmentTask` | mutation | مشروط | معاملة | [tickets.workflow.ts:631](../../server/routers/tickets/tickets.workflow.ts#L631) | — |
| `tickets.promoteDepartmentTask` | mutation | مشروط | معاملة | [tickets.workflow.ts:672](../../server/routers/tickets/tickets.workflow.ts#L672) | [حالة 731](../../server/routers/tickets/tickets.workflow.ts#L731)، [تدقيق 732](../../server/routers/tickets/tickets.workflow.ts#L732) |
| `tickets.transferItTicket` | mutation | مشروط | معاملة | [tickets.workflow.ts:742](../../server/routers/tickets/tickets.workflow.ts#L742) | [حالة 865](../../server/routers/tickets/tickets.workflow.ts#L865)، [تدقيق 872](../../server/routers/tickets/tickets.workflow.ts#L872) |
| `tickets.triageTicket` | mutation | مشروط | معاملة | [tickets.workflow.ts:898](../../server/routers/tickets/tickets.workflow.ts#L898) | — |
| `tickets.inspectTicket` | mutation | مشروط | معاملة | [tickets.workflow.ts:923](../../server/routers/tickets/tickets.workflow.ts#L923) | [تدقيق 1062](../../server/routers/tickets/tickets.workflow.ts#L1062)، [حالة 1080](../../server/routers/tickets/tickets.workflow.ts#L1080) |
| `tickets.reviewInspection` | mutation | مشروط | معاملة | [tickets.workflow.ts:1120](../../server/routers/tickets/tickets.workflow.ts#L1120) | [حالة 1157](../../server/routers/tickets/tickets.workflow.ts#L1157)، [تدقيق 1206](../../server/routers/tickets/tickets.workflow.ts#L1206) |
| `tickets.approveWork` | mutation | مشروط | معاملة | [tickets.workflow.ts:1238](../../server/routers/tickets/tickets.workflow.ts#L1238) | [حالة 1274](../../server/routers/tickets/tickets.workflow.ts#L1274) |
| `tickets.approveWorkForItem` | mutation | مشروط | معاملة | [tickets.workflow.ts:1317](../../server/routers/tickets/tickets.workflow.ts#L1317) | [حالة 1356](../../server/routers/tickets/tickets.workflow.ts#L1356) |
| `tickets.assignTechnician` | mutation | مشروط | معاملة | [tickets.workflow.ts:1391](../../server/routers/tickets/tickets.workflow.ts#L1391) | — |
| `tickets.startWork` | mutation | مشروط | معاملة | [tickets.workflow.ts:1398](../../server/routers/tickets/tickets.workflow.ts#L1398) | — |
| `tickets.submitEstimate` | mutation | مشروط | معاملة | [tickets.workflow.ts:1402](../../server/routers/tickets/tickets.workflow.ts#L1402) | — |
| `tickets.submitToAccounting` | mutation | مشروط | معاملة | [tickets.workflow.ts:1410](../../server/routers/tickets/tickets.workflow.ts#L1410) | — |
| `tickets.submitToManagement` | mutation | مشروط | معاملة | [tickets.workflow.ts:1414](../../server/routers/tickets/tickets.workflow.ts#L1414) | — |
| `tickets.approvePurchase` | mutation | مشروط | معاملة | [tickets.workflow.ts:1418](../../server/routers/tickets/tickets.workflow.ts#L1418) | — |
| `tickets.executePurchase` | mutation | مشروط | معاملة | [tickets.workflow.ts:1422](../../server/routers/tickets/tickets.workflow.ts#L1422) | — |
| `tickets.completePurchase` | mutation | مشروط | معاملة | [tickets.workflow.ts:1429](../../server/routers/tickets/tickets.workflow.ts#L1429) | — |
| `tickets.receiveInWarehouse` | mutation | مشروط | معاملة | [tickets.workflow.ts:1433](../../server/routers/tickets/tickets.workflow.ts#L1433) | — |
| `tickets.markRepaired` | mutation | مشروط | معاملة | [tickets.workflow.ts:1437](../../server/routers/tickets/tickets.workflow.ts#L1437) | [حالة 1446](../../server/routers/tickets/tickets.workflow.ts#L1446) |
| `tickets.markVerified` | mutation | مشروط | معاملة | [tickets.workflow.ts:1450](../../server/routers/tickets/tickets.workflow.ts#L1450) | [حالة 1459](../../server/routers/tickets/tickets.workflow.ts#L1459) |
| `tickets.list` | query | قراءة | استعراض | [tickets.router.ts:217](../../server/routers/tickets/tickets.router.ts#L217) | — |
| `tickets.listPaginated` | query | قراءة | استعراض | [tickets.router.ts:249](../../server/routers/tickets/tickets.router.ts#L249) | — |
| `tickets.inboxCounts` | query | قراءة | استعراض | [tickets.router.ts:307](../../server/routers/tickets/tickets.router.ts#L307) | — |
| `tickets.getById` | query | قراءة | استعراض | [tickets.router.ts:332](../../server/routers/tickets/tickets.router.ts#L332) | — |
| `tickets.executionReferences` | query | قراءة | استعراض | [tickets.router.ts:345](../../server/routers/tickets/tickets.router.ts#L345) | — |
| `tickets.items` | query | قراءة | استعراض | [tickets.router.ts:360](../../server/routers/tickets/tickets.router.ts#L360) | — |
| `tickets.myItemsForTickets` | query | قراءة | استعراض | [tickets.router.ts:373](../../server/routers/tickets/tickets.router.ts#L373) | — |
| `tickets.create` | mutation | مشروط | معاملة | [tickets.router.ts:378](../../server/routers/tickets/tickets.router.ts#L378) | [تدقيق 556](../../server/routers/tickets/tickets.router.ts#L556)، [حالة 569](../../server/routers/tickets/tickets.router.ts#L569) |
| `tickets.update` | mutation | مشروط | معاملة | [tickets.router.ts:601](../../server/routers/tickets/tickets.router.ts#L601) | [تدقيق 688](../../server/routers/tickets/tickets.router.ts#L688) |
| `tickets.delete` | mutation | مشروط | معاملة | [tickets.router.ts:702](../../server/routers/tickets/tickets.router.ts#L702) | [تدقيق 722](../../server/routers/tickets/tickets.router.ts#L722) |
| `tickets.createTicket` | mutation | مشروط | معاملة | [tickets.router.ts:742](../../server/routers/tickets/tickets.router.ts#L742) | [تدقيق 776](../../server/routers/tickets/tickets.router.ts#L776)، [حالة 808](../../server/routers/tickets/tickets.router.ts#L808) |
| `tickets.startItExecution` | mutation | مشروط | معاملة | [it-team.router.ts:37](../../server/routers/tickets/it-team.router.ts#L37) | [حالة 48](../../server/routers/tickets/it-team.router.ts#L48) |
| `tickets.recordItExecutionOutcome` | mutation | مشروط | معاملة | [it-team.router.ts:54](../../server/routers/tickets/it-team.router.ts#L54) | [حالة 105](../../server/routers/tickets/it-team.router.ts#L105) |
| `tickets.claimItTicket` | mutation | مشروط | معاملة | [it-team.router.ts:122](../../server/routers/tickets/it-team.router.ts#L122) | — |
| `tickets.handoverItTicket` | mutation | مشروط | معاملة | [it-team.router.ts:145](../../server/routers/tickets/it-team.router.ts#L145) | — |
| `tickets.routeGeneralTicketToIt` | mutation | مشروط | معاملة | [it-team.router.ts:166](../../server/routers/tickets/it-team.router.ts#L166) | [حالة 205](../../server/routers/tickets/it-team.router.ts#L205) |
| `tickets.itMaterialAssignment` | query | قراءة | استعراض | [it-team.router.ts:210](../../server/routers/tickets/it-team.router.ts#L210) | — |
| `tickets.requestItMaterials` | mutation | مشروط | معاملة | [it-team.router.ts:222](../../server/routers/tickets/it-team.router.ts#L222) | [حالة 276](../../server/routers/tickets/it-team.router.ts#L276) |
| `tickets.itPurchaseNeeds` | query | قراءة | استعراض | [it-team.router.ts:283](../../server/routers/tickets/it-team.router.ts#L283) | — |
| `tickets.submitItPurchaseNeed` | mutation | مشروط | معاملة | [it-team.router.ts:299](../../server/routers/tickets/it-team.router.ts#L299) | — |
| `tickets.returnItPurchaseNeed` | mutation | مشروط | معاملة | [it-team.router.ts:317](../../server/routers/tickets/it-team.router.ts#L317) | — |

## إجراءات operationalIssues

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `operationalIssues.preparationOptions` | query | قراءة | استعراض | [router.ts:19](../../server/routers/operational-issues/router.ts#L19) | — |
| `operationalIssues.stockChoices` | query | قراءة | استعراض | [router.ts:27](../../server/routers/operational-issues/router.ts#L27) | — |
| `operationalIssues.createPrepared` | mutation | مشروط | معاملة | [router.ts:30](../../server/routers/operational-issues/router.ts#L30) | [خدمة 272](../../server/services/operational-issues/prepared.ts#L272) |
| `operationalIssues.preparedSelection` | query | قراءة | استعراض | [router.ts:31](../../server/routers/operational-issues/router.ts#L31) | — |
| `operationalIssues.issuePrepared` | mutation | مشروط | معاملة | [router.ts:32](../../server/routers/operational-issues/router.ts#L32) | [خدمة 432](../../server/services/operational-issues/prepared.ts#L432) |
| `operationalIssues.status` | query | قراءة | استعراض | [router.ts:33](../../server/routers/operational-issues/router.ts#L33) | — |
| `operationalIssues.list` | query | قراءة | استعراض | [router.ts:34](../../server/routers/operational-issues/router.ts#L34) | — |
| `operationalIssues.detail` | query | قراءة | استعراض | [router.ts:41](../../server/routers/operational-issues/router.ts#L41) | — |
| `operationalIssues.availability` | query | قراءة | استعراض | [router.ts:42](../../server/routers/operational-issues/router.ts#L42) | — |
| `operationalIssues.addToPurchaseDraft` | mutation | مشروط | معاملة | [router.ts:43](../../server/routers/operational-issues/router.ts#L43) | [خدمة 149](../../server/services/operational-issues/stock-procurement.ts#L149) |
| `operationalIssues.itemUnits` | query | قراءة | استعراض | [router.ts:44](../../server/routers/operational-issues/router.ts#L44) | — |
| `operationalIssues.choices` | query | قراءة | استعراض | [router.ts:45](../../server/routers/operational-issues/router.ts#L45) | — |
| `operationalIssues.create` | mutation | مشروط | معاملة | [router.ts:49](../../server/routers/operational-issues/router.ts#L49) | [خدمة 140](../../server/services/operational-issues/service.ts#L140) |
| `operationalIssues.approve` | mutation | مشروط | معاملة | [router.ts:51](../../server/routers/operational-issues/router.ts#L51) | [خدمة 151](../../server/services/operational-issues/service.ts#L151) |
| `operationalIssues.issue` | mutation | مشروط | معاملة | [router.ts:52](../../server/routers/operational-issues/router.ts#L52) | [خدمة 311](../../server/services/operational-issues/service.ts#L311) |
| `operationalIssues.returnMaterial` | mutation | مشروط | معاملة | [router.ts:54](../../server/routers/operational-issues/router.ts#L54) | [خدمة 327](../../server/services/operational-issues/service.ts#L327) |

## إجراءات delegatePricingBundles

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `delegatePricingBundles.status` | query | قراءة | استعراض | [router.ts:24](../../server/routers/delegate-pricing-bundles/router.ts#L24) | — |
| `delegatePricingBundles.approvalQueue` | query | قراءة | استعراض | [router.ts:25](../../server/routers/delegate-pricing-bundles/router.ts#L25) | — |
| `delegatePricingBundles.approvalDetail` | query | قراءة | استعراض | [router.ts:29](../../server/routers/delegate-pricing-bundles/router.ts#L29) | — |
| `delegatePricingBundles.approveAccounting` | mutation | مشروط | معاملة | [router.ts:30](../../server/routers/delegate-pricing-bundles/router.ts#L30) | [خدمة 842](../../server/services/delegate-pricing-bundles/unified-approval.ts#L842) |
| `delegatePricingBundles.approveManagement` | mutation | مشروط | معاملة | [router.ts:31](../../server/routers/delegate-pricing-bundles/router.ts#L31) | [خدمة 842](../../server/services/delegate-pricing-bundles/unified-approval.ts#L842) |
| `delegatePricingBundles.resumeApproval` | mutation | مشروط | معاملة | [router.ts:32](../../server/routers/delegate-pricing-bundles/router.ts#L32) | — |
| `delegatePricingBundles.list` | query | قراءة | استعراض | [router.ts:33](../../server/routers/delegate-pricing-bundles/router.ts#L33) | — |
| `delegatePricingBundles.listPage` | query | قراءة | استعراض | [router.ts:34](../../server/routers/delegate-pricing-bundles/router.ts#L34) | — |
| `delegatePricingBundles.detail` | query | قراءة | استعراض | [router.ts:39](../../server/routers/delegate-pricing-bundles/router.ts#L39) | — |
| `delegatePricingBundles.add` | mutation | مشروط | معاملة | [router.ts:40](../../server/routers/delegate-pricing-bundles/router.ts#L40) | [خدمة 216](../../server/services/delegate-pricing-bundles/service.ts#L216) |
| `delegatePricingBundles.remove` | mutation | مشروط | معاملة | [router.ts:41](../../server/routers/delegate-pricing-bundles/router.ts#L41) | [خدمة 234](../../server/services/delegate-pricing-bundles/service.ts#L234) |
| `delegatePricingBundles.send` | mutation | مشروط | معاملة | [router.ts:42](../../server/routers/delegate-pricing-bundles/router.ts#L42) | [خدمة 348](../../server/services/delegate-pricing-bundles/service.ts#L348) |
| `delegatePricingBundles.retrySync` | mutation | مشروط | معاملة | [router.ts:43](../../server/routers/delegate-pricing-bundles/router.ts#L43) | — |
| `delegatePricingBundles.pdf` | mutation | مشروط | وثيقة | [router.ts:44](../../server/routers/delegate-pricing-bundles/router.ts#L44) | — |
| `delegatePricingBundles.archive` | mutation | مشروط | معاملة | [router.ts:45](../../server/routers/delegate-pricing-bundles/router.ts#L45) | [خدمة 484](../../server/services/delegate-pricing-bundles/service.ts#L484) |

## إجراءات pscmDraftPricing

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `pscmDraftPricing.list` | query | قراءة | استعراض | [pscm-draft-pricing.ts:15](../../server/routers/pscm-draft-pricing.ts#L15) | — |
| `pscmDraftPricing.detail` | query | قراءة | استعراض | [pscm-draft-pricing.ts:22](../../server/routers/pscm-draft-pricing.ts#L22) | — |
| `pscmDraftPricing.price` | mutation | مشروط | معاملة | [pscm-draft-pricing.ts:27](../../server/routers/pscm-draft-pricing.ts#L27) | — |

## إجراءات approvedPricingDocuments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `approvedPricingDocuments.listPage` | query | قراءة | استعراض | [approved-reader.router.ts:10](../../server/routers/delegate-pricing-bundles/approved-reader.router.ts#L10) | — |
| `approvedPricingDocuments.pdf` | mutation | مسار خاص | وثيقة | [approved-reader.router.ts:11](../../server/routers/delegate-pricing-bundles/approved-reader.router.ts#L11) | — |

## إجراءات purchaseSpecifications

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `purchaseSpecifications.status` | query | قراءة | استعراض | [specifications.router.ts:22](../../server/routers/purchase/specifications.router.ts#L22) | — |
| `purchaseSpecifications.list` | query | قراءة | استعراض | [specifications.router.ts:23](../../server/routers/purchase/specifications.router.ts#L23) | — |
| `purchaseSpecifications.decide` | mutation | مشروط | معاملة | [specifications.router.ts:24](../../server/routers/purchase/specifications.router.ts#L24) | — |
| `purchaseSpecifications.rejectedReturns` | query | قراءة | استعراض | [specifications.router.ts:25](../../server/routers/purchase/specifications.router.ts#L25) | — |
| `purchaseSpecifications.rejectedReturnSource` | query | قراءة | استعراض | [specifications.router.ts:26](../../server/routers/purchase/specifications.router.ts#L26) | — |

## إجراءات pscmFulfillment

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `pscmFulfillment.ready` | query | قراءة | استعراض | [pscm-fulfillment.router.ts:17](../../server/routers/purchase/pscm-fulfillment.router.ts#L17) | — |
| `pscmFulfillment.recipients` | query | قراءة | استعراض | [pscm-fulfillment.router.ts:21](../../server/routers/purchase/pscm-fulfillment.router.ts#L21) | — |
| `pscmFulfillment.issue` | mutation | مشروط | معاملة | [pscm-fulfillment.router.ts:28](../../server/routers/purchase/pscm-fulfillment.router.ts#L28) | — |

## إجراءات purchaseSupplyWait

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `purchaseSupplyWait.list` | query | قراءة | استعراض | [supply-wait.router.ts:8](../../server/routers/purchase/supply-wait.router.ts#L8) | — |
| `purchaseSupplyWait.save` | mutation | مشروط | معاملة | [supply-wait.router.ts:9](../../server/routers/purchase/supply-wait.router.ts#L9) | — |

## إجراءات purchaseOrders

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `purchaseOrders.approveAccounting` | mutation | مشروط | معاملة | [approvals.router.ts:104](../../server/routers/purchase/approvals.router.ts#L104) | [تدقيق 139](../../server/routers/purchase/approvals.router.ts#L139) |
| `purchaseOrders.approveAccountingBatch` | mutation | مشروط | معاملة | [approvals.router.ts:211](../../server/routers/purchase/approvals.router.ts#L211) | [تدقيق 260](../../server/routers/purchase/approvals.router.ts#L260) |
| `purchaseOrders.rejectAccountingBatchItem` | mutation | مشروط | معاملة | [approvals.router.ts:393](../../server/routers/purchase/approvals.router.ts#L393) | [تدقيق 427](../../server/routers/purchase/approvals.router.ts#L427) |
| `purchaseOrders.approveManagementBatch` | mutation | مشروط | معاملة | [approvals.router.ts:490](../../server/routers/purchase/approvals.router.ts#L490) | [تدقيق 528](../../server/routers/purchase/approvals.router.ts#L528) |
| `purchaseOrders.approveManagement` | mutation | مشروط | معاملة | [approvals.router.ts:627](../../server/routers/purchase/approvals.router.ts#L627) | [تدقيق 662](../../server/routers/purchase/approvals.router.ts#L662) |
| `purchaseOrders.reject` | mutation | مشروط | معاملة | [approvals.router.ts:787](../../server/routers/purchase/approvals.router.ts#L787) | — |
| `purchaseOrders.reviewItems` | mutation | مشروط | معاملة | [approvals.router.ts:830](../../server/routers/purchase/approvals.router.ts#L830) | [تدقيق 893](../../server/routers/purchase/approvals.router.ts#L893) |
| `purchaseOrders.documentPermission` | query | قراءة | استعراض | [purchase-orders.router.ts:1073](../../server/routers/purchase/purchase-orders.router.ts#L1073) | — |
| `purchaseOrders.cancelItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1076](../../server/routers/purchase/purchase-orders.router.ts#L1076) | [تدقيق 1139](../../server/routers/purchase/purchase-orders.router.ts#L1139) |
| `purchaseOrders.close` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1143](../../server/routers/purchase/purchase-orders.router.ts#L1143) | [تدقيق 1195](../../server/routers/purchase/purchase-orders.router.ts#L1195) |
| `purchaseOrders.confirmDeliveryToRequester` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1199](../../server/routers/purchase/purchase-orders.router.ts#L1199) | [تدقيق 1289](../../server/routers/purchase/purchase-orders.router.ts#L1289) |
| `purchaseOrders.incrementPrintCount` | mutation | مشروط | وثيقة | [purchase-orders.router.ts:1309](../../server/routers/purchase/purchase-orders.router.ts#L1309) | — |
| `purchaseOrders.confirmDeliveryToWarehouse` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1319](../../server/routers/purchase/purchase-orders.router.ts#L1319) | [تدقيق 1363](../../server/routers/purchase/purchase-orders.router.ts#L1363) |
| `purchaseOrders.cancelItemPurchase` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1368](../../server/routers/purchase/purchase-orders.router.ts#L1368) | [تدقيق 1460](../../server/routers/purchase/purchase-orders.router.ts#L1460) |
| `purchaseOrders.confirmItemPurchase` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1471](../../server/routers/purchase/purchase-orders.router.ts#L1471) | [حالة 1561](../../server/routers/purchase/purchase-orders.router.ts#L1561)، [تدقيق 1606](../../server/routers/purchase/purchase-orders.router.ts#L1606) |
| `purchaseOrders.saveDraft` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1611](../../server/routers/purchase/purchase-orders.router.ts#L1611) | [تدقيق 1678](../../server/routers/purchase/purchase-orders.router.ts#L1678) |
| `purchaseOrders.submitDraft` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1682](../../server/routers/purchase/purchase-orders.router.ts#L1682) | [تدقيق 1755](../../server/routers/purchase/purchase-orders.router.ts#L1755) |
| `purchaseOrders.updateDraft` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1765](../../server/routers/purchase/purchase-orders.router.ts#L1765) | [تدقيق 1857](../../server/routers/purchase/purchase-orders.router.ts#L1857) |
| `purchaseOrders.create` | mutation | مشروط | معاملة | [purchase-orders.router.ts:1867](../../server/routers/purchase/purchase-orders.router.ts#L1867) | [تدقيق 2053](../../server/routers/purchase/purchase-orders.router.ts#L2053) |
| `purchaseOrders.delete` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2057](../../server/routers/purchase/purchase-orders.router.ts#L2057) | [تدقيق 2087](../../server/routers/purchase/purchase-orders.router.ts#L2087) |
| `purchaseOrders.deleteItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2105](../../server/routers/purchase/purchase-orders.router.ts#L2105) | [تدقيق 2143](../../server/routers/purchase/purchase-orders.router.ts#L2143) |
| `purchaseOrders.editItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2155](../../server/routers/purchase/purchase-orders.router.ts#L2155) | [تدقيق 2250](../../server/routers/purchase/purchase-orders.router.ts#L2250) |
| `purchaseOrders.editAndResubmitReturnedItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2270](../../server/routers/purchase/purchase-orders.router.ts#L2270) | [تدقيق 2417](../../server/routers/purchase/purchase-orders.router.ts#L2417) |
| `purchaseOrders.requestDelegateChange` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2439](../../server/routers/purchase/purchase-orders.router.ts#L2439) | — |
| `purchaseOrders.resolveDelegateChange` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2468](../../server/routers/purchase/purchase-orders.router.ts#L2468) | [تدقيق 2528](../../server/routers/purchase/purchase-orders.router.ts#L2528) |
| `purchaseOrders.estimateCost` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2550](../../server/routers/purchase/purchase-orders.router.ts#L2550) | — |
| `purchaseOrders.submitPricedBatch` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2620](../../server/routers/purchase/purchase-orders.router.ts#L2620) | — |
| `purchaseOrders.listPricingBatches` | query | قراءة | استعراض | [purchase-orders.router.ts:2643](../../server/routers/purchase/purchase-orders.router.ts#L2643) | — |
| `purchaseOrders.actionableForMe` | query | قراءة | استعراض | [purchase-orders.router.ts:2684](../../server/routers/purchase/purchase-orders.router.ts#L2684) | — |
| `purchaseOrders.linkedReadOnly` | query | قراءة | استعراض | [purchase-orders.router.ts:2706](../../server/routers/purchase/purchase-orders.router.ts#L2706) | — |
| `purchaseOrders.getById` | query | قراءة | استعراض | [purchase-orders.router.ts:2715](../../server/routers/purchase/purchase-orders.router.ts#L2715) | — |
| `purchaseOrders.list` | query | قراءة | استعراض | [purchase-orders.router.ts:2744](../../server/routers/purchase/purchase-orders.router.ts#L2744) | — |
| `purchaseOrders.completedItems` | query | قراءة | استعراض | [purchase-orders.router.ts:2795](../../server/routers/purchase/purchase-orders.router.ts#L2795) | — |
| `purchaseOrders.delegateAssignmentOptions` | query | قراءة | استعراض | [purchase-orders.router.ts:2797](../../server/routers/purchase/purchase-orders.router.ts#L2797) | — |
| `purchaseOrders.assignOwnDelegateItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:2804](../../server/routers/purchase/purchase-orders.router.ts#L2804) | — |
| `purchaseOrders.myItems` | query | قراءة | استعراض | [purchase-orders.router.ts:2813](../../server/routers/purchase/purchase-orders.router.ts#L2813) | — |
| `purchaseOrders.myRequestedItems` | query | قراءة | استعراض | [purchase-orders.router.ts:2828](../../server/routers/purchase/purchase-orders.router.ts#L2828) | — |
| `purchaseOrders.supplyTracking` | query | قراءة | استعراض | [purchase-orders.router.ts:2839](../../server/routers/purchase/purchase-orders.router.ts#L2839) | — |
| `purchaseOrders.itemHistory` | query | قراءة | استعراض | [purchase-orders.router.ts:2856](../../server/routers/purchase/purchase-orders.router.ts#L2856) | — |
| `purchaseOrders.actionableItemsForMe` | query | قراءة | استعراض | [purchase-orders.router.ts:2876](../../server/routers/purchase/purchase-orders.router.ts#L2876) | — |
| `purchaseOrders.pendingEstimateItems` | query | قراءة | استعراض | [purchase-orders.router.ts:2904](../../server/routers/purchase/purchase-orders.router.ts#L2904) | — |
| `purchaseOrders.pendingDeliveryItems` | query | قراءة | استعراض | [purchase-orders.router.ts:2950](../../server/routers/purchase/purchase-orders.router.ts#L2950) | — |
| `purchaseOrders.inventoryReadyForDelivery` | query | قراءة | استعراض | [purchase-orders.router.ts:2973](../../server/routers/purchase/purchase-orders.router.ts#L2973) | — |
| `purchaseOrders.legacyTicketMaterials` | query | قراءة | استعراض | [purchase-orders.router.ts:3082](../../server/routers/purchase/purchase-orders.router.ts#L3082) | — |
| `purchaseOrders.issueLegacyTicketMaterial` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3084](../../server/routers/purchase/purchase-orders.router.ts#L3084) | — |
| `purchaseOrders.deliverInventoryItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3087](../../server/routers/purchase/purchase-orders.router.ts#L3087) | — |
| `purchaseOrders.deliverInventoryBook` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3089](../../server/routers/purchase/purchase-orders.router.ts#L3089) | — |
| `purchaseOrders.pendingPurchaseItems` | query | قراءة | استعراض | [purchase-orders.router.ts:3091](../../server/routers/purchase/purchase-orders.router.ts#L3091) | — |
| `purchaseOrders.pendingWarehouseItems` | query | قراءة | استعراض | [purchase-orders.router.ts:3108](../../server/routers/purchase/purchase-orders.router.ts#L3108) | — |
| `purchaseOrders.requestRevision` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3117](../../server/routers/purchase/purchase-orders.router.ts#L3117) | [تدقيق 3166](../../server/routers/purchase/purchase-orders.router.ts#L3166) |
| `purchaseOrders.requestItemRevision` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3170](../../server/routers/purchase/purchase-orders.router.ts#L3170) | [تدقيق 3241](../../server/routers/purchase/purchase-orders.router.ts#L3241) |
| `purchaseOrders.resubmit` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3272](../../server/routers/purchase/purchase-orders.router.ts#L3272) | [تدقيق 3296](../../server/routers/purchase/purchase-orders.router.ts#L3296) |
| `purchaseOrders.resubmitCancelledPurchase` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3300](../../server/routers/purchase/purchase-orders.router.ts#L3300) | [تدقيق 3362](../../server/routers/purchase/purchase-orders.router.ts#L3362) |
| `purchaseOrders.finalizeCancelledItem` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3373](../../server/routers/purchase/purchase-orders.router.ts#L3373) | [تدقيق 3449](../../server/routers/purchase/purchase-orders.router.ts#L3449) |
| `purchaseOrders.resubmitItemRevision` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3462](../../server/routers/purchase/purchase-orders.router.ts#L3462) | [تدقيق 3532](../../server/routers/purchase/purchase-orders.router.ts#L3532) |
| `purchaseOrders.update` | mutation | مشروط | معاملة | [purchase-orders.router.ts:3543](../../server/routers/purchase/purchase-orders.router.ts#L3543) | [تدقيق 3560](../../server/routers/purchase/purchase-orders.router.ts#L3560) |
| `purchaseOrders.searchItemNames` | query | قراءة | استعراض | [purchase-orders.router.ts:3572](../../server/routers/purchase/purchase-orders.router.ts#L3572) | — |
| `purchaseOrders.trackItem` | query | قراءة | استعراض | [purchase-orders.router.ts:3579](../../server/routers/purchase/purchase-orders.router.ts#L3579) | — |

## إجراءات purchasePackages

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `purchasePackages.create` | mutation | مشروط | معاملة | [purchase-packages.router.ts:180](../../server/routers/purchase/purchase-packages.router.ts#L180) | — |
| `purchasePackages.getById` | query | قراءة | استعراض | [purchase-packages.router.ts:243](../../server/routers/purchase/purchase-packages.router.ts#L243) | — |
| `purchasePackages.list` | query | قراءة | استعراض | [purchase-packages.router.ts:276](../../server/routers/purchase/purchase-packages.router.ts#L276) | — |
| `purchasePackages.cards` | query | قراءة | استعراض | [purchase-packages.router.ts:300](../../server/routers/purchase/purchase-packages.router.ts#L300) | — |
| `purchasePackages.actionableSubmissionsForMe` | query | قراءة | استعراض | [purchase-packages.router.ts:332](../../server/routers/purchase/purchase-packages.router.ts#L332) | — |
| `purchasePackages.addOrder` | mutation | مشروط | معاملة | [purchase-packages.router.ts:454](../../server/routers/purchase/purchase-packages.router.ts#L454) | — |
| `purchasePackages.removeOrder` | mutation | مشروط | معاملة | [purchase-packages.router.ts:494](../../server/routers/purchase/purchase-packages.router.ts#L494) | — |
| `purchasePackages.delete` | mutation | مشروط | معاملة | [purchase-packages.router.ts:520](../../server/routers/purchase/purchase-packages.router.ts#L520) | — |
| `purchasePackages.submitPackageBatch` | mutation | مشروط | معاملة | [purchase-packages.router.ts:556](../../server/routers/purchase/purchase-packages.router.ts#L556) | — |
| `purchasePackages.approveAccountingSubmission` | mutation | مشروط | معاملة | [purchase-packages.router.ts:652](../../server/routers/purchase/purchase-packages.router.ts#L652) | [تدقيق 749](../../server/routers/purchase/purchase-packages.router.ts#L749) |
| `purchasePackages.approveManagementSubmission` | mutation | مشروط | معاملة | [purchase-packages.router.ts:813](../../server/routers/purchase/purchase-packages.router.ts#L813) | [تدقيق 967](../../server/routers/purchase/purchase-packages.router.ts#L967) |
| `purchasePackages.submissions` | query | قراءة | استعراض | [purchase-packages.router.ts:1013](../../server/routers/purchase/purchase-packages.router.ts#L1013) | — |

## إجراءات centerCategories

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `centerCategories.list` | query | قراءة | استعراض | [purchase-categories.router.ts:12](../../server/routers/purchase/purchase-categories.router.ts#L12) | — |
| `centerCategories.create` | mutation | مشروط | معاملة | [purchase-categories.router.ts:19](../../server/routers/purchase/purchase-categories.router.ts#L19) | [تدقيق 29](../../server/routers/purchase/purchase-categories.router.ts#L29) |
| `centerCategories.update` | mutation | مشروط | معاملة | [purchase-categories.router.ts:45](../../server/routers/purchase/purchase-categories.router.ts#L45) | [تدقيق 72](../../server/routers/purchase/purchase-categories.router.ts#L72) |
| `centerCategories.delete` | mutation | مشروط | معاملة | [purchase-categories.router.ts:89](../../server/routers/purchase/purchase-categories.router.ts#L89) | [تدقيق 118](../../server/routers/purchase/purchase-categories.router.ts#L118) |

## إجراءات purchaseCategories

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `purchaseCategories.list` | query | قراءة | استعراض | [purchase-categories.router.ts:12](../../server/routers/purchase/purchase-categories.router.ts#L12) | — |
| `purchaseCategories.create` | mutation | مشروط | معاملة | [purchase-categories.router.ts:19](../../server/routers/purchase/purchase-categories.router.ts#L19) | [تدقيق 29](../../server/routers/purchase/purchase-categories.router.ts#L29) |
| `purchaseCategories.update` | mutation | مشروط | معاملة | [purchase-categories.router.ts:45](../../server/routers/purchase/purchase-categories.router.ts#L45) | [تدقيق 72](../../server/routers/purchase/purchase-categories.router.ts#L72) |
| `purchaseCategories.delete` | mutation | مشروط | معاملة | [purchase-categories.router.ts:89](../../server/routers/purchase/purchase-categories.router.ts#L89) | [تدقيق 118](../../server/routers/purchase/purchase-categories.router.ts#L118) |

## إجراءات deliveryDocuments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `deliveryDocuments.generate` | mutation | مشروط | وثيقة | [delivery-documents.router.ts:24](../../server/routers/purchase/delivery-documents.router.ts#L24) | — |
| `deliveryDocuments.list` | query | قراءة | استعراض | [delivery-documents.router.ts:62](../../server/routers/purchase/delivery-documents.router.ts#L62) | — |
| `deliveryDocuments.getForPrint` | query | قراءة | وثيقة | [delivery-documents.router.ts:66](../../server/routers/purchase/delivery-documents.router.ts#L66) | — |
| `deliveryDocuments.incrementPrint` | mutation | مشروط | وثيقة | [delivery-documents.router.ts:74](../../server/routers/purchase/delivery-documents.router.ts#L74) | — |

## إجراءات warehouseRequestDocuments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `warehouseRequestDocuments.list` | query | قراءة | استعراض | [warehouse-request-documents.router.ts:10](../../server/routers/inventory/warehouse-request-documents.router.ts#L10) | — |
| `warehouseRequestDocuments.detail` | query | قراءة | استعراض | [warehouse-request-documents.router.ts:13](../../server/routers/inventory/warehouse-request-documents.router.ts#L13) | — |
| `warehouseRequestDocuments.recordPrint` | mutation | مشروط | وثيقة | [warehouse-request-documents.router.ts:14](../../server/routers/inventory/warehouse-request-documents.router.ts#L14) | — |

## إجراءات returnDocuments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `returnDocuments.list` | query | قراءة | استعراض | [return-documents.router.ts:10](../../server/routers/inventory/return-documents.router.ts#L10) | — |
| `returnDocuments.incrementPrint` | mutation | مشروط | وثيقة | [return-documents.router.ts:14](../../server/routers/inventory/return-documents.router.ts#L14) | — |

## إجراءات inventory

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `inventory.catalogStock` | query | قراءة | استعراض | [inventory.router.ts:36](../../server/routers/inventory/inventory.router.ts#L36) | — |
| `inventory.previewIssueUnitConversion` | query | قراءة | استعراض | [inventory.router.ts:37](../../server/routers/inventory/inventory.router.ts#L37) | — |
| `inventory.approveIssueUnitConversion` | mutation | مشروط | معاملة | [inventory.router.ts:42](../../server/routers/inventory/inventory.router.ts#L42) | — |
| `inventory.matchCatalogIssueUnit` | mutation | مشروط | معاملة | [inventory.router.ts:45](../../server/routers/inventory/inventory.router.ts#L45) | — |
| `inventory.list` | query | قراءة | استعراض | [inventory.router.ts:49](../../server/routers/inventory/inventory.router.ts#L49) | — |
| `inventory.taxonomy` | query | قراءة | استعراض | [inventory.router.ts:55](../../server/routers/inventory/inventory.router.ts#L55) | — |
| `inventory.lotSummaries` | query | قراءة | استعراض | [inventory.router.ts:61](../../server/routers/inventory/inventory.router.ts#L61) | — |
| `inventory.listLots` | query | قراءة | استعراض | [inventory.router.ts:85](../../server/routers/inventory/inventory.router.ts#L85) | — |
| `inventory.create` | mutation | مشروط | معاملة | [inventory.router.ts:143](../../server/routers/inventory/inventory.router.ts#L143) | [تدقيق 153](../../server/routers/inventory/inventory.router.ts#L153) |
| `inventory.update` | mutation | مشروط | معاملة | [inventory.router.ts:157](../../server/routers/inventory/inventory.router.ts#L157) | [تدقيق 172](../../server/routers/inventory/inventory.router.ts#L172) |
| `inventory.delete` | mutation | مشروط | معاملة | [inventory.router.ts:176](../../server/routers/inventory/inventory.router.ts#L176) | [تدقيق 180](../../server/routers/inventory/inventory.router.ts#L180) |
| `inventory.addTransaction` | mutation | مشروط | معاملة | [inventory.router.ts:184](../../server/routers/inventory/inventory.router.ts#L184) | — |
| `inventory.getTransactions` | query | قراءة | استعراض | [inventory.router.ts:199](../../server/routers/inventory/inventory.router.ts#L199) | — |
| `inventory.issueCostAllocations` | query | قراءة | استعراض | [inventory.router.ts:207](../../server/routers/inventory/inventory.router.ts#L207) | — |
| `inventory.scanBarcode` | query | قراءة | استعراض | [inventory.router.ts:230](../../server/routers/inventory/inventory.router.ts#L230) | — |
| `inventory.getItemSummary` | query | قراءة | استعراض | [inventory.router.ts:237](../../server/routers/inventory/inventory.router.ts#L237) | — |
| `inventory.getPurchaseHistory` | query | قراءة | استعراض | [inventory.router.ts:249](../../server/routers/inventory/inventory.router.ts#L249) | — |
| `inventory.getLedger` | query | قراءة | استعراض | [inventory.router.ts:256](../../server/routers/inventory/inventory.router.ts#L256) | — |
| `inventory.resolveLotSearch` | mutation | مشروط | استعراض | [inventory.router.ts:265](../../server/routers/inventory/inventory.router.ts#L265) | — |
| `inventory.resolveDeliveryLot` | mutation | مشروط | استعراض | [inventory.router.ts:325](../../server/routers/inventory/inventory.router.ts#L325) | — |
| `inventory.deliverToRequester` | mutation | مشروط | معاملة | [inventory.router.ts:390](../../server/routers/inventory/inventory.router.ts#L390) | [تدقيق 474](../../server/routers/inventory/inventory.router.ts#L474) |
| `inventory.books` | query | قراءة | استعراض | [books.procedure.ts:218](../../server/routers/inventory/books.procedure.ts#L218) | — |
| `inventory.bookPages` | query | قراءة | استعراض | [books.procedure.ts:246](../../server/routers/inventory/books.procedure.ts#L246) | — |

## إجراءات warehouseReceipts

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `warehouseReceipts.list` | query | قراءة | استعراض | [receipts.router.ts:9](../../server/routers/inventory/receipts.router.ts#L9) | — |
| `warehouseReceipts.getById` | query | قراءة | استعراض | [receipts.router.ts:14](../../server/routers/inventory/receipts.router.ts#L14) | — |
| `warehouseReceipts.getForPrint` | query | قراءة | وثيقة | [receipts.router.ts:24](../../server/routers/inventory/receipts.router.ts#L24) | — |
| `warehouseReceipts.incrementPrint` | mutation | مشروط | وثيقة | [receipts.router.ts:33](../../server/routers/inventory/receipts.router.ts#L33) | — |
| `warehouseReceipts.getByPO` | query | قراءة | استعراض | [receipts.router.ts:40](../../server/routers/inventory/receipts.router.ts#L40) | — |
| `warehouseReceipts.scanBarcode` | mutation | مشروط | استعراض | [receipts.router.ts:47](../../server/routers/inventory/receipts.router.ts#L47) | — |
| `warehouseReceipts.searchInventory` | query | قراءة | استعراض | [receipts.router.ts:56](../../server/routers/inventory/receipts.router.ts#L56) | — |
| `warehouseReceipts.receiveFromPurchase` | mutation | مشروط | معاملة | [receipts.router.ts:69](../../server/routers/inventory/receipts.router.ts#L69) | — |

## إجراءات warehouseReceiptsV2

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `warehouseReceiptsV2.purchaseReceiptContext` | query | قراءة | استعراض | [receipts.v2.router.ts:73](../../server/routers/inventory/receipts.v2.router.ts#L73) | — |
| `warehouseReceiptsV2.analyzeInvoice` | mutation | مشروط | خدمة | [receipts.v2.router.ts:75](../../server/routers/inventory/receipts.v2.router.ts#L75) | — |
| `warehouseReceiptsV2.checkDuplicate` | query | قراءة | استعراض | [receipts.v2.router.ts:175](../../server/routers/inventory/receipts.v2.router.ts#L175) | — |
| `warehouseReceiptsV2.findSimilarItems` | query | قراءة | استعراض | [receipts.v2.router.ts:185](../../server/routers/inventory/receipts.v2.router.ts#L185) | — |
| `warehouseReceiptsV2.receiveStandaloneV2` | mutation | مشروط | معاملة | [receipts.v2.router.ts:194](../../server/routers/inventory/receipts.v2.router.ts#L194) | [تدقيق 378](../../server/routers/inventory/receipts.v2.router.ts#L378) |
| `warehouseReceiptsV2.receiveFromPurchaseV2` | mutation | مشروط | معاملة | [receipts.v2.router.ts:433](../../server/routers/inventory/receipts.v2.router.ts#L433) | [كتالوج 625](../../server/routers/inventory/receipts.v2.router.ts#L625)، [تدقيق 878](../../server/routers/inventory/receipts.v2.router.ts#L878) |
| `warehouseReceiptsV2.generateItemBarcodes` | mutation | مشروط | خدمة | [receipts.v2.router.ts:936](../../server/routers/inventory/receipts.v2.router.ts#L936) | — |
| `warehouseReceiptsV2.generateItemBarcode` | mutation | مشروط | خدمة | [receipts.v2.router.ts:943](../../server/routers/inventory/receipts.v2.router.ts#L943) | — |
| `warehouseReceiptsV2.listV2` | query | قراءة | استعراض | [receipts.v2.router.ts:949](../../server/routers/inventory/receipts.v2.router.ts#L949) | — |
| `warehouseReceiptsV2.getByIdV2` | query | قراءة | استعراض | [receipts.v2.router.ts:959](../../server/routers/inventory/receipts.v2.router.ts#L959) | — |
| `warehouseReceiptsV2.scanBarcode` | query | قراءة | استعراض | [receipts.v2.router.ts:967](../../server/routers/inventory/receipts.v2.router.ts#L967) | — |
| `warehouseReceiptsV2.searchInventory` | query | قراءة | استعراض | [receipts.v2.router.ts:973](../../server/routers/inventory/receipts.v2.router.ts#L973) | — |

## إجراءات invoiceDraft

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `invoiceDraft.analyzeAndSave` | mutation | مشروط | معاملة | [invoiceDraft.router.ts:18](../../server/routers/inventory/invoiceDraft.router.ts#L18) | — |
| `invoiceDraft.createDraft` | mutation | مشروط | معاملة | [invoiceDraft.router.ts:77](../../server/routers/inventory/invoiceDraft.router.ts#L77) | — |
| `invoiceDraft.getDraft` | query | قراءة | استعراض | [invoiceDraft.router.ts:170](../../server/routers/inventory/invoiceDraft.router.ts#L170) | — |
| `invoiceDraft.listDrafts` | query | قراءة | استعراض | [invoiceDraft.router.ts:181](../../server/routers/inventory/invoiceDraft.router.ts#L181) | — |
| `invoiceDraft.updateDraftItem` | mutation | مشروط | معاملة | [invoiceDraft.router.ts:190](../../server/routers/inventory/invoiceDraft.router.ts#L190) | — |
| `invoiceDraft.approveDraft` | mutation | مشروط | معاملة | [invoiceDraft.router.ts:209](../../server/routers/inventory/invoiceDraft.router.ts#L209) | [تدقيق 228](../../server/routers/inventory/invoiceDraft.router.ts#L228) |
| `invoiceDraft.getOcrJobs` | query | قراءة | استعراض | [invoiceDraft.router.ts:249](../../server/routers/inventory/invoiceDraft.router.ts#L249) | — |

## إجراءات inventoryCount

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `inventoryCount.settlementDrafts` | query | قراءة | استعراض | [inventoryCount.router.ts:34](../../server/routers/inventory/inventoryCount.router.ts#L34) | — |
| `inventoryCount.settlementDraftDetails` | query | قراءة | استعراض | [inventoryCount.router.ts:35](../../server/routers/inventory/inventoryCount.router.ts#L35) | — |
| `inventoryCount.saveSettlementDraft` | mutation | مشروط | معاملة | [inventoryCount.router.ts:37](../../server/routers/inventory/inventoryCount.router.ts#L37) | — |
| `inventoryCount.submitSettlementDraft` | mutation | مشروط | معاملة | [inventoryCount.router.ts:41](../../server/routers/inventory/inventoryCount.router.ts#L41) | [خدمة 644](../../server/services/inventory/settlement-review.ts#L644) |
| `inventoryCount.returnSettlementDraft` | mutation | مشروط | معاملة | [inventoryCount.router.ts:43](../../server/routers/inventory/inventoryCount.router.ts#L43) | [خدمة 670](../../server/services/inventory/settlement-review.ts#L670) |
| `inventoryCount.approveSettlementDraft` | mutation | مشروط | معاملة | [inventoryCount.router.ts:45](../../server/routers/inventory/inventoryCount.router.ts#L45) | [خدمة 841](../../server/services/inventory/settlement-review.ts#L841) |
| `inventoryCount.requestCountCorrection` | mutation | مشروط | معاملة | [inventoryCount.router.ts:47](../../server/routers/inventory/inventoryCount.router.ts#L47) | — |
| `inventoryCount.correctCount` | mutation | مشروط | معاملة | [inventoryCount.router.ts:50](../../server/routers/inventory/inventoryCount.router.ts#L50) | — |
| `inventoryCount.lotTrackingStatus` | query | قراءة | استعراض | [inventoryCount.router.ts:56](../../server/routers/inventory/inventoryCount.router.ts#L56) | — |
| `inventoryCount.createOperation` | mutation | مشروط | معاملة | [inventoryCount.router.ts:61](../../server/routers/inventory/inventoryCount.router.ts#L61) | — |
| `inventoryCount.scanItem` | mutation | مشروط | معاملة | [inventoryCount.router.ts:97](../../server/routers/inventory/inventoryCount.router.ts#L97) | — |
| `inventoryCount.searchCandidates` | query | قراءة | استعراض | [inventoryCount.router.ts:122](../../server/routers/inventory/inventoryCount.router.ts#L122) | — |
| `inventoryCount.scanLot` | mutation | مشروط | معاملة | [inventoryCount.router.ts:139](../../server/routers/inventory/inventoryCount.router.ts#L139) | — |
| `inventoryCount.addItem` | mutation | مشروط | معاملة | [inventoryCount.router.ts:169](../../server/routers/inventory/inventoryCount.router.ts#L169) | — |
| `inventoryCount.addNewItem` | mutation | مشروط | معاملة | [inventoryCount.router.ts:191](../../server/routers/inventory/inventoryCount.router.ts#L191) | — |
| `inventoryCount.openingBalanceTemplate` | mutation | مشروط | وثيقة | [inventoryCount.router.ts:222](../../server/routers/inventory/inventoryCount.router.ts#L222) | — |
| `inventoryCount.openingBalanceImportPreview` | mutation | مشروط | استعراض | [inventoryCount.router.ts:231](../../server/routers/inventory/inventoryCount.router.ts#L231) | — |
| `inventoryCount.openingBalanceImportCommit` | mutation | مشروط | معاملة | [inventoryCount.router.ts:240](../../server/routers/inventory/inventoryCount.router.ts#L240) | — |
| `inventoryCount.openingBalanceExport` | mutation | مشروط | وثيقة | [inventoryCount.router.ts:249](../../server/routers/inventory/inventoryCount.router.ts#L249) | — |
| `inventoryCount.deleteOperation` | mutation | مشروط | معاملة | [inventoryCount.router.ts:261](../../server/routers/inventory/inventoryCount.router.ts#L261) | — |
| `inventoryCount.recordItem` | mutation | مشروط | معاملة | [inventoryCount.router.ts:268](../../server/routers/inventory/inventoryCount.router.ts#L268) | — |
| `inventoryCount.completeOperation` | mutation | مشروط | معاملة | [inventoryCount.router.ts:302](../../server/routers/inventory/inventoryCount.router.ts#L302) | — |
| `inventoryCount.uncountedItems` | query | قراءة | استعراض | [inventoryCount.router.ts:309](../../server/routers/inventory/inventoryCount.router.ts#L309) | — |
| `inventoryCount.operationDetails` | query | قراءة | استعراض | [inventoryCount.router.ts:316](../../server/routers/inventory/inventoryCount.router.ts#L316) | — |
| `inventoryCount.listOperations` | query | قراءة | استعراض | [inventoryCount.router.ts:325](../../server/routers/inventory/inventoryCount.router.ts#L325) | — |
| `inventoryCount.countDiscrepancies` | query | قراءة | استعراض | [inventoryCount.router.ts:330](../../server/routers/inventory/inventoryCount.router.ts#L330) | — |
| `inventoryCount.applySettlement` | mutation | مشروط | معاملة | [inventoryCount.router.ts:337](../../server/routers/inventory/inventoryCount.router.ts#L337) | — |
| `inventoryCount.listSettlements` | query | قراءة | استعراض | [inventoryCount.router.ts:370](../../server/routers/inventory/inventoryCount.router.ts#L370) | — |
| `inventoryCount.settlementDetails` | query | قراءة | استعراض | [inventoryCount.router.ts:375](../../server/routers/inventory/inventoryCount.router.ts#L375) | — |

## إجراءات warehouseReturns

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `warehouseReturns.list` | query | قراءة | استعراض | [returns.router.ts:10](../../server/routers/inventory/returns.router.ts#L10) | — |
| `warehouseReturns.search` | query | قراءة | استعراض | [returns.router.ts:20](../../server/routers/inventory/returns.router.ts#L20) | — |
| `warehouseReturns.getReturnSources` | query | قراءة | استعراض | [returns.router.ts:31](../../server/routers/inventory/returns.router.ts#L31) | — |
| `warehouseReturns.resolveRecipientReturnSource` | mutation | مشروط | استعراض | [returns.router.ts:40](../../server/routers/inventory/returns.router.ts#L40) | — |
| `warehouseReturns.createRecipientReturn` | mutation | مشروط | معاملة | [returns.router.ts:55](../../server/routers/inventory/returns.router.ts#L55) | [تدقيق 86](../../server/routers/inventory/returns.router.ts#L86) |
| `warehouseReturns.resolveReturnLot` | mutation | مشروط | استعراض | [returns.router.ts:112](../../server/routers/inventory/returns.router.ts#L112) | — |
| `warehouseReturns.create` | mutation | مشروط | معاملة | [returns.router.ts:193](../../server/routers/inventory/returns.router.ts#L193) | [تدقيق 249](../../server/routers/inventory/returns.router.ts#L249) |

## إجراءات supplierReturns

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `supplierReturns.status` | query | قراءة | استعراض | [supplier-returns.router.ts:32](../../server/routers/inventory/supplier-returns.router.ts#L32) | — |
| `supplierReturns.list` | query | قراءة | استعراض | [supplier-returns.router.ts:33](../../server/routers/inventory/supplier-returns.router.ts#L33) | — |
| `supplierReturns.valuePreview` | query | قراءة | استعراض | [supplier-returns.router.ts:34](../../server/routers/inventory/supplier-returns.router.ts#L34) | — |
| `supplierReturns.delegates` | query | قراءة | استعراض | [supplier-returns.router.ts:35](../../server/routers/inventory/supplier-returns.router.ts#L35) | — |
| `supplierReturns.command` | mutation | مشروط | معاملة | [supplier-returns.router.ts:40](../../server/routers/inventory/supplier-returns.router.ts#L40) | — |
| `supplierReturns.chooseReplacement` | mutation | مشروط | معاملة | [supplier-returns.router.ts:41](../../server/routers/inventory/supplier-returns.router.ts#L41) | — |
| `supplierReturns.cancelAfterRefund` | mutation | مشروط | معاملة | [supplier-returns.router.ts:45](../../server/routers/inventory/supplier-returns.router.ts#L45) | — |
| `supplierReturns.confirmRefund` | mutation | مشروط | معاملة | [supplier-returns.router.ts:49](../../server/routers/inventory/supplier-returns.router.ts#L49) | — |
| `supplierReturns.create` | mutation | مشروط | معاملة | [supplier-returns.router.ts:53](../../server/routers/inventory/supplier-returns.router.ts#L53) | — |

## إجراءات stock

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `stock.getTransactions` | query | قراءة | استعراض | [stock.router.ts:7](../../server/routers/inventory/stock.router.ts#L7) | — |
| `stock.getLowStockItems` | query | قراءة | استعراض | [stock.router.ts:16](../../server/routers/inventory/stock.router.ts#L16) | — |

## إجراءات warehouse

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `warehouse.list` | query | قراءة | استعراض | [warehouse.router.ts:11](../../server/routers/inventory/warehouse.router.ts#L11) | — |
| `warehouse.getAvailableCategories` | query | قراءة | استعراض | [warehouse.router.ts:15](../../server/routers/inventory/warehouse.router.ts#L15) | — |
| `warehouse.create` | mutation | مشروط | معاملة | [warehouse.router.ts:19](../../server/routers/inventory/warehouse.router.ts#L19) | [تدقيق 29](../../server/routers/inventory/warehouse.router.ts#L29) |
| `warehouse.update` | mutation | مشروط | معاملة | [warehouse.router.ts:45](../../server/routers/inventory/warehouse.router.ts#L45) | [تدقيق 56](../../server/routers/inventory/warehouse.router.ts#L56) |
| `warehouse.confirmDeliveryToWarehouse` | mutation | مشروط | معاملة | [warehouse.router.ts:66](../../server/routers/inventory/warehouse.router.ts#L66) | [تدقيق 74](../../server/routers/inventory/warehouse.router.ts#L74) |
| `warehouse.confirmDeliveryToRequester` | mutation | مشروط | معاملة | [warehouse.router.ts:83](../../server/routers/inventory/warehouse.router.ts#L83) | [تدقيق 91](../../server/routers/inventory/warehouse.router.ts#L91) |

## إجراءات warehouseIssueBatches

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `warehouseIssueBatches.resolveLot` | mutation | مشروط | استعراض | [warehouse-issue-batches.router.ts:403](../../server/routers/inventory/warehouse-issue-batches.router.ts#L403) | — |
| `warehouseIssueBatches.create` | mutation | مشروط | معاملة | [warehouse-issue-batches.router.ts:441](../../server/routers/inventory/warehouse-issue-batches.router.ts#L441) | [تدقيق 657](../../server/routers/inventory/warehouse-issue-batches.router.ts#L657) |
| `warehouseIssueBatches.list` | query | قراءة | استعراض | [warehouse-issue-batches.router.ts:705](../../server/routers/inventory/warehouse-issue-batches.router.ts#L705) | — |
| `warehouseIssueBatches.getById` | query | قراءة | استعراض | [warehouse-issue-batches.router.ts:707](../../server/routers/inventory/warehouse-issue-batches.router.ts#L707) | — |
| `warehouseIssueBatches.incrementPrint` | mutation | مشروط | وثيقة | [warehouse-issue-batches.router.ts:716](../../server/routers/inventory/warehouse-issue-batches.router.ts#L716) | — |

## إجراءات transfers

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `transfers.resolveLot` | mutation | مشروط | استعراض | [transfers.router.ts:18](../../server/routers/inventory/transfers.router.ts#L18) | — |
| `transfers.createBatch` | mutation | مشروط | معاملة | [transfers.router.ts:58](../../server/routers/inventory/transfers.router.ts#L58) | [تدقيق 82](../../server/routers/inventory/transfers.router.ts#L82) |
| `transfers.listCards` | query | قراءة | استعراض | [transfers.router.ts:102](../../server/routers/inventory/transfers.router.ts#L102) | — |
| `transfers.getBatchDetail` | query | قراءة | استعراض | [transfers.router.ts:109](../../server/routers/inventory/transfers.router.ts#L109) | — |

## إجراءات disposal

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `disposal.resolveLot` | mutation | مشروط | استعراض | [disposal.router.ts:12](../../server/routers/inventory/disposal.router.ts#L12) | — |
| `disposal.create` | mutation | مشروط | معاملة | [disposal.router.ts:62](../../server/routers/inventory/disposal.router.ts#L62) | — |
| `disposal.list` | query | قراءة | استعراض | [disposal.router.ts:111](../../server/routers/inventory/disposal.router.ts#L111) | — |
| `disposal.getById` | query | قراءة | استعراض | [disposal.router.ts:116](../../server/routers/inventory/disposal.router.ts#L116) | — |

## إجراءات inventoryReconciliation

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `inventoryReconciliation.run` | query | قراءة | استعراض | [reconciliation.router.ts:9](../../server/routers/inventory/reconciliation.router.ts#L9) | — |

## إجراءات assets

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `assets.list` | query | قراءة | استعراض | [assets.router.ts:11](../../server/routers/assets/assets.router.ts#L11) | — |
| `assets.getById` | query | قراءة | استعراض | [assets.router.ts:21](../../server/routers/assets/assets.router.ts#L21) | — |
| `assets.create` | mutation | مشروط | معاملة | [assets.router.ts:28](../../server/routers/assets/assets.router.ts#L28) | — |
| `assets.update` | mutation | مشروط | معاملة | [assets.router.ts:108](../../server/routers/assets/assets.router.ts#L108) | — |
| `assets.delete` | mutation | مشروط | معاملة | [assets.router.ts:211](../../server/routers/assets/assets.router.ts#L211) | — |
| `assets.getByRfid` | query | قراءة | استعراض | [assets.router.ts:215](../../server/routers/assets/assets.router.ts#L215) | — |
| `assets.updateRfid` | mutation | مشروط | معاملة | [assets.router.ts:224](../../server/routers/assets/assets.router.ts#L224) | — |
| `assets.linkRfidTag` | mutation | مشروط | معاملة | [assets.router.ts:231](../../server/routers/assets/assets.router.ts#L231) | — |
| `assets.getMaintenanceHistory` | query | قراءة | استعراض | [assets.router.ts:240](../../server/routers/assets/assets.router.ts#L240) | — |
| `assets.getMaintenanceStats` | query | قراءة | استعراض | [assets.router.ts:248](../../server/routers/assets/assets.router.ts#L248) | — |
| `assets.addSparePart` | mutation | مشروط | معاملة | [assets.router.ts:256](../../server/routers/assets/assets.router.ts#L256) | — |
| `assets.getSpareParts` | query | قراءة | استعراض | [assets.router.ts:266](../../server/routers/assets/assets.router.ts#L266) | — |
| `assets.removeSparePart` | mutation | مشروط | معاملة | [assets.router.ts:272](../../server/routers/assets/assets.router.ts#L272) | — |
| `assets.getMetrics` | query | قراءة | استعراض | [assets.router.ts:278](../../server/routers/assets/assets.router.ts#L278) | — |
| `assets.calculateMetrics` | mutation | مشروط | معاملة | [assets.router.ts:284](../../server/routers/assets/assets.router.ts#L284) | — |
| `assets.getAllMetrics` | query | قراءة | استعراض | [assets.router.ts:290](../../server/routers/assets/assets.router.ts#L290) | — |
| `assets.getLowStockAlerts` | query | قراءة | استعراض | [assets.router.ts:294](../../server/routers/assets/assets.router.ts#L294) | — |
| `assets.getAssetSparePartsWithLowStock` | query | قراءة | استعراض | [assets.router.ts:298](../../server/routers/assets/assets.router.ts#L298) | — |

## إجراءات assetHistory

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `assetHistory.getMaintenanceHistory` | query | قراءة | استعراض | [asset-history.router.ts:7](../../server/routers/assets/asset-history.router.ts#L7) | — |
| `assetHistory.getMaintenanceStats` | query | قراءة | استعراض | [asset-history.router.ts:13](../../server/routers/assets/asset-history.router.ts#L13) | — |
| `assetHistory.getInspectionHistory` | query | قراءة | استعراض | [asset-history.router.ts:19](../../server/routers/assets/asset-history.router.ts#L19) | — |

## إجراءات assetDocuments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `assetDocuments.updateRfid` | mutation | مشروط | معاملة | [asset-documents.router.ts:8](../../server/routers/assets/asset-documents.router.ts#L8) | — |
| `assetDocuments.linkRfidTag` | mutation | مشروط | معاملة | [asset-documents.router.ts:14](../../server/routers/assets/asset-documents.router.ts#L14) | — |
| `assetDocuments.renamePhoto` | mutation | مشروط | معاملة | [asset-documents.router.ts:25](../../server/routers/assets/asset-documents.router.ts#L25) | — |

## إجراءات nfc

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `nfc.scanTag` | mutation | مشروط | استعراض | [nfc.router.ts:8](../../server/routers/assets/nfc.router.ts#L8) | — |
| `nfc.lookupTag` | query | قراءة | استعراض | [nfc.router.ts:54](../../server/routers/assets/nfc.router.ts#L54) | — |

## إجراءات inspectionResults

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `inspectionResults.create` | mutation | مشروط | معاملة | [inspection-results.router.ts:12](../../server/routers/assets/inspection-results.router.ts#L12) | — |
| `inspectionResults.listByTicket` | query | قراءة | استعراض | [inspection-results.router.ts:28](../../server/routers/assets/inspection-results.router.ts#L28) | — |
| `inspectionResults.listByAsset` | query | قراءة | استعراض | [inspection-results.router.ts:37](../../server/routers/assets/inspection-results.router.ts#L37) | — |
| `inspectionResults.dashboardStats` | query | قراءة | استعراض | [inspection-results.router.ts:43](../../server/routers/assets/inspection-results.router.ts#L43) | — |

## إجراءات assetCategories

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `assetCategories.list` | query | قراءة | استعراض | [asset-categories.router.ts:9](../../server/routers/assets/asset-categories.router.ts#L9) | — |
| `assetCategories.create` | mutation | مشروط | معاملة | [asset-categories.router.ts:14](../../server/routers/assets/asset-categories.router.ts#L14) | — |
| `assetCategories.update` | mutation | مشروط | معاملة | [asset-categories.router.ts:25](../../server/routers/assets/asset-categories.router.ts#L25) | — |
| `assetCategories.delete` | mutation | مشروط | معاملة | [asset-categories.router.ts:33](../../server/routers/assets/asset-categories.router.ts#L33) | — |

## إجراءات notifications

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `notifications.summary` | query | قراءة | تقني | [notifications.router.ts:8](../../server/routers/notifications/notifications.router.ts#L8) | — |
| `notifications.list` | query | قراءة | استعراض | [notifications.router.ts:17](../../server/routers/notifications/notifications.router.ts#L17) | — |
| `notifications.unreadCount` | query | قراءة | تقني | [notifications.router.ts:21](../../server/routers/notifications/notifications.router.ts#L21) | — |
| `notifications.markRead` | mutation | مستثنى | نشاط | [notifications.router.ts:25](../../server/routers/notifications/notifications.router.ts#L25) | — |
| `notifications.markAllRead` | mutation | مستثنى | نشاط | [notifications.router.ts:30](../../server/routers/notifications/notifications.router.ts#L30) | — |

## إجراءات push

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `push.getVapidPublicKey` | query | قراءة | تقني | [push.router.ts:6](../../server/routers/notifications/push.router.ts#L6) | — |
| `push.subscribe` | mutation | مستثنى | حساس | [push.router.ts:10](../../server/routers/notifications/push.router.ts#L10) | — |
| `push.unsubscribe` | mutation | مستثنى | حساس | [push.router.ts:26](../../server/routers/notifications/push.router.ts#L26) | — |
| `push.getStatus` | query | قراءة | حساس | [push.router.ts:33](../../server/routers/notifications/push.router.ts#L33) | — |

## إجراءات upload

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `upload.getPresignedUrl` | mutation | مشروط | وثيقة | [uploads.router.ts:7](../../server/routers/uploads/uploads.router.ts#L7) | — |

## إجراءات attachments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `attachments.listByType` | query | قراءة | استعراض | [attachments.router.ts:24](../../server/routers/uploads/attachments.router.ts#L24) | — |
| `attachments.list` | query | قراءة | استعراض | [attachments.router.ts:61](../../server/routers/uploads/attachments.router.ts#L61) | — |
| `attachments.add` | mutation | مشروط | معاملة | [attachments.router.ts:71](../../server/routers/uploads/attachments.router.ts#L71) | [تدقيق 100](../../server/routers/uploads/attachments.router.ts#L100) |
| `attachments.delete` | mutation | مشروط | معاملة | [attachments.router.ts:117](../../server/routers/uploads/attachments.router.ts#L117) | [تدقيق 128](../../server/routers/uploads/attachments.router.ts#L128) |

## إجراءات reports

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `reports.ticketsByStatus` | query | قراءة | استعراض | [reports.router.ts:10](../../server/routers/reports/reports.router.ts#L10) | — |
| `reports.ticketsByCategory` | query | قراءة | استعراض | [reports.router.ts:17](../../server/routers/reports/reports.router.ts#L17) | — |
| `reports.ticketsByPriority` | query | قراءة | استعراض | [reports.router.ts:24](../../server/routers/reports/reports.router.ts#L24) | — |
| `reports.costComparison` | query | قراءة | استعراض | [reports.router.ts:31](../../server/routers/reports/reports.router.ts#L31) | — |
| `reports.monthlySummary` | query | قراءة | استعراض | [reports.router.ts:40](../../server/routers/reports/reports.router.ts#L40) | — |
| `reports.technicianPerformance` | query | قراءة | استعراض | [reports.router.ts:52](../../server/routers/reports/reports.router.ts#L52) | — |
| `reports.externalTechnicianPerformance` | query | قراءة | استعراض | [reports.router.ts:119](../../server/routers/reports/reports.router.ts#L119) | — |
| `reports.purchaseCycleReport` | query | قراءة | استعراض | [reports.router.ts:144](../../server/routers/reports/reports.router.ts#L144) | — |
| `reports.maintenanceCycleReport` | query | قراءة | استعراض | [reports.router.ts:275](../../server/routers/reports/reports.router.ts#L275) | — |
| `reports.sectionReport` | query | قراءة | استعراض | [reports.router.ts:386](../../server/routers/reports/reports.router.ts#L386) | — |
| `reports.costReport` | query | قراءة | استعراض | [reports.router.ts:462](../../server/routers/reports/reports.router.ts#L462) | — |
| `reports.technicianMonthlyReport` | query | قراءة | استعراض | [reports.router.ts:583](../../server/routers/reports/reports.router.ts#L583) | — |

## إجراءات materialCosts

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `materialCosts.status` | query | قراءة | استعراض | [material-costs.router.ts:45](../../server/routers/reports/material-costs.router.ts#L45) | — |
| `materialCosts.issueTargets` | query | قراءة | استعراض | [material-costs.router.ts:46](../../server/routers/reports/material-costs.router.ts#L46) | — |
| `materialCosts.report` | query | قراءة | استعراض | [material-costs.router.ts:57](../../server/routers/reports/material-costs.router.ts#L57) | — |
| `materialCosts.document` | query | قراءة | وثيقة | [material-costs.router.ts:68](../../server/routers/reports/material-costs.router.ts#L68) | — |

## إجراءات analytics

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `analytics.ticketsByStatus` | query | قراءة | استعراض | [analytics.router.ts:9](../../server/routers/reports/analytics.router.ts#L9) | — |
| `analytics.ticketsByCategory` | query | قراءة | استعراض | [analytics.router.ts:16](../../server/routers/reports/analytics.router.ts#L16) | — |
| `analytics.ticketsByPriority` | query | قراءة | استعراض | [analytics.router.ts:23](../../server/routers/reports/analytics.router.ts#L23) | — |
| `analytics.monthlySummary` | query | قراءة | استعراض | [analytics.router.ts:30](../../server/routers/reports/analytics.router.ts#L30) | — |
| `analytics.costComparison` | query | قراءة | استعراض | [analytics.router.ts:42](../../server/routers/reports/analytics.router.ts#L42) | — |

## إجراءات maintenanceReports

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `maintenanceReports.technicianPerformance` | query | قراءة | استعراض | [maintenance-reports.router.ts:10](../../server/routers/reports/maintenance-reports.router.ts#L10) | — |
| `maintenanceReports.sectionReport` | query | قراءة | استعراض | [maintenance-reports.router.ts:75](../../server/routers/reports/maintenance-reports.router.ts#L75) | — |
| `maintenanceReports.technicianMonthlyReport` | query | قراءة | استعراض | [maintenance-reports.router.ts:151](../../server/routers/reports/maintenance-reports.router.ts#L151) | — |
| `maintenanceReports.maintenanceCycleReport` | query | قراءة | استعراض | [maintenance-reports.router.ts:225](../../server/routers/reports/maintenance-reports.router.ts#L225) | — |

## إجراءات inventoryReports

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `inventoryReports.stockBalance` | query | قراءة | استعراض | [inventory-reports.router.ts:15](../../server/routers/reports/inventory-reports.router.ts#L15) | — |
| `inventoryReports.valuation` | query | قراءة | استعراض | [inventory-reports.router.ts:30](../../server/routers/reports/inventory-reports.router.ts#L30) | — |
| `inventoryReports.valueDistribution` | query | قراءة | استعراض | [inventory-reports.router.ts:42](../../server/routers/reports/inventory-reports.router.ts#L42) | — |
| `inventoryReports.accountingReview` | query | قراءة | استعراض | [inventory-reports.router.ts:54](../../server/routers/reports/inventory-reports.router.ts#L54) | — |
| `inventoryReports.analytics` | query | قراءة | استعراض | [inventory-reports.router.ts:68](../../server/routers/reports/inventory-reports.router.ts#L68) | — |
| `inventoryReports.movementMeta` | query | قراءة | استعراض | [inventory-reports.router.ts:81](../../server/routers/reports/inventory-reports.router.ts#L81) | — |
| `inventoryReports.movements` | query | قراءة | استعراض | [inventory-reports.router.ts:85](../../server/routers/reports/inventory-reports.router.ts#L85) | — |
| `inventoryReports.externalTechnicianPerformance` | query | قراءة | استعراض | [inventory-reports.router.ts:99](../../server/routers/reports/inventory-reports.router.ts#L99) | — |

## إجراءات ai

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `ai.analyze` | mutation | مستثنى | خدمة | [ai.router.ts:10](../../server/routers/ai/ai.router.ts#L10) | — |

## إجراءات image

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `image.analyzeFaultImage` | mutation | مستثنى | خدمة | [image.router.ts:8](../../server/routers/ai/image.router.ts#L8) | — |

## إجراءات llm

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `llm.predictAtRiskAssets` | mutation | مستثنى | خدمة | [llm.router.ts:8](../../server/routers/ai/llm.router.ts#L8) | — |

## إجراءات dashboard

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `dashboard.overview` | query | قراءة | استعراض | [dashboard.router.ts:28](../../server/routers/system/dashboard.router.ts#L28) | — |
| `dashboard.details` | query | قراءة | استعراض | [dashboard.router.ts:33](../../server/routers/system/dashboard.router.ts#L33) | — |
| `dashboard.stats` | query | قراءة | استعراض | [dashboard.router.ts:46](../../server/routers/system/dashboard.router.ts#L46) | — |
| `dashboard.pmMonthlySummary` | query | قراءة | استعراض | [dashboard.router.ts:50](../../server/routers/system/dashboard.router.ts#L50) | — |

## إجراءات kpi

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `kpi.getTicketTimelines` | query | قراءة | استعراض | [kpi.router.ts:6](../../server/routers/system/kpi.router.ts#L6) | — |
| `kpi.getPOTimelines` | query | قراءة | استعراض | [kpi.router.ts:141](../../server/routers/system/kpi.router.ts#L141) | — |

## إجراءات audit

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `audit.recordPwaUpdateDecision` | mutation | مستثنى | نشاط | [audit.router.ts:7](../../server/routers/system/audit.router.ts#L7) | [تدقيق 20](../../server/routers/system/audit.router.ts#L20) |
| `audit.list` | query | قراءة | حساس | [audit.router.ts:36](../../server/routers/system/audit.router.ts#L36) | — |

## إجراءات backups

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `backups.list` | query | قراءة | حساس | [backups.router.ts:8](../../server/routers/system/backups.router.ts#L8) | — |
| `backups.create` | mutation | مشروط | حساس | [backups.router.ts:13](../../server/routers/system/backups.router.ts#L13) | [تدقيق 43](../../server/routers/system/backups.router.ts#L43) |
| `backups.restore` | mutation | مشروط | حساس | [backups.router.ts:54](../../server/routers/system/backups.router.ts#L54) | [تدقيق 71](../../server/routers/system/backups.router.ts#L71) |
| `backups.delete` | mutation | مشروط | حساس | [backups.router.ts:82](../../server/routers/system/backups.router.ts#L82) | [تدقيق 87](../../server/routers/system/backups.router.ts#L87) |

## إجراءات preventive

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `preventive.listTree` | query | قراءة | استعراض | [preventive.router.ts:15](../../server/routers/system/preventive.router.ts#L15) | — |
| `preventive.getBranch` | query | قراءة | استعراض | [preventive.router.ts:19](../../server/routers/system/preventive.router.ts#L19) | — |
| `preventive.getBranchPath` | query | قراءة | استعراض | [preventive.router.ts:25](../../server/routers/system/preventive.router.ts#L25) | — |
| `preventive.createBranch` | mutation | مشروط | معاملة | [preventive.router.ts:29](../../server/routers/system/preventive.router.ts#L29) | — |
| `preventive.updateBranch` | mutation | مشروط | معاملة | [preventive.router.ts:115](../../server/routers/system/preventive.router.ts#L115) | — |
| `preventive.getBranchDeletionBlockers` | query | قراءة | استعراض | [preventive.router.ts:139](../../server/routers/system/preventive.router.ts#L139) | — |
| `preventive.deleteBranch` | mutation | مشروط | معاملة | [preventive.router.ts:143](../../server/routers/system/preventive.router.ts#L143) | — |
| `preventive.applyDefaultSections` | mutation | مشروط | معاملة | [preventive.router.ts:159](../../server/routers/system/preventive.router.ts#L159) | — |
| `preventive.getSuggestedChecklist` | query | قراءة | استعراض | [preventive.router.ts:238](../../server/routers/system/preventive.router.ts#L238) | — |
| `preventive.listPlans` | query | قراءة | استعراض | [preventive.router.ts:245](../../server/routers/system/preventive.router.ts#L245) | — |
| `preventive.getPlanById` | query | قراءة | استعراض | [preventive.router.ts:253](../../server/routers/system/preventive.router.ts#L253) | — |
| `preventive.createPlan` | mutation | مشروط | معاملة | [preventive.router.ts:259](../../server/routers/system/preventive.router.ts#L259) | — |
| `preventive.updatePlan` | mutation | مشروط | معاملة | [preventive.router.ts:325](../../server/routers/system/preventive.router.ts#L325) | — |
| `preventive.deletePlan` | mutation | مشروط | معاملة | [preventive.router.ts:346](../../server/routers/system/preventive.router.ts#L346) | — |
| `preventive.listWorkOrders` | query | قراءة | استعراض | [preventive.router.ts:351](../../server/routers/system/preventive.router.ts#L351) | — |
| `preventive.getWorkOrderById` | query | قراءة | استعراض | [preventive.router.ts:363](../../server/routers/system/preventive.router.ts#L363) | — |
| `preventive.deleteWorkOrder` | mutation | مشروط | معاملة | [preventive.router.ts:370](../../server/routers/system/preventive.router.ts#L370) | — |
| `preventive.previewWorkOrderCandidates` | query | قراءة | استعراض | [preventive.router.ts:382](../../server/routers/system/preventive.router.ts#L382) | — |
| `preventive.previewChecklistItems` | query | قراءة | استعراض | [preventive.router.ts:389](../../server/routers/system/preventive.router.ts#L389) | — |
| `preventive.createHybridWorkOrder` | mutation | مشروط | معاملة | [preventive.router.ts:395](../../server/routers/system/preventive.router.ts#L395) | — |
| `preventive.generateWorkOrder` | mutation | مشروط | معاملة | [preventive.router.ts:410](../../server/routers/system/preventive.router.ts#L410) | — |
| `preventive.updateWorkOrder` | mutation | مشروط | معاملة | [preventive.router.ts:448](../../server/routers/system/preventive.router.ts#L448) | — |
| `preventive.analyzeFaultImage` | mutation | مشروط | خدمة | [preventive.router.ts:483](../../server/routers/system/preventive.router.ts#L483) | — |
| `preventive.predictAtRiskAssets` | mutation | مشروط | خدمة | [preventive.router.ts:533](../../server/routers/system/preventive.router.ts#L533) | — |
| `preventive.addChecklistItem` | mutation | مشروط | معاملة | [preventive.router.ts:602](../../server/routers/system/preventive.router.ts#L602) | — |
| `preventive.updateChecklistItem` | mutation | مشروط | معاملة | [preventive.router.ts:630](../../server/routers/system/preventive.router.ts#L630) | — |
| `preventive.deleteChecklistItem` | mutation | مشروط | معاملة | [preventive.router.ts:644](../../server/routers/system/preventive.router.ts#L644) | — |
| `preventive.getChecklistItems` | query | قراءة | استعراض | [preventive.router.ts:652](../../server/routers/system/preventive.router.ts#L652) | — |
| `preventive.reorderChecklistItems` | mutation | مشروط | معاملة | [preventive.router.ts:661](../../server/routers/system/preventive.router.ts#L661) | — |
| `preventive.startExecution` | mutation | مشروط | معاملة | [preventive.router.ts:674](../../server/routers/system/preventive.router.ts#L674) | — |
| `preventive.submitItemResult` | mutation | مشروط | معاملة | [preventive.router.ts:704](../../server/routers/system/preventive.router.ts#L704) | — |
| `preventive.getExecutionProgress` | query | قراءة | استعراض | [preventive.router.ts:758](../../server/routers/system/preventive.router.ts#L758) | — |
| `preventive.completeExecution` | mutation | مشروط | معاملة | [preventive.router.ts:780](../../server/routers/system/preventive.router.ts#L780) | — |
| `preventive.createIssueTicket` | mutation | مشروط | معاملة | [preventive.router.ts:857](../../server/routers/system/preventive.router.ts#L857) | — |
| `preventive.getDetectionRateReport` | query | قراءة | استعراض | [preventive.router.ts:900](../../server/routers/system/preventive.router.ts#L900) | — |
| `preventive.getAssetInspectionHistory` | query | قراءة | استعراض | [preventive.router.ts:957](../../server/routers/system/preventive.router.ts#L957) | — |
| `preventive.getReport` | query | قراءة | استعراض | [preventive.router.ts:995](../../server/routers/system/preventive.router.ts#L995) | — |

## إجراءات pmPlans

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `pmPlans.listMainPlans` | query | قراءة | استعراض | [pmPlans.router.ts:54](../../server/routers/system/pmPlans.router.ts#L54) | — |
| `pmPlans.listOperationalBranchesWithoutMainPlan` | query | قراءة | استعراض | [pmPlans.router.ts:58](../../server/routers/system/pmPlans.router.ts#L58) | — |
| `pmPlans.createMainPlan` | mutation | مشروط | معاملة | [pmPlans.router.ts:62](../../server/routers/system/pmPlans.router.ts#L62) | — |
| `pmPlans.deleteMainPlan` | mutation | مشروط | معاملة | [pmPlans.router.ts:74](../../server/routers/system/pmPlans.router.ts#L74) | — |
| `pmPlans.listSubPlans` | query | قراءة | استعراض | [pmPlans.router.ts:79](../../server/routers/system/pmPlans.router.ts#L79) | — |
| `pmPlans.listSectionOptionsForMainPlan` | query | قراءة | استعراض | [pmPlans.router.ts:83](../../server/routers/system/pmPlans.router.ts#L83) | — |
| `pmPlans.getSubPlanDetail` | query | قراءة | استعراض | [pmPlans.router.ts:87](../../server/routers/system/pmPlans.router.ts#L87) | — |
| `pmPlans.createSubPlan` | mutation | مشروط | معاملة | [pmPlans.router.ts:94](../../server/routers/system/pmPlans.router.ts#L94) | — |
| `pmPlans.updateSubPlan` | mutation | مشروط | معاملة | [pmPlans.router.ts:137](../../server/routers/system/pmPlans.router.ts#L137) | — |
| `pmPlans.deleteSubPlan` | mutation | مشروط | معاملة | [pmPlans.router.ts:175](../../server/routers/system/pmPlans.router.ts#L175) | — |
| `pmPlans.createWorkOrderFromSubPlan` | mutation | مشروط | معاملة | [pmPlans.router.ts:180](../../server/routers/system/pmPlans.router.ts#L180) | — |

## إجراءات catalog

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `catalog.importExport.exportExcel` | mutation | مشروط | وثيقة | [catalogImportExport.router.ts:16](../../server/routers/catalog/catalogImportExport.router.ts#L16) | — |
| `catalog.importExport.exportItemsExcel` | mutation | مشروط | وثيقة | [catalogImportExport.router.ts:29](../../server/routers/catalog/catalogImportExport.router.ts#L29) | — |
| `catalog.importExport.exportTaxonomyTreeExcel` | mutation | مشروط | وثيقة | [catalogImportExport.router.ts:45](../../server/routers/catalog/catalogImportExport.router.ts#L45) | — |
| `catalog.importExport.importPreview` | mutation | مشروط | استعراض | [catalogImportExport.router.ts:57](../../server/routers/catalog/catalogImportExport.router.ts#L57) | — |
| `catalog.importExport.importCommit` | mutation | مشروط | معاملة | [catalogImportExport.router.ts:68](../../server/routers/catalog/catalogImportExport.router.ts#L68) | — |
| `catalog.audit.list` | query | قراءة | حساس | [catalog.router.ts:391](../../server/routers/catalog/catalog.router.ts#L391) | — |
| `catalog.nodes.list` | query | قراءة | استعراض | [catalog.router.ts:432](../../server/routers/catalog/catalog.router.ts#L432) | — |
| `catalog.nodes.getById` | query | قراءة | استعراض | [catalog.router.ts:479](../../server/routers/catalog/catalog.router.ts#L479) | — |
| `catalog.nodes.getChildren` | query | قراءة | استعراض | [catalog.router.ts:496](../../server/routers/catalog/catalog.router.ts#L496) | — |
| `catalog.nodes.create` | mutation | مشروط | معاملة | [catalog.router.ts:511](../../server/routers/catalog/catalog.router.ts#L511) | [كتالوج 574](../../server/routers/catalog/catalog.router.ts#L574) |
| `catalog.nodes.update` | mutation | مشروط | معاملة | [catalog.router.ts:589](../../server/routers/catalog/catalog.router.ts#L589) | [كتالوج 626](../../server/routers/catalog/catalog.router.ts#L626) |
| `catalog.nodes.previewMove` | mutation | مشروط | استعراض | [catalog.router.ts:642](../../server/routers/catalog/catalog.router.ts#L642) | — |
| `catalog.nodes.moveSubtree` | mutation | مشروط | معاملة | [catalog.router.ts:662](../../server/routers/catalog/catalog.router.ts#L662) | — |
| `catalog.nodes.delete` | mutation | مشروط | معاملة | [catalog.router.ts:689](../../server/routers/catalog/catalog.router.ts#L689) | [كتالوج 719](../../server/routers/catalog/catalog.router.ts#L719) |
| `catalog.nodes.reactivate` | mutation | مشروط | معاملة | [catalog.router.ts:734](../../server/routers/catalog/catalog.router.ts#L734) | [كتالوج 755](../../server/routers/catalog/catalog.router.ts#L755) |
| `catalog.items.count` | query | قراءة | استعراض | [catalog.router.ts:773](../../server/routers/catalog/catalog.router.ts#L773) | — |
| `catalog.items.list` | query | قراءة | استعراض | [catalog.router.ts:791](../../server/routers/catalog/catalog.router.ts#L791) | — |
| `catalog.items.getById` | query | قراءة | استعراض | [catalog.router.ts:917](../../server/routers/catalog/catalog.router.ts#L917) | — |
| `catalog.items.previewNextCode` | query | قراءة | استعراض | [catalog.router.ts:969](../../server/routers/catalog/catalog.router.ts#L969) | — |
| `catalog.items.create` | mutation | مشروط | معاملة | [catalog.router.ts:987](../../server/routers/catalog/catalog.router.ts#L987) | [كتالوج 1048](../../server/routers/catalog/catalog.router.ts#L1048) |
| `catalog.items.update` | mutation | مشروط | معاملة | [catalog.router.ts:1063](../../server/routers/catalog/catalog.router.ts#L1063) | [كتالوج 1153](../../server/routers/catalog/catalog.router.ts#L1153) |
| `catalog.items.delete` | mutation | مشروط | معاملة | [catalog.router.ts:1168](../../server/routers/catalog/catalog.router.ts#L1168) | [كتالوج 1183](../../server/routers/catalog/catalog.router.ts#L1183) |
| `catalog.items.reactivate` | mutation | مشروط | معاملة | [catalog.router.ts:1198](../../server/routers/catalog/catalog.router.ts#L1198) | [كتالوج 1216](../../server/routers/catalog/catalog.router.ts#L1216) |
| `catalog.itemCandidates.listPending` | query | قراءة | استعراض | [catalog.router.ts:1233](../../server/routers/catalog/catalog.router.ts#L1233) | — |
| `catalog.itemCandidates.suggestExisting` | mutation | مشروط | خدمة | [catalog.router.ts:1284](../../server/routers/catalog/catalog.router.ts#L1284) | — |
| `catalog.itemCandidates.markSameItem` | mutation | مشروط | معاملة | [catalog.router.ts:1439](../../server/routers/catalog/catalog.router.ts#L1439) | [كتالوج 1497](../../server/routers/catalog/catalog.router.ts#L1497) |
| `catalog.itemCandidates.markNotSameItem` | mutation | مشروط | معاملة | [catalog.router.ts:1509](../../server/routers/catalog/catalog.router.ts#L1509) | [كتالوج 1545](../../server/routers/catalog/catalog.router.ts#L1545) |
| `catalog.itemCandidates.linkExisting` | mutation | مشروط | معاملة | [catalog.router.ts:1556](../../server/routers/catalog/catalog.router.ts#L1556) | [كتالوج 1613](../../server/routers/catalog/catalog.router.ts#L1613) |
| `catalog.itemCandidates.previewNextCode` | query | قراءة | استعراض | [catalog.router.ts:1625](../../server/routers/catalog/catalog.router.ts#L1625) | — |
| `catalog.itemCandidates.approveNew` | mutation | مشروط | معاملة | [catalog.router.ts:1639](../../server/routers/catalog/catalog.router.ts#L1639) | [كتالوج 1768](../../server/routers/catalog/catalog.router.ts#L1768) |
| `catalog.settings.list` | query | قراءة | استعراض | [catalog.router.ts:1794](../../server/routers/catalog/catalog.router.ts#L1794) | — |
| `catalog.settings.get` | query | قراءة | استعراض | [catalog.router.ts:1800](../../server/routers/catalog/catalog.router.ts#L1800) | — |
| `catalog.units.list` | query | قراءة | استعراض | [catalog.router.ts:1821](../../server/routers/catalog/catalog.router.ts#L1821) | — |
| `catalog.units.create` | mutation | مشروط | معاملة | [catalog.router.ts:1837](../../server/routers/catalog/catalog.router.ts#L1837) | [كتالوج 1855](../../server/routers/catalog/catalog.router.ts#L1855) |
| `catalog.units.update` | mutation | مشروط | معاملة | [catalog.router.ts:1866](../../server/routers/catalog/catalog.router.ts#L1866) | [كتالوج 1881](../../server/routers/catalog/catalog.router.ts#L1881) |
| `catalog.units.delete` | mutation | مشروط | معاملة | [catalog.router.ts:1892](../../server/routers/catalog/catalog.router.ts#L1892) | [كتالوج 1905](../../server/routers/catalog/catalog.router.ts#L1905) |
| `catalog.units.reactivate` | mutation | مشروط | معاملة | [catalog.router.ts:1916](../../server/routers/catalog/catalog.router.ts#L1916) | [كتالوج 1929](../../server/routers/catalog/catalog.router.ts#L1929) |
| `catalog.suppliers.match` | query | قراءة | استعراض | [catalog.router.ts:1947](../../server/routers/catalog/catalog.router.ts#L1947) | — |
| `catalog.suppliers.list` | query | قراءة | استعراض | [catalog.router.ts:1986](../../server/routers/catalog/catalog.router.ts#L1986) | — |
| `catalog.suppliers.getById` | query | قراءة | استعراض | [catalog.router.ts:2011](../../server/routers/catalog/catalog.router.ts#L2011) | — |
| `catalog.suppliers.create` | mutation | مشروط | معاملة | [catalog.router.ts:2027](../../server/routers/catalog/catalog.router.ts#L2027) | [كتالوج 2078](../../server/routers/catalog/catalog.router.ts#L2078) |
| `catalog.suppliers.update` | mutation | مشروط | معاملة | [catalog.router.ts:2091](../../server/routers/catalog/catalog.router.ts#L2091) | [كتالوج 2154](../../server/routers/catalog/catalog.router.ts#L2154) |
| `catalog.suppliers.candidates.listPending` | query | قراءة | استعراض | [catalog.router.ts:2169](../../server/routers/catalog/catalog.router.ts#L2169) | — |
| `catalog.suppliers.candidates.linkExisting` | mutation | مشروط | معاملة | [catalog.router.ts:2179](../../server/routers/catalog/catalog.router.ts#L2179) | [كتالوج 2228](../../server/routers/catalog/catalog.router.ts#L2228) |
| `catalog.suppliers.candidates.approveNew` | mutation | مشروط | معاملة | [catalog.router.ts:2251](../../server/routers/catalog/catalog.router.ts#L2251) | [كتالوج 2324](../../server/routers/catalog/catalog.router.ts#L2324) |
| `catalog.suppliers.delete` | mutation | مشروط | معاملة | [catalog.router.ts:2356](../../server/routers/catalog/catalog.router.ts#L2356) | [كتالوج 2387](../../server/routers/catalog/catalog.router.ts#L2387) |
| `catalog.suppliers.stats` | query | قراءة | استعراض | [catalog.router.ts:2401](../../server/routers/catalog/catalog.router.ts#L2401) | — |
| `catalog.itemSuppliers.matchInvoiceItems` | mutation | مشروط | خدمة | [catalog.router.ts:2439](../../server/routers/catalog/catalog.router.ts#L2439) | [كتالوج 2555](../../server/routers/catalog/catalog.router.ts#L2555) |
| `catalog.itemSuppliers.listByItem` | query | قراءة | استعراض | [catalog.router.ts:2581](../../server/routers/catalog/catalog.router.ts#L2581) | — |
| `catalog.itemSuppliers.assign` | mutation | مشروط | معاملة | [catalog.router.ts:2618](../../server/routers/catalog/catalog.router.ts#L2618) | [كتالوج 2660](../../server/routers/catalog/catalog.router.ts#L2660) |
| `catalog.itemSuppliers.remove` | mutation | مشروط | معاملة | [catalog.router.ts:2733](../../server/routers/catalog/catalog.router.ts#L2733) | [كتالوج 2752](../../server/routers/catalog/catalog.router.ts#L2752) |
| `catalog.itemSuppliers.setPreferred` | mutation | مشروط | معاملة | [catalog.router.ts:2775](../../server/routers/catalog/catalog.router.ts#L2775) | [كتالوج 2795](../../server/routers/catalog/catalog.router.ts#L2795) |

## إجراءات catalogIntegrationTokens

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `catalogIntegrationTokens.list` | query | قراءة | حساس | [integration-tokens.router.ts:18](../../server/routers/catalog/integration-tokens.router.ts#L18) | — |
| `catalogIntegrationTokens.create` | mutation | مشروط | حساس | [integration-tokens.router.ts:19](../../server/routers/catalog/integration-tokens.router.ts#L19) | — |
| `catalogIntegrationTokens.revoke` | mutation | مشروط | حساس | [integration-tokens.router.ts:24](../../server/routers/catalog/integration-tokens.router.ts#L24) | — |

## إجراءات improvementIdeas

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `improvementIdeas.listPaginated` | query | قراءة | استعراض | [improvement-ideas.router.ts:30](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L30) | — |
| `improvementIdeas.getById` | query | قراءة | استعراض | [improvement-ideas.router.ts:49](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L49) | — |
| `improvementIdeas.create` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:65](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L65) | [تدقيق 97](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L97) |
| `improvementIdeas.getGroupedClassifiedCounts` | query | قراءة | استعراض | [improvement-ideas.router.ts:109](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L109) | — |
| `improvementIdeas.getClassifiedByGroup` | query | قراءة | استعراض | [improvement-ideas.router.ts:115](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L115) | — |
| `improvementIdeas.getApproved` | query | قراءة | استعراض | [improvement-ideas.router.ts:121](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L121) | — |
| `improvementIdeas.classify` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:129](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L129) | [تدقيق 145](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L145) |
| `improvementIdeas.saveCostStudy` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:153](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L153) | [تدقيق 165](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L165) |
| `improvementIdeas.savePlan` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:168](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L168) | [تدقيق 183](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L183) |
| `improvementIdeas.decide` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:187](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L187) | [تدقيق 214](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L214) |
| `improvementIdeas.linkToTicket` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:233](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L233) | [تدقيق 247](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L247) |
| `improvementIdeas.linkToPurchaseOrder` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:251](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L251) | [تدقيق 265](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L265) |
| `improvementIdeas.complete` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:269](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L269) | [تدقيق 299](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L299) |
| `improvementIdeas.executionSummary` | query | قراءة | استعراض | [improvement-ideas.router.ts:309](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L309) | — |
| `improvementIdeas.executionReference` | query | قراءة | استعراض | [improvement-ideas.router.ts:318](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L318) | — |
| `improvementIdeas.delete` | mutation | مشروط | معاملة | [improvement-ideas.router.ts:332](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L332) | [تدقيق 341](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L341) |

## إجراءات construction

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `construction.projects.list` | query | قراءة | استعراض | [projects.router.ts:81](../../server/routers/construction/projects.router.ts#L81) | — |
| `construction.projects.getById` | query | قراءة | استعراض | [projects.router.ts:129](../../server/routers/construction/projects.router.ts#L129) | — |
| `construction.projects.create` | mutation | مشروط | معاملة | [projects.router.ts:169](../../server/routers/construction/projects.router.ts#L169) | — |
| `construction.projects.update` | mutation | مشروط | معاملة | [projects.router.ts:229](../../server/routers/construction/projects.router.ts#L229) | — |
| `construction.projects.delete` | mutation | مشروط | معاملة | [projects.router.ts:263](../../server/routers/construction/projects.router.ts#L263) | — |
| `construction.projects.recalculateProgress` | mutation | مشروط | معاملة | [projects.router.ts:276](../../server/routers/construction/projects.router.ts#L276) | — |
| `construction.projects.portfolioStats` | query | قراءة | استعراض | [projects.router.ts:299](../../server/routers/construction/projects.router.ts#L299) | — |
| `construction.phases.list` | query | قراءة | استعراض | [phases.router.ts:37](../../server/routers/construction/phases.router.ts#L37) | — |
| `construction.phases.getById` | query | قراءة | استعراض | [phases.router.ts:65](../../server/routers/construction/phases.router.ts#L65) | — |
| `construction.phases.create` | mutation | مشروط | معاملة | [phases.router.ts:72](../../server/routers/construction/phases.router.ts#L72) | — |
| `construction.phases.update` | mutation | مشروط | معاملة | [phases.router.ts:103](../../server/routers/construction/phases.router.ts#L103) | — |
| `construction.phases.delete` | mutation | مشروط | معاملة | [phases.router.ts:130](../../server/routers/construction/phases.router.ts#L130) | — |
| `construction.phases.reorder` | mutation | مشروط | معاملة | [phases.router.ts:139](../../server/routers/construction/phases.router.ts#L139) | — |
| `construction.phases.recalculateProgress` | mutation | مشروط | معاملة | [phases.router.ts:157](../../server/routers/construction/phases.router.ts#L157) | — |
| `construction.activities.list` | query | قراءة | استعراض | [activities.router.ts:16](../../server/routers/construction/activities.router.ts#L16) | — |
| `construction.activities.listByProject` | query | قراءة | استعراض | [activities.router.ts:41](../../server/routers/construction/activities.router.ts#L41) | — |
| `construction.activities.create` | mutation | مشروط | معاملة | [activities.router.ts:50](../../server/routers/construction/activities.router.ts#L50) | — |
| `construction.activities.update` | mutation | مشروط | معاملة | [activities.router.ts:81](../../server/routers/construction/activities.router.ts#L81) | — |
| `construction.activities.delete` | mutation | مشروط | معاملة | [activities.router.ts:108](../../server/routers/construction/activities.router.ts#L108) | — |
| `construction.activities.reorder` | mutation | مشروط | معاملة | [activities.router.ts:116](../../server/routers/construction/activities.router.ts#L116) | — |
| `construction.tasks.list` | query | قراءة | استعراض | [tasks.router.ts:55](../../server/routers/construction/tasks.router.ts#L55) | — |
| `construction.tasks.kanban` | query | قراءة | استعراض | [tasks.router.ts:111](../../server/routers/construction/tasks.router.ts#L111) | — |
| `construction.tasks.gantt` | query | قراءة | استعراض | [tasks.router.ts:138](../../server/routers/construction/tasks.router.ts#L138) | — |
| `construction.tasks.getById` | query | قراءة | استعراض | [tasks.router.ts:148](../../server/routers/construction/tasks.router.ts#L148) | — |
| `construction.tasks.create` | mutation | مشروط | معاملة | [tasks.router.ts:178](../../server/routers/construction/tasks.router.ts#L178) | — |
| `construction.tasks.update` | mutation | مشروط | معاملة | [tasks.router.ts:218](../../server/routers/construction/tasks.router.ts#L218) | — |
| `construction.tasks.changeStatus` | mutation | مشروط | معاملة | [tasks.router.ts:253](../../server/routers/construction/tasks.router.ts#L253) | — |
| `construction.tasks.bulkChangeStatus` | mutation | مشروط | معاملة | [tasks.router.ts:298](../../server/routers/construction/tasks.router.ts#L298) | — |
| `construction.tasks.delete` | mutation | مشروط | معاملة | [tasks.router.ts:317](../../server/routers/construction/tasks.router.ts#L317) | — |
| `construction.taskComments.list` | query | قراءة | استعراض | [other-routers.ts:26](../../server/routers/construction/other-routers.ts#L26) | — |
| `construction.taskComments.create` | mutation | مشروط | معاملة | [other-routers.ts:35](../../server/routers/construction/other-routers.ts#L35) | — |
| `construction.taskComments.update` | mutation | مشروط | معاملة | [other-routers.ts:54](../../server/routers/construction/other-routers.ts#L54) | — |
| `construction.taskComments.delete` | mutation | مشروط | معاملة | [other-routers.ts:67](../../server/routers/construction/other-routers.ts#L67) | — |
| `construction.taskDependencies.list` | query | قراءة | استعراض | [other-routers.ts:82](../../server/routers/construction/other-routers.ts#L82) | — |
| `construction.taskDependencies.create` | mutation | مشروط | معاملة | [other-routers.ts:90](../../server/routers/construction/other-routers.ts#L90) | — |
| `construction.taskDependencies.delete` | mutation | مشروط | معاملة | [other-routers.ts:107](../../server/routers/construction/other-routers.ts#L107) | — |
| `construction.members.list` | query | قراءة | حساس | [other-routers.ts:119](../../server/routers/construction/other-routers.ts#L119) | — |
| `construction.members.add` | mutation | مشروط | حساس | [other-routers.ts:128](../../server/routers/construction/other-routers.ts#L128) | — |
| `construction.members.updateRole` | mutation | مشروط | حساس | [other-routers.ts:145](../../server/routers/construction/other-routers.ts#L145) | — |
| `construction.members.remove` | mutation | مشروط | حساس | [other-routers.ts:161](../../server/routers/construction/other-routers.ts#L161) | — |
| `construction.members.workload` | query | قراءة | حساس | [other-routers.ts:170](../../server/routers/construction/other-routers.ts#L170) | — |
| `construction.timeLogs.list` | query | قراءة | استعراض | [other-routers.ts:196](../../server/routers/construction/other-routers.ts#L196) | — |
| `construction.timeLogs.create` | mutation | مشروط | معاملة | [other-routers.ts:205](../../server/routers/construction/other-routers.ts#L205) | — |
| `construction.timeLogs.delete` | mutation | مشروط | معاملة | [other-routers.ts:231](../../server/routers/construction/other-routers.ts#L231) | — |
| `construction.timeLogs.projectSummary` | query | قراءة | استعراض | [other-routers.ts:239](../../server/routers/construction/other-routers.ts#L239) | — |
| `construction.customFields.list` | query | قراءة | استعراض | [other-routers.ts:254](../../server/routers/construction/other-routers.ts#L254) | — |
| `construction.customFields.create` | mutation | مشروط | معاملة | [other-routers.ts:263](../../server/routers/construction/other-routers.ts#L263) | — |
| `construction.customFields.delete` | mutation | مشروط | معاملة | [other-routers.ts:284](../../server/routers/construction/other-routers.ts#L284) | — |
| `construction.customFields.setValue` | mutation | مشروط | معاملة | [other-routers.ts:292](../../server/routers/construction/other-routers.ts#L292) | — |
| `construction.automations.list` | query | قراءة | استعراض | [other-routers.ts:315](../../server/routers/construction/other-routers.ts#L315) | — |
| `construction.automations.create` | mutation | مشروط | معاملة | [other-routers.ts:324](../../server/routers/construction/other-routers.ts#L324) | — |
| `construction.automations.toggle` | mutation | مشروط | معاملة | [other-routers.ts:345](../../server/routers/construction/other-routers.ts#L345) | — |
| `construction.automations.delete` | mutation | مشروط | معاملة | [other-routers.ts:354](../../server/routers/construction/other-routers.ts#L354) | — |
| `construction.goals.list` | query | قراءة | استعراض | [other-routers.ts:365](../../server/routers/construction/other-routers.ts#L365) | — |
| `construction.goals.create` | mutation | مشروط | معاملة | [other-routers.ts:374](../../server/routers/construction/other-routers.ts#L374) | — |
| `construction.goals.update` | mutation | مشروط | معاملة | [other-routers.ts:392](../../server/routers/construction/other-routers.ts#L392) | — |
| `construction.goals.delete` | mutation | مشروط | معاملة | [other-routers.ts:406](../../server/routers/construction/other-routers.ts#L406) | — |
| `construction.dailyReports.list` | query | قراءة | استعراض | [other-routers.ts:417](../../server/routers/construction/other-routers.ts#L417) | — |
| `construction.dailyReports.getByDate` | query | قراءة | استعراض | [other-routers.ts:441](../../server/routers/construction/other-routers.ts#L441) | — |
| `construction.dailyReports.create` | mutation | مشروط | معاملة | [other-routers.ts:453](../../server/routers/construction/other-routers.ts#L453) | — |
| `construction.dailyReports.approve` | mutation | مشروط | معاملة | [other-routers.ts:476](../../server/routers/construction/other-routers.ts#L476) | — |
| `construction.quantityTracking.list` | query | قراءة | استعراض | [other-routers.ts:489](../../server/routers/construction/other-routers.ts#L489) | — |
| `construction.quantityTracking.listByProject` | query | قراءة | استعراض | [other-routers.ts:497](../../server/routers/construction/other-routers.ts#L497) | — |
| `construction.quantityTracking.create` | mutation | مشروط | معاملة | [other-routers.ts:505](../../server/routers/construction/other-routers.ts#L505) | — |
| `construction.quantityTracking.update` | mutation | مشروط | معاملة | [other-routers.ts:525](../../server/routers/construction/other-routers.ts#L525) | — |
| `construction.quantityTracking.delete` | mutation | مشروط | معاملة | [other-routers.ts:540](../../server/routers/construction/other-routers.ts#L540) | — |
| `construction.changeOrders.list` | query | قراءة | استعراض | [other-routers.ts:552](../../server/routers/construction/other-routers.ts#L552) | — |
| `construction.changeOrders.create` | mutation | مشروط | معاملة | [other-routers.ts:561](../../server/routers/construction/other-routers.ts#L561) | — |
| `construction.changeOrders.approve` | mutation | مشروط | معاملة | [other-routers.ts:587](../../server/routers/construction/other-routers.ts#L587) | — |
| `construction.changeOrders.reject` | mutation | مشروط | معاملة | [other-routers.ts:597](../../server/routers/construction/other-routers.ts#L597) | — |
| `construction.safetyLogs.list` | query | قراءة | استعراض | [other-routers.ts:610](../../server/routers/construction/other-routers.ts#L610) | — |
| `construction.safetyLogs.create` | mutation | مشروط | معاملة | [other-routers.ts:634](../../server/routers/construction/other-routers.ts#L634) | — |
| `construction.safetyLogs.close` | mutation | مشروط | معاملة | [other-routers.ts:658](../../server/routers/construction/other-routers.ts#L658) | — |
| `construction.reports.delayAnalysis` | query | قراءة | استعراض | [other-routers.ts:677](../../server/routers/construction/other-routers.ts#L677) | — |
| `construction.reports.teamPerformance` | query | قراءة | استعراض | [other-routers.ts:693](../../server/routers/construction/other-routers.ts#L693) | — |
| `construction.reports.budgetSummary` | query | قراءة | استعراض | [other-routers.ts:709](../../server/routers/construction/other-routers.ts#L709) | — |
| `construction.reports.quantitySummary` | query | قراءة | استعراض | [other-routers.ts:727](../../server/routers/construction/other-routers.ts#L727) | — |
| `construction.reports.safetySummary` | query | قراءة | استعراض | [other-routers.ts:742](../../server/routers/construction/other-routers.ts#L742) | — |

## إجراءات externalMaintenance

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `externalMaintenance.listFollowup` | query | قراءة | استعراض | [external-maintenance.router.ts:94](../../server/routers/external-maintenance/external-maintenance.router.ts#L94) | — |
| `externalMaintenance.followupDetail` | query | قراءة | استعراض | [external-maintenance.router.ts:99](../../server/routers/external-maintenance/external-maintenance.router.ts#L99) | — |
| `externalMaintenance.returnForRouteReview` | mutation | مشروط | معاملة | [external-maintenance.router.ts:104](../../server/routers/external-maintenance/external-maintenance.router.ts#L104) | — |
| `externalMaintenance.routeReviews` | query | قراءة | استعراض | [external-maintenance.router.ts:106](../../server/routers/external-maintenance/external-maintenance.router.ts#L106) | — |
| `externalMaintenance.decideRouteReview` | mutation | مشروط | معاملة | [external-maintenance.router.ts:108](../../server/routers/external-maintenance/external-maintenance.router.ts#L108) | — |
| `externalMaintenance.getByTicket` | query | قراءة | استعراض | [external-maintenance.router.ts:110](../../server/routers/external-maintenance/external-maintenance.router.ts#L110) | — |
| `externalMaintenance.listForWarehouse` | query | قراءة | استعراض | [external-maintenance.router.ts:117](../../server/routers/external-maintenance/external-maintenance.router.ts#L117) | — |
| `externalMaintenance.listForDelegate` | query | قراءة | استعراض | [external-maintenance.router.ts:137](../../server/routers/external-maintenance/external-maintenance.router.ts#L137) | — |
| `externalMaintenance.decideDelegateReceipt` | mutation | مشروط | معاملة | [external-maintenance.router.ts:147](../../server/routers/external-maintenance/external-maintenance.router.ts#L147) | [تدقيق 164](../../server/routers/external-maintenance/external-maintenance.router.ts#L164) |
| `externalMaintenance.listForGate` | query | قراءة | استعراض | [external-maintenance.router.ts:174](../../server/routers/external-maintenance/external-maintenance.router.ts#L174) | — |
| `externalMaintenance.prepareByWarehouse` | mutation | مشروط | معاملة | [external-maintenance.router.ts:189](../../server/routers/external-maintenance/external-maintenance.router.ts#L189) | [تدقيق 251](../../server/routers/external-maintenance/external-maintenance.router.ts#L251) |
| `externalMaintenance.approveGateExit` | mutation | مشروط | معاملة | [external-maintenance.router.ts:264](../../server/routers/external-maintenance/external-maintenance.router.ts#L264) | [تدقيق 294](../../server/routers/external-maintenance/external-maintenance.router.ts#L294) |
| `externalMaintenance.approveGateEntry` | mutation | مشروط | معاملة | [external-maintenance.router.ts:307](../../server/routers/external-maintenance/external-maintenance.router.ts#L307) | [تدقيق 338](../../server/routers/external-maintenance/external-maintenance.router.ts#L338) |
| `externalMaintenance.receiveByWarehouse` | mutation | مشروط | معاملة | [external-maintenance.router.ts:351](../../server/routers/external-maintenance/external-maintenance.router.ts#L351) | [تدقيق 372](../../server/routers/external-maintenance/external-maintenance.router.ts#L372) |
| `externalMaintenance.handoverByWarehouse` | mutation | مشروط | معاملة | [external-maintenance.router.ts:385](../../server/routers/external-maintenance/external-maintenance.router.ts#L385) | [تدقيق 445](../../server/routers/external-maintenance/external-maintenance.router.ts#L445) |

## إجراءات pmv2

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `pmv2.simplified.status` | query | قراءة | استعراض | [simplified.ts:148](../../server/routers/pmv2/simplified.ts#L148) | — |
| `pmv2.simplified.teams` | query | قراءة | استعراض | [simplified.ts:165](../../server/routers/pmv2/simplified.ts#L165) | — |
| `pmv2.simplified.list` | query | قراءة | استعراض | [simplified.ts:173](../../server/routers/pmv2/simplified.ts#L173) | — |
| `pmv2.simplified.get` | query | قراءة | استعراض | [simplified.ts:194](../../server/routers/pmv2/simplified.ts#L194) | — |
| `pmv2.simplified.create` | mutation | مشروط | معاملة | [simplified.ts:226](../../server/routers/pmv2/simplified.ts#L226) | — |
| `pmv2.simplified.addItem` | mutation | مشروط | معاملة | [simplified.ts:229](../../server/routers/pmv2/simplified.ts#L229) | — |
| `pmv2.simplified.updatePlan` | mutation | مشروط | معاملة | [simplified.ts:244](../../server/routers/pmv2/simplified.ts#L244) | — |
| `pmv2.simplified.updateItem` | mutation | مشروط | معاملة | [simplified.ts:256](../../server/routers/pmv2/simplified.ts#L256) | — |
| `pmv2.simplified.disableItem` | mutation | مشروط | معاملة | [simplified.ts:268](../../server/routers/pmv2/simplified.ts#L268) | — |
| `pmv2.simplified.deletePlan` | mutation | مشروط | معاملة | [simplified.ts:279](../../server/routers/pmv2/simplified.ts#L279) | — |
| `pmv2.simplified.activate` | mutation | مشروط | معاملة | [simplified.ts:293](../../server/routers/pmv2/simplified.ts#L293) | — |
| `pmv2.simplified.pause` | mutation | مشروط | معاملة | [simplified.ts:294](../../server/routers/pmv2/simplified.ts#L294) | — |
| `pmv2.simplified.resume` | mutation | مشروط | معاملة | [simplified.ts:295](../../server/routers/pmv2/simplified.ts#L295) | — |
| `pmv2.organization.references.users` | query | قراءة | استعراض | [organization.ts:41](../../server/routers/pmv2/organization.ts#L41) | — |
| `pmv2.organization.references.warehouses` | query | قراءة | استعراض | [organization.ts:47](../../server/routers/pmv2/organization.ts#L47) | — |
| `pmv2.organization.specialties.list` | query | قراءة | استعراض | [organization.ts:53](../../server/routers/pmv2/organization.ts#L53) | — |
| `pmv2.organization.specialties.create` | mutation | مشروط | معاملة | [organization.ts:56](../../server/routers/pmv2/organization.ts#L56) | — |
| `pmv2.organization.specialties.update` | mutation | مشروط | معاملة | [organization.ts:77](../../server/routers/pmv2/organization.ts#L77) | — |
| `pmv2.organization.teams.list` | query | قراءة | استعراض | [organization.ts:103](../../server/routers/pmv2/organization.ts#L103) | — |
| `pmv2.organization.teams.create` | mutation | مشروط | معاملة | [organization.ts:107](../../server/routers/pmv2/organization.ts#L107) | — |
| `pmv2.organization.teams.update` | mutation | مشروط | معاملة | [organization.ts:126](../../server/routers/pmv2/organization.ts#L126) | — |
| `pmv2.organization.teams.members.list` | query | قراءة | استعراض | [organization.ts:148](../../server/routers/pmv2/organization.ts#L148) | — |
| `pmv2.organization.teams.members.add` | mutation | مشروط | معاملة | [organization.ts:154](../../server/routers/pmv2/organization.ts#L154) | — |
| `pmv2.organization.teams.members.deactivate` | mutation | مشروط | معاملة | [organization.ts:172](../../server/routers/pmv2/organization.ts#L172) | — |
| `pmv2.targets.sites` | query | قراءة | استعراض | [targets.ts:14](../../server/routers/pmv2/targets.ts#L14) | — |
| `pmv2.targets.sections` | query | قراءة | استعراض | [targets.ts:17](../../server/routers/pmv2/targets.ts#L17) | — |
| `pmv2.targets.assets` | query | قراءة | استعراض | [targets.ts:22](../../server/routers/pmv2/targets.ts#L22) | — |
| `pmv2.targets.validate` | query | قراءة | استعراض | [targets.ts:32](../../server/routers/pmv2/targets.ts#L32) | — |
| `pmv2.checklists.list` | query | قراءة | استعراض | [checklists.ts:45](../../server/routers/pmv2/checklists.ts#L45) | — |
| `pmv2.checklists.get` | query | قراءة | استعراض | [checklists.ts:51](../../server/routers/pmv2/checklists.ts#L51) | — |
| `pmv2.checklists.create` | mutation | مشروط | معاملة | [checklists.ts:58](../../server/routers/pmv2/checklists.ts#L58) | — |
| `pmv2.checklists.update` | mutation | مشروط | معاملة | [checklists.ts:76](../../server/routers/pmv2/checklists.ts#L76) | — |
| `pmv2.checklists.items.translateTitle` | mutation | مشروط | خدمة | [checklists.ts:98](../../server/routers/pmv2/checklists.ts#L98) | — |
| `pmv2.checklists.items.list` | query | قراءة | استعراض | [checklists.ts:111](../../server/routers/pmv2/checklists.ts#L111) | — |
| `pmv2.checklists.items.create` | mutation | مشروط | معاملة | [checklists.ts:125](../../server/routers/pmv2/checklists.ts#L125) | — |
| `pmv2.checklists.items.update` | mutation | مشروط | معاملة | [checklists.ts:152](../../server/routers/pmv2/checklists.ts#L152) | — |
| `pmv2.programs.list` | query | قراءة | استعراض | [programs.ts:44](../../server/routers/pmv2/programs.ts#L44) | — |
| `pmv2.programs.get` | query | قراءة | استعراض | [programs.ts:51](../../server/routers/pmv2/programs.ts#L51) | — |
| `pmv2.programs.create` | mutation | مشروط | معاملة | [programs.ts:58](../../server/routers/pmv2/programs.ts#L58) | — |
| `pmv2.programs.update` | mutation | مشروط | معاملة | [programs.ts:73](../../server/routers/pmv2/programs.ts#L73) | — |
| `pmv2.programs.targets.list` | query | قراءة | استعراض | [programs.ts:93](../../server/routers/pmv2/programs.ts#L93) | — |
| `pmv2.programs.targets.add` | mutation | مشروط | معاملة | [programs.ts:99](../../server/routers/pmv2/programs.ts#L99) | — |
| `pmv2.scheduler.duePrograms` | query | قراءة | استعراض | [scheduler.ts:10](../../server/routers/pmv2/scheduler.ts#L10) | — |
| `pmv2.scheduler.runForDate` | mutation | مشروط | معاملة | [scheduler.ts:14](../../server/routers/pmv2/scheduler.ts#L14) | — |
| `pmv2.tasks.dailyWorkload` | query | قراءة | استعراض | [tasks.ts:12](../../server/routers/pmv2/tasks.ts#L12) | — |
| `pmv2.tasks.list` | query | قراءة | استعراض | [tasks.ts:26](../../server/routers/pmv2/tasks.ts#L26) | — |
| `pmv2.tasks.items` | query | قراءة | استعراض | [tasks.ts:43](../../server/routers/pmv2/tasks.ts#L43) | — |
| `pmv2.technician.workspace` | query | قراءة | استعراض | [technician.ts:41](../../server/routers/pmv2/technician.ts#L41) | — |
| `pmv2.technician.today` | query | قراءة | استعراض | [technician.ts:44](../../server/routers/pmv2/technician.ts#L44) | — |
| `pmv2.technician.materialAttention` | query | قراءة | استعراض | [technician.ts:51](../../server/routers/pmv2/technician.ts#L51) | — |
| `pmv2.technician.items` | query | قراءة | استعراض | [technician.ts:55](../../server/routers/pmv2/technician.ts#L55) | — |
| `pmv2.technician.ticketHandoffContext` | query | قراءة | استعراض | [technician.ts:66](../../server/routers/pmv2/technician.ts#L66) | — |
| `pmv2.technician.evidence` | query | قراءة | استعراض | [technician.ts:78](../../server/routers/pmv2/technician.ts#L78) | — |
| `pmv2.technician.materialCatalog` | query | قراءة | استعراض | [technician.ts:91](../../server/routers/pmv2/technician.ts#L91) | — |
| `pmv2.technician.completionMaterials` | query | قراءة | استعراض | [technician.ts:110](../../server/routers/pmv2/technician.ts#L110) | — |
| `pmv2.technician.materialState` | query | قراءة | استعراض | [technician.ts:125](../../server/routers/pmv2/technician.ts#L125) | — |
| `pmv2.technician.readyMaterialReceipts` | query | قراءة | استعراض | [technician.ts:142](../../server/routers/pmv2/technician.ts#L142) | — |
| `pmv2.technician.submitMaterialNeed` | mutation | مشروط | معاملة | [technician.ts:157](../../server/routers/pmv2/technician.ts#L157) | — |
| `pmv2.technician.submitAndReceiveMaterialNeed` | mutation | مشروط | معاملة | [technician.ts:185](../../server/routers/pmv2/technician.ts#L185) | — |
| `pmv2.technician.receiveReadyMaterial` | mutation | مشروط | معاملة | [technician.ts:204](../../server/routers/pmv2/technician.ts#L204) | — |
| `pmv2.technician.visitState` | query | قراءة | استعراض | [technician.ts:219](../../server/routers/pmv2/technician.ts#L219) | — |
| `pmv2.technician.timeline` | query | قراءة | استعراض | [technician.ts:229](../../server/routers/pmv2/technician.ts#L229) | — |
| `pmv2.technician.resumeItem` | mutation | مشروط | معاملة | [technician.ts:239](../../server/routers/pmv2/technician.ts#L239) | — |
| `pmv2.technician.startItem` | mutation | مشروط | معاملة | [technician.ts:255](../../server/routers/pmv2/technician.ts#L255) | [خدمة 241](../../server/pmv2/technician/execution-service.ts#L241) |
| `pmv2.technician.endVisit` | mutation | مشروط | معاملة | [technician.ts:272](../../server/routers/pmv2/technician.ts#L272) | — |
| `pmv2.technician.submitBasicResult` | mutation | مشروط | معاملة | [technician.ts:285](../../server/routers/pmv2/technician.ts#L285) | — |
| `pmv2.technician.submitDependencyResult` | mutation | مشروط | معاملة | [technician.ts:308](../../server/routers/pmv2/technician.ts#L308) | — |
| `pmv2.warehouse.waitingMaterialQueue` | query | قراءة | استعراض | [warehouse.ts:42](../../server/routers/pmv2/warehouse.ts#L42) | — |
| `pmv2.warehouse.searchMaterialIdentityCandidates` | query | قراءة | استعراض | [warehouse.ts:51](../../server/routers/pmv2/warehouse.ts#L51) | — |
| `pmv2.warehouse.resolveMaterialIdentity` | mutation | مشروط | معاملة | [warehouse.ts:65](../../server/routers/pmv2/warehouse.ts#L65) | — |
| `pmv2.warehouse.prepareTransferHandoff` | mutation | مشروط | معاملة | [warehouse.ts:86](../../server/routers/pmv2/warehouse.ts#L86) | — |
| `pmv2.warehouse.preparePurchaseHandoff` | mutation | مشروط | معاملة | [warehouse.ts:102](../../server/routers/pmv2/warehouse.ts#L102) | — |
| `pmv2.warehouse.linkPurchaseOrder` | mutation | مشروط | معاملة | [warehouse.ts:113](../../server/routers/pmv2/warehouse.ts#L113) | — |
| `pmv2.warehouse.linkConfirmedTransfers` | mutation | مشروط | معاملة | [warehouse.ts:134](../../server/routers/pmv2/warehouse.ts#L134) | — |
| `pmv2.warehouse.readyToIssueQueue` | query | قراءة | استعراض | [warehouse.ts:155](../../server/routers/pmv2/warehouse.ts#L155) | — |
| `pmv2.warehouse.issueReadyRequirement` | mutation | مشروط | معاملة | [warehouse.ts:164](../../server/routers/pmv2/warehouse.ts#L164) | — |
| `pmv2.warehouse.linkConfirmedDelivery` | mutation | مشروط | معاملة | [warehouse.ts:182](../../server/routers/pmv2/warehouse.ts#L182) | — |
| `pmv2.warehouse.pendingReturns` | query | قراءة | استعراض | [warehouse.ts:198](../../server/routers/pmv2/warehouse.ts#L198) | — |
| `pmv2.warehouse.confirmPendingReturn` | mutation | مشروط | معاملة | [warehouse.ts:206](../../server/routers/pmv2/warehouse.ts#L206) | — |
| `pmv2.monitoring.overview` | query | قراءة | استعراض | [monitoring.ts:13](../../server/routers/pmv2/monitoring.ts#L13) | — |
| `pmv2.monitoring.taskDetail` | query | قراءة | استعراض | [monitoring.ts:18](../../server/routers/pmv2/monitoring.ts#L18) | — |
| `pmv2.monitoring.slaRules` | query | قراءة | استعراض | [monitoring.ts:25](../../server/routers/pmv2/monitoring.ts#L25) | — |
| `pmv2.monitoring.updateSlaRule` | mutation | مشروط | معاملة | [monitoring.ts:27](../../server/routers/pmv2/monitoring.ts#L27) | — |
| `pmv2.monitoring.runAlertSweep` | mutation | مشروط | معاملة | [monitoring.ts:36](../../server/routers/pmv2/monitoring.ts#L36) | — |
| `pmv2.reports.filters` | query | قراءة | استعراض | [reports.ts:11](../../server/routers/pmv2/reports.ts#L11) | — |
| `pmv2.reports.daily` | query | قراءة | استعراض | [reports.ts:16](../../server/routers/pmv2/reports.ts#L16) | — |
| `pmv2.reports.markReviewed` | mutation | مشروط | معاملة | [reports.ts:27](../../server/routers/pmv2/reports.ts#L27) | — |
| `pmv2.reports.clearReview` | mutation | مشروط | معاملة | [reports.ts:40](../../server/routers/pmv2/reports.ts#L40) | — |

## إجراءات maintenanceTeams

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `maintenanceTeams.list` | query | قراءة | استعراض | [router.ts:50](../../server/routers/maintenance-teams/router.ts#L50) | — |
| `maintenanceTeams.create` | mutation | مشروط | معاملة | [router.ts:51](../../server/routers/maintenance-teams/router.ts#L51) | — |
| `maintenanceTeams.save` | mutation | مشروط | معاملة | [router.ts:64](../../server/routers/maintenance-teams/router.ts#L64) | — |
| `maintenanceTeams.setActive` | mutation | مشروط | معاملة | [router.ts:86](../../server/routers/maintenance-teams/router.ts#L86) | — |
| `maintenanceTeams.setMembership` | mutation | مشروط | معاملة | [router.ts:95](../../server/routers/maintenance-teams/router.ts#L95) | — |

## إجراءات ticketTeamAssignments

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `ticketTeamAssignments.candidates` | query | قراءة | استعراض | [assignment.router.ts:21](../../server/routers/maintenance-teams/assignment.router.ts#L21) | — |
| `ticketTeamAssignments.queue` | query | قراءة | استعراض | [assignment.router.ts:22](../../server/routers/maintenance-teams/assignment.router.ts#L22) | — |
| `ticketTeamAssignments.list` | query | قراءة | استعراض | [assignment.router.ts:29](../../server/routers/maintenance-teams/assignment.router.ts#L29) | — |
| `ticketTeamAssignments.warehouseRequests` | query | قراءة | استعراض | [assignment.router.ts:33](../../server/routers/maintenance-teams/assignment.router.ts#L33) | — |
| `ticketTeamAssignments.assign` | mutation | مشروط | معاملة | [assignment.router.ts:34](../../server/routers/maintenance-teams/assignment.router.ts#L34) | — |

## إجراءات ticketTeamExecution

| الاسم | النوع | المسجّل العام | المطلوب | الموضع | موضع تسجيل |
|---|---|---|---|---|---|
| `ticketTeamExecution.warehouseTicket` | query | قراءة | استعراض | [execution.router.ts:97](../../server/routers/maintenance-teams/execution.router.ts#L97) | — |
| `ticketTeamExecution.units` | query | قراءة | استعراض | [execution.router.ts:101](../../server/routers/maintenance-teams/execution.router.ts#L101) | — |
| `ticketTeamExecution.searchMaterialIdentityCandidates` | query | قراءة | استعراض | [execution.router.ts:107](../../server/routers/maintenance-teams/execution.router.ts#L107) | — |
| `ticketTeamExecution.startItem` | mutation | مشروط | معاملة | [execution.router.ts:114](../../server/routers/maintenance-teams/execution.router.ts#L114) | — |
| `ticketTeamExecution.resumeItem` | mutation | مشروط | معاملة | [execution.router.ts:117](../../server/routers/maintenance-teams/execution.router.ts#L117) | — |
| `ticketTeamExecution.endVisit` | mutation | مشروط | معاملة | [execution.router.ts:120](../../server/routers/maintenance-teams/execution.router.ts#L120) | — |
| `ticketTeamExecution.beginMaterialNeed` | mutation | مشروط | معاملة | [execution.router.ts:123](../../server/routers/maintenance-teams/execution.router.ts#L123) | — |
| `ticketTeamExecution.registerMaterialNeed` | mutation | مشروط | معاملة | [execution.router.ts:128](../../server/routers/maintenance-teams/execution.router.ts#L128) | — |
| `ticketTeamExecution.prepareSupply` | mutation | مشروط | معاملة | [execution.router.ts:148](../../server/routers/maintenance-teams/execution.router.ts#L148) | — |
| `ticketTeamExecution.issue` | mutation | مشروط | معاملة | [execution.router.ts:168](../../server/routers/maintenance-teams/execution.router.ts#L168) | — |
| `ticketTeamExecution.transferFromForm` | mutation | مشروط | معاملة | [execution.router.ts:183](../../server/routers/maintenance-teams/execution.router.ts#L183) | — |
| `ticketTeamExecution.details` | query | قراءة | استعراض | [execution.router.ts:221](../../server/routers/maintenance-teams/execution.router.ts#L221) | — |
| `ticketTeamExecution.balances` | query | قراءة | استعراض | [execution.router.ts:226](../../server/routers/maintenance-teams/execution.router.ts#L226) | — |
| `ticketTeamExecution.outcome` | mutation | مشروط | معاملة | [execution.router.ts:263](../../server/routers/maintenance-teams/execution.router.ts#L263) | — |
| `ticketTeamExecution.preview` | query | قراءة | استعراض | [execution.router.ts:294](../../server/routers/maintenance-teams/execution.router.ts#L294) | — |
| `ticketTeamExecution.request` | mutation | مشروط | معاملة | [execution.router.ts:309](../../server/routers/maintenance-teams/execution.router.ts#L309) | — |
| `ticketTeamExecution.receive` | mutation | مشروط | معاملة | [execution.router.ts:332](../../server/routers/maintenance-teams/execution.router.ts#L332) | — |
| `ticketTeamExecution.resolve` | mutation | مشروط | معاملة | [execution.router.ts:339](../../server/routers/maintenance-teams/execution.router.ts#L339) | — |
| `ticketTeamExecution.provide` | mutation | مشروط | معاملة | [execution.router.ts:364](../../server/routers/maintenance-teams/execution.router.ts#L364) | — |
| `ticketTeamExecution.purchaseReceipt` | mutation | مشروط | معاملة | [execution.router.ts:392](../../server/routers/maintenance-teams/execution.router.ts#L392) | — |
| `ticketTeamExecution.returnMaterial` | mutation | مشروط | معاملة | [execution.router.ts:403](../../server/routers/maintenance-teams/execution.router.ts#L403) | — |
| `ticketTeamExecution.review` | mutation | مشروط | معاملة | [execution.router.ts:430](../../server/routers/maintenance-teams/execution.router.ts#L430) | — |
| `ticketTeamExecution.catalog` | query | قراءة | استعراض | [execution.router.ts:456](../../server/routers/maintenance-teams/execution.router.ts#L456) | — |

## أنواع حقول الوقت في تعريفات Drizzle

| النوع والدقة | عدد الحقول |
|---|---|
| timestamp(0) | 345 |
| datetime(3) | 4 |

## جرد حقول الوقت

| الجدول | الحقول حسب الدقة في التعريف | الموضع |
|---|---|---|
| `asset_categories` | `timestamp(0)` `createdAt` | [schema.ts:5](../../drizzle/schema.ts#L5) |
| `center_categories` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:11](../../drizzle/schema.ts#L11) |
| `asset_metrics` | `timestamp(0)` `lastFailureDate`، `lastRepairDate`، `createdAt`، `updatedAt` | [schema.ts:27](../../drizzle/schema.ts#L27) |
| `asset_spare_parts` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:42](../../drizzle/schema.ts#L42) |
| `assets` | `timestamp(0)` `purchaseDate`، `warrantyExpiry`، `lastMaintenanceDate`، `nextMaintenanceDate`، `createdAt`، `updatedAt` | [schema.ts:53](../../drizzle/schema.ts#L53) |
| `attachments` | `timestamp(0)` `createdAt` | [schema.ts:89](../../drizzle/schema.ts#L89) |
| `audit_logs` | `timestamp(0)` `createdAt` | [schema.ts:105](../../drizzle/schema.ts#L105) |
| `ai_response_cache` | `timestamp(0)` `expiresAt`، `lastHitAt`، `createdAt`، `updatedAt` | [schema.ts:122](../../drizzle/schema.ts#L122) |
| `backups` | `timestamp(0)` `createdAt` | [schema.ts:141](../../drizzle/schema.ts#L141) |
| `catalog_audit_logs` | `timestamp(0)` `createdAt` | [schema.ts:154](../../drizzle/schema.ts#L154) |
| `catalog_code_aliases` | `timestamp(0)` `createdAt` | [schema.ts:167](../../drizzle/schema.ts#L167) |
| `catalog_business` | `timestamp(0)` `lastRestockDate`، `createdAt`، `updatedAt` | [schema.ts:181](../../drizzle/schema.ts#L181) |
| `catalog_item_alternatives` | `timestamp(0)` `createdAt` | [schema.ts:209](../../drizzle/schema.ts#L209) |
| `catalog_item_compatibility` | `timestamp(0)` `createdAt` | [schema.ts:219](../../drizzle/schema.ts#L219) |
| `catalog_item_images` | `timestamp(0)` `createdAt` | [schema.ts:229](../../drizzle/schema.ts#L229) |
| `catalog_item_nodes` | `timestamp(0)` `createdAt` | [schema.ts:238](../../drizzle/schema.ts#L238) |
| `catalog_item_specs` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:246](../../drizzle/schema.ts#L246) |
| `catalog_items` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:259](../../drizzle/schema.ts#L259) |
| `catalog_items_backup_20260601` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:283](../../drizzle/schema.ts#L283) |
| `catalog_knowledge` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:303](../../drizzle/schema.ts#L303) |
| `catalog_nodes` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:325](../../drizzle/schema.ts#L325) |
| `catalog_settings` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:345](../../drizzle/schema.ts#L345) |
| `catalog_supplier_prices` | `timestamp(0)` `updatedAt`، `createdAt` | [schema.ts:358](../../drizzle/schema.ts#L358) |
| `catalog_suppliers` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:378](../../drizzle/schema.ts#L378) |
| `catalog_supplier_aliases` | `timestamp(0)` `createdAt` | [schema.ts:405](../../drizzle/schema.ts#L405) |
| `catalog_supplier_candidates` | `timestamp(0)` `resolvedAt`، `createdAt`، `updatedAt` | [schema.ts:421](../../drizzle/schema.ts#L421) |
| `catalog_supplier_item_aliases` | `timestamp(0)` `lastConfirmedAt`، `createdAt`، `updatedAt` | [schema.ts:451](../../drizzle/schema.ts#L451) |
| `catalog_item_candidates` | `timestamp(0)` `resolvedAt`، `createdAt`، `updatedAt` | [schema.ts:478](../../drizzle/schema.ts#L478) |
| `catalog_item_candidate_duplicate_decisions` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:515](../../drizzle/schema.ts#L515) |
| `catalog_units` | `timestamp(0)` `createdAt` | [schema.ts:532](../../drizzle/schema.ts#L532) |
| `catalog_integration_tokens` | `timestamp(0)` `createdAt`، `revokedAt` | [schema.ts:540](../../drizzle/schema.ts#L540) |
| `construction_activities` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:552](../../drizzle/schema.ts#L552) |
| `construction_automations` | `timestamp(0)` `lastRunAt`، `createdAt`، `updatedAt` | [schema.ts:589](../../drizzle/schema.ts#L589) |
| `construction_change_orders` | `timestamp(0)` `approvedAt`، `createdAt`، `updatedAt` | [schema.ts:610](../../drizzle/schema.ts#L610) |
| `construction_custom_fields` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:636](../../drizzle/schema.ts#L636) |
| `construction_daily_reports` | `timestamp(0)` `submittedAt`، `approvedAt`، `createdAt`، `updatedAt` | [schema.ts:652](../../drizzle/schema.ts#L652) |
| `construction_field_values` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:678](../../drizzle/schema.ts#L678) |
| `construction_goals` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:692](../../drizzle/schema.ts#L692) |
| `construction_phases` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:713](../../drizzle/schema.ts#L713) |
| `construction_project_members` | `timestamp(0)` `joinedAt` | [schema.ts:747](../../drizzle/schema.ts#L747) |
| `construction_projects` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:764](../../drizzle/schema.ts#L764) |
| `construction_quantity_tracking` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:802](../../drizzle/schema.ts#L802) |
| `construction_safety_logs` | `timestamp(0)` `closedAt`، `createdAt`، `updatedAt` | [schema.ts:823](../../drizzle/schema.ts#L823) |
| `construction_task_comments` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:850](../../drizzle/schema.ts#L850) |
| `construction_task_dependencies` | `timestamp(0)` `createdAt` | [schema.ts:867](../../drizzle/schema.ts#L867) |
| `construction_tasks` | `timestamp(0)` `assignedAt`، `completedAt`، `createdAt`، `updatedAt` | [schema.ts:882](../../drizzle/schema.ts#L882) |
| `construction_time_logs` | `timestamp(0)` `startTime`، `endTime`، `createdAt`، `updatedAt` | [schema.ts:939](../../drizzle/schema.ts#L939) |
| `delivery_documents` | `timestamp(0)` `createdAt` | [schema.ts:961](../../drizzle/schema.ts#L961) |
| `warehouse_issue_batches` | `timestamp(0)` `createdAt` | [schema.ts:1003](../../drizzle/schema.ts#L1003) |
| `warehouse_issue_batch_items` | `timestamp(0)` `createdAt` | [schema.ts:1025](../../drizzle/schema.ts#L1025) |
| `warehouse_issue_batch_number_counter` | `timestamp(0)` `createdAt` | [schema.ts:1053](../../drizzle/schema.ts#L1053) |
| `external_maintenance_jobs` | `timestamp(0)` `delegateReceiptAt`، `warehousePreparedAt`، `gateExitApprovedAt`، `delegateReadyForReturnAt`، `gateEntryApprovedAt`، `warehouseReceivedAt`، `handoverAt`، `createdAt`، `updatedAt` | [schema.ts:1059](../../drizzle/schema.ts#L1059) |
| `delivery_number_counter` | `timestamp(0)` `createdAt` | [schema.ts:1139](../../drizzle/schema.ts#L1139) |
| `disposal_items` | `timestamp(0)` `createdAt` | [schema.ts:1145](../../drizzle/schema.ts#L1145) |
| `disposal_number_counter` | — | [schema.ts:1165](../../drizzle/schema.ts#L1165) |
| `disposal_operations` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1170](../../drizzle/schema.ts#L1170) |
| `entity_translations` | `timestamp(0)` `lastAttemptAt`، `approvedAt`، `createdAt`، `updatedAt` | [schema.ts:1189](../../drizzle/schema.ts#L1189) |
| `improvement_ideas` | `timestamp(0)` `costStudiedAt`، `evaluatedAt`، `triagedAt`، `decidedAt`، `postponedUntil`، `completedAt`، `createdAt`، `updatedAt` | [schema.ts:1207](../../drizzle/schema.ts#L1207) |
| `inspection_results` | `timestamp(0)` `submittedAt`، `approvedAt`، `returnedAt`، `createdAt`، `updatedAt` | [schema.ts:1277](../../drizzle/schema.ts#L1277) |
| `inventory` | `timestamp(0)` `lastRestockedAt`، `createdAt`، `updatedAt` • `datetime(3)` `issueUnitApprovedAt` | [schema.ts:1313](../../drizzle/schema.ts#L1313) |
| `inventory_lot_number_counter` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1360](../../drizzle/schema.ts#L1360) |
| `inventory_lots` | `timestamp(0)` `specificationReviewedAt`، `createdAt`، `updatedAt` | [schema.ts:1368](../../drizzle/schema.ts#L1368) |
| `inventory_lot_balances` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1420](../../drizzle/schema.ts#L1420) |
| `inventory_backup_20260704` | `timestamp(0)` `lastRestockedAt`، `createdAt`، `updatedAt` | [schema.ts:1434](../../drizzle/schema.ts#L1434) |
| `inventory_count_snapshots` | `timestamp(0)` `createdAt` | [schema.ts:1469](../../drizzle/schema.ts#L1469) |
| `inventory_count_items` | `timestamp(0)` `countedAt`، `createdAt` | [schema.ts:1487](../../drizzle/schema.ts#L1487) |
| `inventory_count_number_counter` | — | [schema.ts:1512](../../drizzle/schema.ts#L1512) |
| `inventory_count_operations` | `timestamp(0)` `completedAt`، `createdAt`، `updatedAt` | [schema.ts:1517](../../drizzle/schema.ts#L1517) |
| `inventory_settlement_items` | `timestamp(0)` `createdAt` | [schema.ts:1546](../../drizzle/schema.ts#L1546) |
| `inventory_settlement_number_counter` | — | [schema.ts:1571](../../drizzle/schema.ts#L1571) |
| `inventory_settlements` | `timestamp(0)` `appliedAt`، `createdAt` | [schema.ts:1576](../../drizzle/schema.ts#L1576) |
| `inventory_settlement_drafts` | `timestamp(0)` `submittedAt`، `appliedAt`، `createdAt`، `updatedAt` | [schema.ts:1597](../../drizzle/schema.ts#L1597) |
| `inventory_settlement_draft_events` | `timestamp(0)` `createdAt` | [schema.ts:1624](../../drizzle/schema.ts#L1624) |
| `inventory_count_corrections` | `timestamp(0)` `correctedAt`، `createdAt` | [schema.ts:1638](../../drizzle/schema.ts#L1638) |
| `material_execution_cost_contexts` | `timestamp(0)` `createdAt` | [schema.ts:1659](../../drizzle/schema.ts#L1659) |
| `inventory_issue_cost_allocations` | `timestamp(0)` `createdAt` | [schema.ts:1671](../../drizzle/schema.ts#L1671) |
| `inventory_transactions` | `timestamp(0)` `createdAt` | [schema.ts:1695](../../drizzle/schema.ts#L1695) |
| `inventory_transactions_legacy_orphans` | `timestamp(0)` `createdAt`، `archivedAt` | [schema.ts:1725](../../drizzle/schema.ts#L1725) |
| `item_barcode_counter` | `timestamp(0)` `created_at` | [schema.ts:1749](../../drizzle/schema.ts#L1749) |
| `notifications` | `timestamp(0)` `createdAt` | [schema.ts:1755](../../drizzle/schema.ts#L1755) |
| `ocr_jobs` | `timestamp(0)` `createdAt`، `completedAt`، `approvedAt` | [schema.ts:1771](../../drizzle/schema.ts#L1771) |
| `pm_checklist_items` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1796](../../drizzle/schema.ts#L1796) |
| `pm_execution_results` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1810](../../drizzle/schema.ts#L1810) |
| `pm_execution_sessions` | `timestamp(0)` `startedAt`، `completedAt`، `createdAt`، `updatedAt` | [schema.ts:1825](../../drizzle/schema.ts#L1825) |
| `pm_jobs` | `timestamp(0)` `dueDate`، `executedDate`، `createdAt`، `updatedAt` | [schema.ts:1846](../../drizzle/schema.ts#L1846) |
| `pm_main_plans` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1859](../../drizzle/schema.ts#L1859) |
| `pm_material_request_items` | `timestamp(0)` `deliveredAt`، `createdAt`، `updatedAt` | [schema.ts:1870](../../drizzle/schema.ts#L1870) |
| `pm_material_requests` | `timestamp(0)` `reviewedAt`، `createdAt`، `updatedAt` | [schema.ts:1891](../../drizzle/schema.ts#L1891) |
| `pm_sub_plan_checklist_items` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:1907](../../drizzle/schema.ts#L1907) |
| `pm_sub_plans` | `timestamp(0)` `nextDueDate`، `lastGeneratedAt`، `createdAt`، `updatedAt` | [schema.ts:1924](../../drizzle/schema.ts#L1924) |
| `pm_work_order_branches` | `timestamp(0)` `createdAt` | [schema.ts:1953](../../drizzle/schema.ts#L1953) |
| `pm_work_orders` | `timestamp(0)` `scheduledDate`، `completedDate`، `createdAt`، `updatedAt` | [schema.ts:1963](../../drizzle/schema.ts#L1963) |
| `po_pricing_batches` | `timestamp(0)` `submittedAt`، `accountingApprovedAt`، `managementApprovedAt`، `rejectedAt`، `createdAt`، `updatedAt` | [schema.ts:1993](../../drizzle/schema.ts#L1993) |
| `preventive_plans` | `timestamp(0)` `lastGeneratedAt`، `nextDueDate`، `createdAt`، `updatedAt` | [schema.ts:2035](../../drizzle/schema.ts#L2035) |
| `procurement_comments` | `timestamp(0)` `createdAt` | [schema.ts:2068](../../drizzle/schema.ts#L2068) |
| `purchase_order_item_history` | `timestamp(0)` `createdAt` | [schema.ts:2083](../../drizzle/schema.ts#L2083) |
| `purchase_packages` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2118](../../drizzle/schema.ts#L2118) |
| `purchase_order_number_counter` | `timestamp(0)` `createdAt` | [schema.ts:2133](../../drizzle/schema.ts#L2133) |
| `purchase_package_number_counter` | `timestamp(0)` `createdAt` | [schema.ts:2142](../../drizzle/schema.ts#L2142) |
| `purchase_package_submissions` | `timestamp(0)` `accountingApprovedAt`، `managementApprovedAt`، `createdAt` | [schema.ts:2152](../../drizzle/schema.ts#L2152) |
| `purchase_order_items` | `timestamp(0)` `reviewedAt`، `delegateAssignedAt`، `delegateChangeRequestedAt`، `purchasedAt`، `receivedAt`، `createdAt`، `updatedAt`، `deliveredAt`، `returnedAt`، `itemRevisionRequestedAt`، `purchaseCancelledAt` | [schema.ts:2172](../../drizzle/schema.ts#L2172) |
| `purchase_orders` | `timestamp(0)` `accountingApprovedAt`، `managementApprovedAt`، `rejectedAt`، `createdAt`، `submittedAt`، `updatedAt`، `reviewedAt` | [schema.ts:2264](../../drizzle/schema.ts#L2264) |
| `pscm_purchase_items` | — | [schema.ts:2327](../../drizzle/schema.ts#L2327) |
| `pscm_fulfillment_issues` | — | [schema.ts:2339](../../drizzle/schema.ts#L2339) |
| `purchase_orders_legacy_orphans` | `timestamp(0)` `accountingApprovedAt`، `managementApprovedAt`، `rejectedAt`، `createdAt`، `updatedAt`، `reviewedAt`، `archivedAt` | [schema.ts:2350](../../drizzle/schema.ts#L2350) |
| `push_subscriptions` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2381](../../drizzle/schema.ts#L2381) |
| `return_documents` | `timestamp(0)` `createdAt` | [schema.ts:2393](../../drizzle/schema.ts#L2393) |
| `sections` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2416](../../drizzle/schema.ts#L2416) |
| `sites` | `timestamp(0)` `createdAt` | [schema.ts:2428](../../drizzle/schema.ts#L2428) |
| `suppliers` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2439](../../drizzle/schema.ts#L2439) |
| `technicians` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2453](../../drizzle/schema.ts#L2453) |
| `ticket_confirmations` | `timestamp(0)` `createdAt` | [schema.ts:2466](../../drizzle/schema.ts#L2466) |
| `ticket_status_history` | `timestamp(0)` `createdAt` | [schema.ts:2478](../../drizzle/schema.ts#L2478) |
| `ticket_items` | `timestamp(0)` `routedAt`، `approvedAt`، `assignedAt`، `closedAt`، `createdAt`، `updatedAt` | [schema.ts:2501](../../drizzle/schema.ts#L2501) |
| `tickets` | `timestamp(0)` `closedAt`، `createdAt`، `updatedAt`، `inspectionSubmittedAt`، `inspectionApprovedAt`، `inspectionReturnedAt`، `gateExitApprovedAt`، `gateEntryApprovedAt`، `externalRepairCompletedAt`، `assignedAt`، `maintenanceRoutedAt` | [schema.ts:2548](../../drizzle/schema.ts#L2548) |
| `it_purchase_needs` | `timestamp(0)` `createdAt` | [schema.ts:2644](../../drizzle/schema.ts#L2644) |
| `ticket_departments` | `timestamp(0)` `claimedAt`، `routedAt`، `createdAt`، `updatedAt` | [schema.ts:2658](../../drizzle/schema.ts#L2658) |
| `ticket_tasks` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2684](../../drizzle/schema.ts#L2684) |
| `ticket_task_assignees` | `timestamp(0)` `assignedAt` | [schema.ts:2704](../../drizzle/schema.ts#L2704) |
| `translation_jobs` | `timestamp(0)` `createdAt`، `updatedAt`، `completedAt` | [schema.ts:2716](../../drizzle/schema.ts#L2716) |
| `translation_versions` | `timestamp(0)` `createdAt` | [schema.ts:2735](../../drizzle/schema.ts#L2735) |
| `two_factor_audit_logs` | `timestamp(0)` `createdAt` | [schema.ts:2746](../../drizzle/schema.ts#L2746) |
| `two_factor_secrets` | `timestamp(0)` `enabledAt`، `createdAt`، `updatedAt` | [schema.ts:2757](../../drizzle/schema.ts#L2757) |
| `users` | `timestamp(0)` `createdAt`، `updatedAt`، `lastSignedIn` | [schema.ts:2768](../../drizzle/schema.ts#L2768) |
| `warehouse_receipt_items` | `timestamp(0)` `createdAt` | [schema.ts:2790](../../drizzle/schema.ts#L2790) |
| `warehouse_receipt_items_legacy_orphans` | `timestamp(0)` `createdAt`، `archivedAt` | [schema.ts:2825](../../drizzle/schema.ts#L2825) |
| `warehouse_receipts` | `timestamp(0)` `receivedAt`، `createdAt`، `updatedAt`، `approvedAt` | [schema.ts:2850](../../drizzle/schema.ts#L2850) |
| `warehouse_receipts_legacy_orphans` | `timestamp(0)` `receivedAt`، `createdAt`، `updatedAt`، `approvedAt`، `archivedAt` | [schema.ts:2892](../../drizzle/schema.ts#L2892) |
| `warehouse_returns` | `timestamp(0)` `returnedAt`، `createdAt` | [schema.ts:2930](../../drizzle/schema.ts#L2930) |
| `warehouses` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:2954](../../drizzle/schema.ts#L2954) |
| `warehouse_transfers` | `timestamp(0)` `createdAt` | [schema.ts:2983](../../drizzle/schema.ts#L2983) |
| `warehouse_transfer_batches` | `timestamp(0)` `createdAt` | [schema.ts:3017](../../drizzle/schema.ts#L3017) |
| `warehouse_transfer_batch_number_counter` | — | [schema.ts:3033](../../drizzle/schema.ts#L3033) |
| `warehouse_transfer_number_counter` | — | [schema.ts:3038](../../drizzle/schema.ts#L3038) |
| `ticket_number_counter` | `timestamp(0)` `createdAt` | [schema.ts:3056](../../drizzle/schema.ts#L3056) |
| `pmv2_material_purchase_links` | `timestamp(0)` `createdAt` | [schema.ts:3063](../../drizzle/schema.ts#L3063) |
| `pmv2_task_ticket_links` | `timestamp(0)` `createdAt` | [schema.ts:3081](../../drizzle/schema.ts#L3081) |
| `pmv2_material_usages` | `timestamp(0)` `createdAt` | [schema.ts:3094](../../drizzle/schema.ts#L3094) |
| `pmv2_request_reminders` | `timestamp(0)` `createdAt` | [schema.ts:3126](../../drizzle/schema.ts#L3126) |
| `pmv2_sla_rules` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:3145](../../drizzle/schema.ts#L3145) |
| `pmv2_alert_deliveries` | `timestamp(0)` `createdAt` | [schema.ts:3161](../../drizzle/schema.ts#L3161) |
| `pmv2_daily_report_reviews` | `timestamp(0)` `reviewedAt`، `createdAt`، `updatedAt` | [schema.ts:3181](../../drizzle/schema.ts#L3181) |
| `pmv2_specialties` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:3204](../../drizzle/schema.ts#L3204) |
| `pmv2_teams` | — | [schema.ts:3224](../../drizzle/schema.ts#L3224) |
| `pmv2_team_members` | `timestamp(0)` `joinedAt`، `leftAt` | [schema.ts:3240](../../drizzle/schema.ts#L3240) |
| `pmv2_checklists` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:3255](../../drizzle/schema.ts#L3255) |
| `pmv2_checklist_items` | — | [schema.ts:3269](../../drizzle/schema.ts#L3269) |
| `pmv2_programs` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:3290](../../drizzle/schema.ts#L3290) |
| `pmv2_program_targets` | — | [schema.ts:3308](../../drizzle/schema.ts#L3308) |
| `pmv2_tasks` | — | [schema.ts:3325](../../drizzle/schema.ts#L3325) |
| `pmv2_task_items` | — | [schema.ts:3344](../../drizzle/schema.ts#L3344) |
| `pmv2_visits` | `timestamp(0)` `startedAt`، `endedAt`، `createdAt`، `updatedAt` | [schema.ts:3369](../../drizzle/schema.ts#L3369) |
| `pmv2_visit_members` | `timestamp(0)` `createdAt` | [schema.ts:3383](../../drizzle/schema.ts#L3383) |
| `pmv2_item_actions` | `timestamp(0)` `createdAt` | [schema.ts:3397](../../drizzle/schema.ts#L3397) |
| `pmv2_material_requests` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:3417](../../drizzle/schema.ts#L3417) |
| `pmv2_material_request_items` | `timestamp(0)` `createdAt`، `updatedAt` | [schema.ts:3437](../../drizzle/schema.ts#L3437) |
| `purchase_item_supply_wait` | `datetime(3)` `createdAt`، `updatedAt` | [schema.ts:3620](../../drizzle/schema.ts#L3620) |
| `system_usage_events` | `datetime(3)` `occurredAt` | [schema.ts:3637](../../drizzle/schema.ts#L3637) |
| `pscm_draft_pricing` | `timestamp(0)` `updated_at` | [pscm-draft-pricing.ts:14](../../drizzle/pscm-draft-pricing.ts#L14) |
