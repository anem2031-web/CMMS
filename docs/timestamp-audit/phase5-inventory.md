# سجل مراجعة معاملات المرحلة الخامسة

تاريخ آخر فحص 16 ديسمبر 2026. يعرض الجدول نقطة البداية وحالة الربط بعد الدفعة الثالثة عشرة. «مرتبط» تعني إضافة الربط المحلي مع بقاء التشغيل مغلقًا. كل سطر يمثل اسم استدعاء واحدًا. رابط السطر يقود إلى تعريفه في الكود. [دليل القراءة والأولويات](phase5.md).

المعرّف المقترح يخص الهدف الرئيسي عند نجاح الإجراء. لا يُستعمل معرّف المدخل لإثبات نجاح الطلب أو الإذن به. يجب أن تتحقق الخدمة من الهدف. تُستخدم أرقام موجبة صالحة، أو مراجع محددة للإجراءات الأربعة دون رقم صف في PMV2. يصف حدث الاستيراد الأعداد المعالجة، ويصف قرار اختلاف المرشحين الزوج معًا دون رقم صف لأحدهما. عند قبول طلب إزالة مورد أو تفضيله يُحفظ رقما الصنف والمورد معًا دون رقم علاقة مفترض. «بلا ناتج» تعني أن الاستدعاء قد ينجح دون إعادة كائن، ولا تثبت وحدها تغييرًا في السجلات. «تحقق من النتيجة» تشمل الأنواع غير المحسومة والنتائج التي قد تكون فارغة.

## دورة البلاغ وقرار الجهة (55)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`tickets.approve`](../../server/routers/tickets/tickets.approvals.ts#L36) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | موافقة على البلاغ عند المرحلة المسموح بها |
| [`tickets.approveWork`](../../server/routers/tickets/tickets.workflow.ts#L1238) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | اعتماد العمل في البلاغ، منفصل عن تأكيد المقدّم |
| [`tickets.approveWorkForItem`](../../server/routers/tickets/tickets.workflow.ts#L1317) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketItemId` | اعتماد بند واحد |
| [`tickets.assign`](../../server/routers/tickets/tickets.approvals.ts#L59) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | إسناد البلاغ وفق مساره، معرّف الفني ليس معرّف البلاغ |
| [`tickets.assignDepartmentTask`](../../server/routers/tickets/tickets.workflow.ts#L631) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskId` | إسناد مهمة الجهة لمجموعة، لا تنسبها لأول فني فقط |
| [`tickets.claimItTicket`](../../server/routers/tickets/it-team.router.ts#L122) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketId` | استلام مسؤولية البلاغ داخل الجهة |
| [`tickets.close`](../../server/routers/tickets/tickets.closure.ts#L183) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | إغلاق التذكرة وفق مسارها |
| [`tickets.closeBySupervisor`](../../server/routers/tickets/tickets.closure.ts#L273) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | إغلاق المشرف، احتفظ بهوية الفاعل الفعلية |
| [`tickets.closeParentTicket`](../../server/routers/tickets/tickets.closure.ts#L91) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | إغلاق الرئيسي بعد التذاكر، راجع subTicketCount |
| [`tickets.closeTicketItem`](../../server/routers/tickets/tickets.approvals.ts#L353) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketItemId` | إغلاق بند والتمييز بينه وبين عدد البنود المتبقية |
| [`tickets.completeRepair`](../../server/routers/tickets/tickets.approvals.ts#L185) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تسجيل إتمام إصلاح البلاغ، لا يستنتج منه الإغلاق |
| [`tickets.completeRepairForItem`](../../server/routers/tickets/tickets.approvals.ts#L295) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketItemId` | إتمام إصلاح البند، مستقل عن بقية البنود |
| [`tickets.completeWithParts`](../../server/routers/tickets/tickets.closure.ts#L341) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | إتمام العمل بقطع، راجع حركة القطع مستقلة |
| [`tickets.confirmCompletion`](../../server/routers/tickets/tickets.closure.ts#L397) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تأكيد مقدم البلاغ، حدث مستقل عن الإغلاق |
| [`tickets.create`](../../server/routers/tickets/tickets.router.ts#L378) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `id` | إنشاء البلاغ ورقمه من النتيجة، دون العنوان أو المرفقات |
| [`tickets.createDepartmentTask`](../../server/routers/tickets/tickets.workflow.ts#L559) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `taskId` | مهمة الجهة الجديدة، لا تستبدل معرّفها بمعرّف البلاغ |
| [`tickets.createTicket`](../../server/routers/tickets/tickets.router.ts#L742) | **مرتبط** | أولى | مرتفع | شكل متغير | رقم أو حقل `id` | يُقبل رقم موجب أو معرّف موجب من الكائن، دون الرجوع إلى المدخل |
| [`tickets.delete`](../../server/routers/tickets/tickets.router.ts#L702) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | حذف البلاغ، يثبت الهدف من الطلب المقبول بعد التحقق من الصلاحية |
| [`tickets.finalClose`](../../server/routers/tickets/tickets.closure.ts#L312) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | إغلاق نهائي وفق شروط المسار |
| [`tickets.handoverItTicket`](../../server/routers/tickets/it-team.router.ts#L145) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketId` | تسليم مسؤولية البلاغ، المستلم يختلف عن الفاعل |
| [`tickets.inspectTicket`](../../server/routers/tickets/tickets.workflow.ts#L923) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | نتيجة فحص مرتبطة بالبلاغ، لاحظ resultId والاعتماد التلقائي إن وُجد |
| [`tickets.markReadyForClosure`](../../server/routers/tickets/tickets.closure.ts#L235) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | جاهز للإغلاق، لا يُعد مغلقًا |
| [`tickets.markRepaired`](../../server/routers/tickets/tickets.workflow.ts#L1437) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تسجيل الإصلاح للبلاغ المؤهل في المسار القديم |
| [`tickets.markVerified`](../../server/routers/tickets/tickets.workflow.ts#L1450) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | التحقق للبلاغ المؤهل في المسار القديم |
| [`tickets.promoteDepartmentTask`](../../server/routers/tickets/tickets.workflow.ts#L672) | **مرتبط** | أولى | مرتفع | تحقق من النتيجة | ناتج `ticketId` | تذكرة فرعية جديدة أو موجودة سابقًا، لا تثبت إنشاء جديدًا من الرقم وحده |
| [`tickets.recordItExecutionOutcome`](../../server/routers/tickets/it-team.router.ts#L54) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketId` | تسجيل نتيجة التنفيذ، راجع الحالة والمسار المعادين |
| [`tickets.requestItMaterials`](../../server/routers/tickets/it-team.router.ts#L222) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `assignmentId` | إسناد مرتبط باحتياج المواد، افصل عن الصرف |
| [`tickets.requestPurchase`](../../server/routers/tickets/tickets.purchase.ts#L9) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | طلب الشراء من البلاغ، لا يكفي لإثبات استلام الصنف |
| [`tickets.returnItPurchaseNeed`](../../server/routers/tickets/it-team.router.ts#L317) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | المستهدف سجل احتياج تقنية المعلومات، لا رقم البلاغ |
| [`tickets.reviewInspection`](../../server/routers/tickets/tickets.workflow.ts#L1120) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قرار مراجعة الفحص من الإجراء المسموح، لا تفترض أنه قبول |
| [`tickets.routeGeneralTicketToIt`](../../server/routers/tickets/it-team.router.ts#L166) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketId` | توجيه البلاغ لتقنية المعلومات |
| [`tickets.startItExecution`](../../server/routers/tickets/it-team.router.ts#L37) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketId` | بدء تنفيذ تقنية المعلومات |
| [`tickets.startRepair`](../../server/routers/tickets/tickets.approvals.ts#L157) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | بدء الإصلاح على مستوى البلاغ |
| [`tickets.startRepairForItem`](../../server/routers/tickets/tickets.approvals.ts#L244) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketItemId` | بدء الإصلاح لبند بعينه |
| [`tickets.submitForTriage`](../../server/routers/tickets/tickets.workflow.ts#L448) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تقديم البلاغ للفرز، مستقل عن قرار الفرز |
| [`tickets.submitItPurchaseNeed`](../../server/routers/tickets/it-team.router.ts#L299) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketId` | تقديم احتياج شراء، لا تفترض صدور طلب شراء |
| [`tickets.transferItTicket`](../../server/routers/tickets/tickets.workflow.ts#L742) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تحويل البلاغ مع التحقق من المسؤول الفعلي |
| [`tickets.triage`](../../server/routers/tickets/tickets.workflow.ts#L465) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قرار فرز البلاغ، لا يفترض إسناد فريق |
| [`tickets.triageMulti`](../../server/routers/tickets/tickets.workflow.ts#L495) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | فرز متعدد الجهات، راجع عدد الجهات المنشأة departmentsCreated |
| [`tickets.triageTicket`](../../server/routers/tickets/tickets.workflow.ts#L898) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | مسار فرز بديل، احتفظ باسم الاستدعاء الأصلي |
| [`tickets.update`](../../server/routers/tickets/tickets.router.ts#L601) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تعديل البلاغ دون نسخ محتويات الحقول |
| [`inspectionResults.create`](../../server/routers/assets/inspection-results.router.ts#L12) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | التسجيل المباشر مرفوض، الفحص من البلاغ |
| [`tickets.approveGateEntry`](../../server/routers/tickets/tickets.external.ts#L29) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | المسار القديم مرفوض، التنفيذ عبر الصيانة الخارجية |
| [`tickets.approveGateExit`](../../server/routers/tickets/tickets.external.ts#L12) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | المسار القديم مرفوض، التنفيذ عبر الصيانة الخارجية |
| [`tickets.approvePurchase`](../../server/routers/tickets/tickets.workflow.ts#L1418) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.assignForInspection`](../../server/routers/tickets/tickets.approvals.ts#L146) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | تعيين قديم مرفوض، المرجع إجراء الفرز المعتمد |
| [`tickets.assignTechnician`](../../server/routers/tickets/tickets.workflow.ts#L1391) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.completePurchase`](../../server/routers/tickets/tickets.workflow.ts#L1429) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.executePurchase`](../../server/routers/tickets/tickets.workflow.ts#L1422) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.markExternalRepairDone`](../../server/routers/tickets/tickets.external.ts#L19) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | المسار القديم مرفوض، التنفيذ عبر الصيانة الخارجية |
| [`tickets.receiveInWarehouse`](../../server/routers/tickets/tickets.workflow.ts#L1433) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.startWork`](../../server/routers/tickets/tickets.workflow.ts#L1398) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.submitEstimate`](../../server/routers/tickets/tickets.workflow.ts#L1402) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.submitToAccounting`](../../server/routers/tickets/tickets.workflow.ts#L1410) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |
| [`tickets.submitToManagement`](../../server/routers/tickets/tickets.workflow.ts#L1414) | قيد المراجعة | رفض فقط | مرتفع | مرفوض | لا معرّف نجاح | مسار الشراء القديم يرفض التنفيذ صراحة |

## إسناد الفريق والتنفيذ واحتياج المواد (12)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`ticketTeamAssignments.assign`](../../server/routers/maintenance-teams/assignment.router.ts#L34) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `assignmentId` | تتبع الإسناد والتذكرة المعادة، فرّق بين إعادة الإسناد القائم وإنشاء جديد |
| [`ticketTeamExecution.beginMaterialNeed`](../../server/routers/maintenance-teams/execution.router.ts#L123) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | بدء إدخال الاحتياج، لا يثبت طلب مواد مكتملًا |
| [`ticketTeamExecution.endVisit`](../../server/routers/maintenance-teams/execution.router.ts#L120) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | إنهاء زيارة فقط، لا يُستنتج منه إغلاق التذكرة |
| [`ticketTeamExecution.outcome`](../../server/routers/maintenance-teams/execution.router.ts#L263) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | حفظ نتيجة الفريق أو العائق، قد تختلف النتيجة عن مرحلة التذكرة |
| [`ticketTeamExecution.provide`](../../server/routers/maintenance-teams/execution.router.ts#L364) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `needId` | توفير الاحتياج ومصدر التوريد، السند الفعلي مرجع منفصل |
| [`ticketTeamExecution.registerMaterialNeed`](../../server/routers/maintenance-teams/execution.router.ts#L128) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | تسجيل احتياج، افصل تأكيد الاستلام وآثار المخزون |
| [`ticketTeamExecution.request`](../../server/routers/maintenance-teams/execution.router.ts#L309) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | مجموعة احتياجات تعود بمرحلة واحدة للإسناد، لا تفترض صرفها |
| [`ticketTeamExecution.resolve`](../../server/routers/maintenance-teams/execution.router.ts#L339) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `needId` | تحديد هوية الاحتياج أو تسويته، التحقق من تبعيته للإسناد |
| [`ticketTeamExecution.resumeItem`](../../server/routers/maintenance-teams/execution.router.ts#L117) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | استئناف على الإسناد نفسه دون افتراض بدء بلاغ جديد |
| [`ticketTeamExecution.review`](../../server/routers/maintenance-teams/execution.router.ts#L430) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | قرار المسؤول والمرحلة الناتجة، لا تفترض الإغلاق |
| [`ticketTeamExecution.startItem`](../../server/routers/maintenance-teams/execution.router.ts#L114) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `assignmentId` | بدء التنفيذ أو الانضمام، سجل المرحلة ورقم النسخة دون مفتاح الزيارة |
| [`ticketTeamExecution.prepareSupply`](../../server/routers/maintenance-teams/execution.router.ts#L148) | **مرتبط** | ثانية | مرتفع | تهيئة | ناتج `needId` | تجهيز نموذج شراء أو تحويل فقط بعد مطابقة رقمَي الاحتياج والإسناد. |

## الصيانة الخارجية (8)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`externalMaintenance.approveGateEntry`](../../server/routers/external-maintenance/external-maintenance.router.ts#L307) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `jobId` | دخول الأصل عبر البوابة، يسبق استلام المستودع |
| [`externalMaintenance.approveGateExit`](../../server/routers/external-maintenance/external-maintenance.router.ts#L264) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `jobId` | خروج الأصل مع معرّف طلب الشراء الناتج ورقمه المرجعي |
| [`externalMaintenance.decideDelegateReceipt`](../../server/routers/external-maintenance/external-maintenance.router.ts#L147) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `jobId` | قبول الإصدار الحالي أو إعادته لتجهيز المستودع |
| [`externalMaintenance.decideRouteReview`](../../server/routers/external-maintenance/external-maintenance.router.ts#L108) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `returnId` | معرّف سجل الإعادة وقرار المسار المقبول A أو B أو C |
| [`externalMaintenance.handoverByWarehouse`](../../server/routers/external-maintenance/external-maintenance.router.ts#L385) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `jobId` | طلب تأكيد منفصل، وعند التسليم تُسجّل هوية المستلم ورقم السند |
| [`externalMaintenance.prepareByWarehouse`](../../server/routers/external-maintenance/external-maintenance.router.ts#L189) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `jobId` | نسخة التجهيز والمندوب وسند الخروج، وقد تكون إعادة تجهيز |
| [`externalMaintenance.receiveByWarehouse`](../../server/routers/external-maintenance/external-maintenance.router.ts#L351) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `jobId` | استلام المستودع مع سند العودة المطابق للمهمة |
| [`externalMaintenance.returnForRouteReview`](../../server/routers/external-maintenance/external-maintenance.router.ts#L104) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `ticketItemId` | بند الإعادة إلزامي في الموجّه ويُحدّث مباشرة، وقد لا تتغير حالة البلاغ الرئيسي |

## الصيانة المجدولة (35)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`pmv2.monitoring.updateSlaRule`](../../server/routers/pmv2/monitoring.ts#L27) | **مرتبط** | أولى | مرتفع | مركّب | مرجع الدور | قاعدة بمفتاح دور ونتيجة قائمة، لا يوجد رقم هدف مباشر |
| [`pmv2.organization.teams.members.add`](../../server/routers/pmv2/organization.ts#L154) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `id` | قد تكون إعادة تفعيل عضوية سابقة |
| [`pmv2.organization.teams.members.deactivate`](../../server/routers/pmv2/organization.ts#L172) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | تعطيل العضوية، لا تعطيل حساب الموظف |
| [`pmv2.reports.clearReview`](../../server/routers/pmv2/reports.ts#L40) | **مرتبط** | أولى | مرتفع | مركّب | تاريخ التقرير والفريق | مفتاح مركب من التاريخ والفريق، نجاح الطلب لا يثبت وجود مراجعة سابقة |
| [`pmv2.reports.markReviewed`](../../server/routers/pmv2/reports.ts#L27) | **مرتبط** | أولى | مرتفع | تحقق من النتيجة | ناتج `id` | إثبات مراجعة تقرير الفريق، دون الملاحظات أو الاسم |
| [`pmv2.scheduler.runForDate`](../../server/routers/pmv2/scheduler.ts#L14) | **مرتبط** | أولى | مرتفع | مركّب | تاريخ التشغيل والبرنامج أو الجميع | عدادات الإنشاء والموجود لكل تاريخ عند اكتمال التشغيل اليدوي |
| [`pmv2.simplified.activate`](../../server/routers/pmv2/simplified.ts#L293) | **مرتبط** | أولى | مرتفع | بلا ناتج | مدخل `planId` | تفعيل الخطة لا يثبت إنشاء كل الزيارات |
| [`pmv2.simplified.deletePlan`](../../server/routers/pmv2/simplified.ts#L279) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `planId` | فرّق بين الحذف والتقاعد وعدد المهام المستقبلية الملغاة |
| [`pmv2.simplified.disableItem`](../../server/routers/pmv2/simplified.ts#L268) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `id` | تعطيل البند من سريانه، لا يُفترض حذف السجل القديم |
| [`pmv2.simplified.pause`](../../server/routers/pmv2/simplified.ts#L294) | **مرتبط** | أولى | مرتفع | بلا ناتج | مدخل `planId` | إيقاف مؤقت للخطة، تبقى الزيارات السابقة |
| [`pmv2.simplified.resume`](../../server/routers/pmv2/simplified.ts#L295) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `planId` | استئناف مع مراجعة مرات الاستحقاق المعادة |
| [`pmv2.technician.endVisit`](../../server/routers/pmv2/technician.ts#L272) | **مرتبط** | أولى | مرتفع | تحقق من النتيجة | ناتج `visitId` | إنهاء الزيارة لا يعادل إكمال كل البنود |
| [`pmv2.technician.receiveReadyMaterial`](../../server/routers/pmv2/technician.ts#L204) | **مرتبط** | أولى | مرتفع | تحقق من النتيجة | مدخل `routeDecisionActionId` | افصل الصرف الجزئي وطلب إعادة الربط عن اكتمال الصرف |
| [`pmv2.technician.resumeItem`](../../server/routers/pmv2/technician.ts#L239) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskItemId` | ميّز استئناف البند عن إنشاء زيارة جديدة |
| [`pmv2.technician.startItem`](../../server/routers/pmv2/technician.ts#L255) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskItemId` | بدء بند أو انضمام لزيارة، لا تحتسب الزيارة مرتين |
| [`pmv2.technician.submitAndReceiveMaterialNeed`](../../server/routers/pmv2/technician.ts#L185) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskItemId` | طلب مواد أو استلام من الفريق، وقد يكون جزئيًا أو يحتاج إعادة ربط |
| [`pmv2.technician.submitBasicResult`](../../server/routers/pmv2/technician.ts#L285) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskItemId` | نتيجة البند تختلف عن اكتمال المهمة أو تسوية المرتجعات |
| [`pmv2.technician.submitDependencyResult`](../../server/routers/pmv2/technician.ts#L308) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskItemId` | انتظار بلاغ أو مواد، دون افتراض إنشاء بلاغ أو صرف |
| [`pmv2.technician.submitMaterialNeed`](../../server/routers/pmv2/technician.ts#L157) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `taskItemId` | تحقق من مسار التوفير وإنشاء الطلب فعليًا |
| [`pmv2.monitoring.runAlertSweep`](../../server/routers/pmv2/monitoring.ts#L36) | **مرتبط** | ثانية | مرتفع | مركّب | لحظة إنشاء النتيجة `generatedAt` | عدد المهام المفحوصة وعدد الإشعارات المسجلة مستقلان، دون إثبات قراءة المستلم |
| [`pmv2.simplified.addItem`](../../server/routers/pmv2/simplified.ts#L229) | **مرتبط** | ثانية | مرتفع | حقل محدد | ناتج `id` | رقم البند الجديد مع رقم الخطة، دون افتراض تاريخ سريان |
| [`pmv2.simplified.create`](../../server/routers/pmv2/simplified.ts#L226) | **مرتبط** | ثانية | مرتفع | حقل محدد | ناتج `id` | إنشاء مسودة الخطة، ولا يعني تفعيلها أو توليد مهام |
| [`pmv2.simplified.updateItem`](../../server/routers/pmv2/simplified.ts#L256) | **مرتبط** | ثانية | مرتفع | حقل محدد | ناتج `id` | يتطابق رقم البند مع الرد، وتُحفظ الخطة. لا يعيد الرد تاريخ السريان أو رقم الإصدار |
| [`pmv2.simplified.updatePlan`](../../server/routers/pmv2/simplified.ts#L244) | **مرتبط** | ثانية | مرتفع | حقل محدد | ناتج `id` | مطابقة رقم الخطة المطلوبة مع الرقم المعاد |
| [`pmv2.organization.teams.create`](../../server/routers/pmv2/organization.ts#L107) | **مرتبط** | ثانية | متوسط | حقل محدد | ناتج `id` | رقم الفريق الجديد داخل PMV2، مستقل عن رقم المستودع |
| [`pmv2.organization.teams.update`](../../server/routers/pmv2/organization.ts#L126) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | قبول طلب تعديل الفريق حسب الرد، دون استنتاج تغيير المستودع |
| [`pmv2.programs.create`](../../server/routers/pmv2/programs.ts#L58) | **مرتبط** | ثانية | متوسط | حقل محدد | ناتج `id` | رقم البرنامج الجديد، دون افتراض توليد مهام |
| [`pmv2.programs.targets.add`](../../server/routers/pmv2/programs.ts#L99) | **مرتبط** | ثانية | متوسط | حقل محدد | ناتج `id` | رقم سجل الهدف مع رقم البرنامج ونوع الهدف، دون خلطه برقم الموقع أو القسم أو الأصل |
| [`pmv2.programs.update`](../../server/routers/pmv2/programs.ts#L73) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | التفريق بين قبول التعديل ونجاح الطلب دون حقول تعديل |
| [`pmv2.checklists.create`](../../server/routers/pmv2/checklists.ts#L58) | **مرتبط** | ثالثة | متوسط | حقل محدد | ناتج `id` | رقم قائمة الفحص من رد الإنشاء |
| [`pmv2.checklists.items.create`](../../server/routers/pmv2/checklists.ts#L125) | **مرتبط** | ثالثة | متوسط | حقل محدد | ناتج `id` | رقم البند الجديد مع رقم القائمة المقبول عند الإنشاء |
| [`pmv2.organization.specialties.create`](../../server/routers/pmv2/organization.ts#L56) | **مرتبط** | ثالثة | متوسط | حقل محدد | ناتج `id` | رقم التخصص الجديد من النتيجة دون رقم المسؤول المقترح |
| [`pmv2.checklists.items.update`](../../server/routers/pmv2/checklists.ts#L152) | **مرتبط** | ثالثة | محدود | حقل محدد | مدخل `id` | رقم البند بعد إقرار الخدمة. لا يُنسب إلى قائمة من المدخل |
| [`pmv2.checklists.update`](../../server/routers/pmv2/checklists.ts#L76) | **مرتبط** | ثالثة | محدود | حقل محدد | مدخل `id` | رقم القائمة مع تمييز الطلب الخالي من حقول التعديل |
| [`pmv2.organization.specialties.update`](../../server/routers/pmv2/organization.ts#L77) | **مرتبط** | ثالثة | محدود | حقل محدد | مدخل `id` | رقم التخصص عند قبول الطلب، دون نسخ بيانات المسؤول |

## المسارات السابقة للخطط والصيانة الوقائية (25)

استُبعدت هذه المجموعة من خطة الربط بطلب المستخدم. تشمل 19 إجراءً في `preventive` و6 في `pmPlans`. بقيت الصفوف ضمن حصر البداية للمطابقة مع الفهرس. يستمر ربط الصيانة المجدولة PMV2 كما هو.

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`pmPlans.deleteMainPlan`](../../server/routers/system/pmPlans.router.ts#L74) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف رئيسية مع التحقق من التبعيات |
| [`pmPlans.deleteSubPlan`](../../server/routers/system/pmPlans.router.ts#L175) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف فرعية |
| [`preventive.completeExecution`](../../server/routers/system/preventive.router.ts#L780) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `workOrderId` | إتمام التنفيذ مع عدد المشاكل والنتائج |
| [`preventive.createIssueTicket`](../../server/routers/system/preventive.router.ts#L857) | قيد المراجعة | أولى | مرتفع | تحقق من النتيجة | ناتج `ticketId` | بلاغ عطل صادر عن أمر عمل |
| [`preventive.deleteBranch`](../../server/routers/system/preventive.router.ts#L143) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف فرع ضمن تسلسل |
| [`preventive.deleteChecklistItem`](../../server/routers/system/preventive.router.ts#L644) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف بند ضمن قائمة |
| [`preventive.deletePlan`](../../server/routers/system/preventive.router.ts#L346) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | طلب حذف خطة |
| [`preventive.deleteWorkOrder`](../../server/routers/system/preventive.router.ts#L370) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف أمر عمل |
| [`pmPlans.createWorkOrderFromSubPlan`](../../server/routers/system/pmPlans.router.ts#L180) | قيد المراجعة | ثانية | مرتفع | تحقق من النتيجة | ناتج `id` | إصدار أمر عمل من الفرع |
| [`preventive.applyDefaultSections`](../../server/routers/system/preventive.router.ts#L159) | قيد المراجعة | ثانية | مرتفع | حقل محدد | مدخل `rootId` | إجراء جماعي، ميّز المنشأ عن المتجاوز |
| [`preventive.createHybridWorkOrder`](../../server/routers/system/preventive.router.ts#L395) | قيد المراجعة | ثانية | مرتفع | حقل محدد | ناتج `id` | أمر مشترك لعدة خطط |
| [`preventive.generateWorkOrder`](../../server/routers/system/preventive.router.ts#L410) | قيد المراجعة | ثانية | مرتفع | تحقق من النتيجة | ناتج `id` | أمر عمل مولّد، لا تخلط بينه وبين الخطة |
| [`preventive.reorderChecklistItems`](../../server/routers/system/preventive.router.ts#L661) | قيد المراجعة | ثانية | مرتفع | مركّب | قرار خاص | ترتيب مجموعة بنود بلا هدف رقمي منفرد |
| [`pmPlans.createMainPlan`](../../server/routers/system/pmPlans.router.ts#L62) | قيد المراجعة | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | إنشاء خطة رئيسية |
| [`pmPlans.createSubPlan`](../../server/routers/system/pmPlans.router.ts#L94) | قيد المراجعة | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | إنشاء خطة فرعية |
| [`pmPlans.updateSubPlan`](../../server/routers/system/pmPlans.router.ts#L137) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل بيانات وتكليف الفرع |
| [`preventive.addChecklistItem`](../../server/routers/system/preventive.router.ts#L602) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إضافة بند إلى خطة |
| [`preventive.createBranch`](../../server/routers/system/preventive.router.ts#L29) | قيد المراجعة | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | فرع صيانة، تحقق من نوع الرقم المعاد |
| [`preventive.createPlan`](../../server/routers/system/preventive.router.ts#L259) | قيد المراجعة | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | خطة صيانة قديمة |
| [`preventive.startExecution`](../../server/routers/system/preventive.router.ts#L674) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `workOrderId` | بدء تنفيذ أمر العمل، راجع الجلسة المرتبطة |
| [`preventive.submitItemResult`](../../server/routers/system/preventive.router.ts#L704) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `workOrderId` | نتيجة بند داخل الأمر، افصلها عن اكتمال الأمر |
| [`preventive.updateBranch`](../../server/routers/system/preventive.router.ts#L115) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل فرع صيانة |
| [`preventive.updateChecklistItem`](../../server/routers/system/preventive.router.ts#L630) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تغيير بند قائمة |
| [`preventive.updatePlan`](../../server/routers/system/preventive.router.ts#L325) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تغيير الخطة |
| [`preventive.updateWorkOrder`](../../server/routers/system/preventive.router.ts#L448) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل أمر العمل |

## الكتالوج والتصنيفات (29)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`catalog.importExport.importCommit`](../../server/routers/catalog/catalogImportExport.router.ts#L68) | **مرتبط** | أولى | مرتفع | مركّب | عددا التصنيفات والأصناف | مطابقة الأعداد المعالجة مع المقدمة واستبعاد المعاينة |
| [`catalog.itemCandidates.approveNew`](../../server/routers/catalog/catalog.router.ts#L1639) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `catalogItemId` | رقم الصنف الجديد ورقم المرشح |
| [`catalog.itemCandidates.markNotSameItem`](../../server/routers/catalog/catalog.router.ts#L1509) | **مرتبط** | أولى | مرتفع | مركّب | رقما المرشحين تصاعديًا | حدث واحد دون مرشح أساسي |
| [`catalog.itemCandidates.markSameItem`](../../server/routers/catalog/catalog.router.ts#L1439) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `primaryCandidateId` | تطابق المرشح الأساسي والثانوي مع الطلب |
| [`catalog.items.delete`](../../server/routers/catalog/catalog.router.ts#L1168) | **مرتبط** | أولى | مرتفع | رقم مدخل | قيمة المدخل | تعطيل الصنف بعد نجاح الإجراء |
| [`catalog.nodes.delete`](../../server/routers/catalog/catalog.router.ts#L689) | **مرتبط** | أولى | مرتفع | رقم مدخل | قيمة المدخل | تعطيل التصنيف بعد اجتياز فحص التفرعات والأصناف |
| [`catalog.nodes.moveSubtree`](../../server/routers/catalog/catalog.router.ts#L662) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `nodeId` | مطابقة الفرع والأبوين ودفعة المستخدم دون موانع |
| [`catalog.suppliers.candidates.approveNew`](../../server/routers/catalog/catalog.router.ts#L2251) | **مرتبط** | أولى | مرتفع | حقل محدد | ناتج `supplierId` | رقم المورد الناتج ورقم المرشح |
| [`catalog.suppliers.delete`](../../server/routers/catalog/catalog.router.ts#L2356) | **مرتبط** | أولى | مرتفع | رقم مدخل | قيمة المدخل | قبول إجراء التعطيل بإقرار صريح |
| [`catalog.units.delete`](../../server/routers/catalog/catalog.router.ts#L1892) | **مرتبط** | أولى | مرتفع | رقم مدخل | قيمة المدخل | تعطيل الوحدة دون استنتاج تغيير الكميات |
| [`centerCategories.create`](../../server/routers/purchase/purchase-categories.router.ts#L19) | **مرتبط** | أولى | مرتفع | اسم بديل | ناتج `id` | تسجيل اسم الإنشاء المستدعى مرة واحدة |
| [`centerCategories.delete`](../../server/routers/purchase/purchase-categories.router.ts#L89) | **مرتبط** | أولى | مرتفع | اسم بديل | مدخل `id` | إقرار الحذف مع بقاء حماية التصنيف النظامي والمستخدم |
| [`centerCategories.update`](../../server/routers/purchase/purchase-categories.router.ts#L45) | **مرتبط** | أولى | مرتفع | اسم بديل | مدخل `id` | مطابقة رقم التصنيف في الطلب والنتيجة |
| [`catalog.itemCandidates.linkExisting`](../../server/routers/catalog/catalog.router.ts#L1556) | **مرتبط** | ثانية | مرتفع | تحقق من النتيجة | ناتج `catalogItemId` | تطابق رقم الصنف المطلوب والناتج مع حفظ رقم المرشح |
| [`catalog.itemSuppliers.assign`](../../server/routers/catalog/catalog.router.ts#L2618) | **مرتبط** | ثانية | مرتفع | حقل محدد | ناتج `id` | رقم العلاقة من الرد ورقما الصنف والمورد، مع تمييز الإنشاء من التحديث |
| [`catalog.itemSuppliers.remove`](../../server/routers/catalog/catalog.router.ts#L2733) | **مرتبط** | ثانية | مرتفع | مركّب | مدخلا `itemId` و`supplierId` | قبول طلب إزالة العلاقة، وقد تكون غائبة أو معطلة مسبقًا |
| [`catalog.itemSuppliers.setPreferred`](../../server/routers/catalog/catalog.router.ts#L2775) | **مرتبط** | ثانية | مرتفع | مركّب | مدخلا `itemId` و`supplierId` | قبول طلب التفضيل حتى عند عدم تغيّر الصفوف |
| [`catalog.items.create`](../../server/routers/catalog/catalog.router.ts#L987) | **مرتبط** | ثانية | مرتفع | رقم ناتج | قيمة الناتج | معرّف الصنف من الناتج الرقمي دون بيانات الصورة |
| [`catalog.items.reactivate`](../../server/routers/catalog/catalog.router.ts#L1198) | **مرتبط** | ثانية | مرتفع | رقم مدخل | قيمة المدخل | نجاح إعادة التفعيل بالرقم المباشر دون قيمة معادة |
| [`catalog.items.update`](../../server/routers/catalog/catalog.router.ts#L1063) | **مرتبط** | ثانية | مرتفع | بلا ناتج | مدخل `id` | وجود حقل تعديل معروف دون نسخ محتواه |
| [`catalog.suppliers.candidates.linkExisting`](../../server/routers/catalog/catalog.router.ts#L2179) | **مرتبط** | ثانية | مرتفع | تحقق من النتيجة | ناتج `supplierId` | تطابق رقم المورد المطلوب والناتج مع حفظ رقم المرشح |
| [`catalog.nodes.create`](../../server/routers/catalog/catalog.router.ts#L511) | **مرتبط** | ثانية | متوسط | رقم ناتج | قيمة الناتج | رقم تصنيف جديد من الناتج الرقمي |
| [`catalog.nodes.reactivate`](../../server/routers/catalog/catalog.router.ts#L734) | **مرتبط** | ثانية | متوسط | رقم مدخل | قيمة المدخل | إعادة تفعيل التصنيف بعد اجتياز فحوص الخدمة |
| [`catalog.nodes.update`](../../server/routers/catalog/catalog.router.ts#L589) | **مرتبط** | ثانية | متوسط | بلا ناتج | مدخل `id` | وجود حقل تعديل معروف، يُستبعد الكود من التعديل العادي |
| [`catalog.suppliers.create`](../../server/routers/catalog/catalog.router.ts#L2027) | **مرتبط** | ثانية | متوسط | رقم ناتج | قيمة الناتج | رقم المورد من النتيجة دون بيانات الاتصال أو الضريبة |
| [`catalog.suppliers.update`](../../server/routers/catalog/catalog.router.ts#L2091) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | إقرار صريح مع رقم المورد ووجود حقل تعديل |
| [`catalog.units.create`](../../server/routers/catalog/catalog.router.ts#L1837) | **مرتبط** | ثانية | متوسط | رقم ناتج | قيمة الناتج | رقم الوحدة الجديدة من النتيجة |
| [`catalog.units.reactivate`](../../server/routers/catalog/catalog.router.ts#L1916) | **مرتبط** | ثانية | متوسط | رقم مدخل | قيمة المدخل | إعادة التفعيل بالمعرّف المباشر |
| [`catalog.units.update`](../../server/routers/catalog/catalog.router.ts#L1866) | **مرتبط** | ثانية | متوسط | بلا ناتج | مدخل `id` | وجود حقل اسم للوحدة دون افتراض تحويل الأرصدة |

## الإنشاءات (44)

استُبعدت هذه المجموعة من خطة الربط بطلب المستخدم. تُترك صفوفها ضمن حصر البداية للمطابقة مع الفهرس.

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`construction.activities.delete`](../../server/routers/construction/activities.router.ts#L108) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف النشاط في الإنشاءات |
| [`construction.automations.create`](../../server/routers/construction/other-routers.ts#L324) | قيد المراجعة | أولى | مرتفع | حقل محدد | ناتج `id` | إنشاء قاعدة الأتمتة في الإنشاءات |
| [`construction.automations.delete`](../../server/routers/construction/other-routers.ts#L354) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف قاعدة الأتمتة في الإنشاءات |
| [`construction.automations.toggle`](../../server/routers/construction/other-routers.ts#L345) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | تفعيل قاعدة أو إيقافها، التنفيذ الآلي مستقل |
| [`construction.changeOrders.approve`](../../server/routers/construction/other-routers.ts#L587) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | اعتماد أمر تغيير |
| [`construction.changeOrders.reject`](../../server/routers/construction/other-routers.ts#L597) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | الرفض قرار أعمال صحيح إن تم حفظه |
| [`construction.customFields.delete`](../../server/routers/construction/other-routers.ts#L284) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف الحقل المخصص في الإنشاءات |
| [`construction.dailyReports.approve`](../../server/routers/construction/other-routers.ts#L476) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | اعتماد التقرير اليومي |
| [`construction.goals.delete`](../../server/routers/construction/other-routers.ts#L406) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف الهدف في الإنشاءات |
| [`construction.phases.delete`](../../server/routers/construction/phases.router.ts#L130) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف المرحلة في الإنشاءات |
| [`construction.projects.delete`](../../server/routers/construction/projects.router.ts#L263) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف المشروع في الإنشاءات |
| [`construction.quantityTracking.delete`](../../server/routers/construction/other-routers.ts#L540) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف سجل الكمية في الإنشاءات |
| [`construction.safetyLogs.close`](../../server/routers/construction/other-routers.ts#L658) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | إغلاق سجل السلامة |
| [`construction.taskComments.delete`](../../server/routers/construction/other-routers.ts#L67) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف التعليق في الإنشاءات |
| [`construction.taskDependencies.delete`](../../server/routers/construction/other-routers.ts#L107) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف علاقة الاعتماد بين المهام في الإنشاءات |
| [`construction.tasks.bulkChangeStatus`](../../server/routers/construction/tasks.router.ts#L298) | قيد المراجعة | أولى | مرتفع | مركّب | قرار خاص | اعتماد عدة أهداف والتحقق من العدد دون اختيار أول عنصر |
| [`construction.tasks.delete`](../../server/routers/construction/tasks.router.ts#L317) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف المهمة في الإنشاءات |
| [`construction.timeLogs.delete`](../../server/routers/construction/other-routers.ts#L231) | قيد المراجعة | أولى | مرتفع | حقل محدد | مدخل `id` | حذف سجل الوقت في الإنشاءات |
| [`construction.changeOrders.create`](../../server/routers/construction/other-routers.ts#L561) | قيد المراجعة | ثانية | مرتفع | حقل محدد | ناتج `id` | إنشاء أمر التغيير في الإنشاءات |
| [`construction.customFields.setValue`](../../server/routers/construction/other-routers.ts#L292) | قيد المراجعة | ثانية | مرتفع | مركّب | قرار خاص | حقل ومهمة معًا، لا تقرأ القيمة الحرة |
| [`construction.taskDependencies.create`](../../server/routers/construction/other-routers.ts#L90) | قيد المراجعة | ثانية | مرتفع | حقل محدد | ناتج `id` | إنشاء علاقة الاعتماد بين المهام في الإنشاءات |
| [`construction.activities.create`](../../server/routers/construction/activities.router.ts#L50) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء النشاط في الإنشاءات |
| [`construction.activities.reorder`](../../server/routers/construction/activities.router.ts#L116) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `phaseId` | الترتيب لمجموعة أنشطة داخل مرحلة |
| [`construction.activities.update`](../../server/routers/construction/activities.router.ts#L81) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل النشاط في الإنشاءات |
| [`construction.dailyReports.create`](../../server/routers/construction/other-routers.ts#L453) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء التقرير اليومي في الإنشاءات |
| [`construction.phases.create`](../../server/routers/construction/phases.router.ts#L72) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء المرحلة في الإنشاءات |
| [`construction.phases.recalculateProgress`](../../server/routers/construction/phases.router.ts#L157) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | إعادة حساب تقدم المرحلة |
| [`construction.phases.reorder`](../../server/routers/construction/phases.router.ts#L139) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `projectId` | إعادة ترتيب المراحل داخل المشروع |
| [`construction.phases.update`](../../server/routers/construction/phases.router.ts#L103) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل المرحلة في الإنشاءات |
| [`construction.projects.create`](../../server/routers/construction/projects.router.ts#L169) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء المشروع في الإنشاءات |
| [`construction.projects.recalculateProgress`](../../server/routers/construction/projects.router.ts#L276) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | إعادة حساب تقدم المشروع |
| [`construction.projects.update`](../../server/routers/construction/projects.router.ts#L229) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل المشروع في الإنشاءات |
| [`construction.quantityTracking.create`](../../server/routers/construction/other-routers.ts#L505) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء سجل الكمية في الإنشاءات |
| [`construction.quantityTracking.update`](../../server/routers/construction/other-routers.ts#L525) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل سجل الكمية في الإنشاءات |
| [`construction.safetyLogs.create`](../../server/routers/construction/other-routers.ts#L634) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء سجل السلامة في الإنشاءات |
| [`construction.tasks.changeStatus`](../../server/routers/construction/tasks.router.ts#L253) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | راجع الحالة المعادة للمهمة |
| [`construction.tasks.create`](../../server/routers/construction/tasks.router.ts#L178) | قيد المراجعة | ثانية | متوسط | حقل محدد | ناتج `id` | إنشاء المهمة في الإنشاءات |
| [`construction.tasks.update`](../../server/routers/construction/tasks.router.ts#L218) | قيد المراجعة | ثانية | متوسط | حقل محدد | مدخل `id` | تعديل المهمة في الإنشاءات |
| [`construction.customFields.create`](../../server/routers/construction/other-routers.ts#L263) | قيد المراجعة | ثالثة | متوسط | حقل محدد | ناتج `id` | إنشاء الحقل المخصص في الإنشاءات |
| [`construction.goals.create`](../../server/routers/construction/other-routers.ts#L374) | قيد المراجعة | ثالثة | متوسط | حقل محدد | ناتج `id` | إنشاء الهدف في الإنشاءات |
| [`construction.taskComments.create`](../../server/routers/construction/other-routers.ts#L35) | قيد المراجعة | ثالثة | متوسط | حقل محدد | ناتج `id` | إنشاء التعليق في الإنشاءات |
| [`construction.timeLogs.create`](../../server/routers/construction/other-routers.ts#L205) | قيد المراجعة | ثالثة | متوسط | حقل محدد | ناتج `id` | إنشاء سجل الوقت في الإنشاءات |
| [`construction.goals.update`](../../server/routers/construction/other-routers.ts#L392) | قيد المراجعة | ثالثة | محدود | حقل محدد | مدخل `id` | تعديل الهدف في الإنشاءات |
| [`construction.taskComments.update`](../../server/routers/construction/other-routers.ts#L54) | قيد المراجعة | ثالثة | محدود | حقل محدد | مدخل `id` | تعديل التعليق في الإنشاءات |

## الأصول والوثائق والمرفقات (16)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`assetCategories.delete`](../../server/routers/assets/asset-categories.router.ts#L33) | **مرتبط** | أولى | مرتفع | تحقق من النتيجة | مدخل `id` | تطابق رقم التصنيف مع الرد عند قبول الحذف |
| [`assets.delete`](../../server/routers/assets/assets.router.ts#L211) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قبول طلب الحذف دون افتراض عدد الصفوف المتأثرة |
| [`attachments.delete`](../../server/routers/uploads/attachments.router.ts#L117) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قبول حذف سجل المرفق دون استنتاج حذف ملف التخزين |
| [`assetDocuments.linkRfidTag`](../../server/routers/assets/asset-documents.router.ts#L14) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `assetId` | إقرار ربط الوسم من الوثائق دون حفظ قيمته |
| [`assetDocuments.updateRfid`](../../server/routers/assets/asset-documents.router.ts#L8) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | إقرار تحديث الوسم من الوثائق دون حفظ قيمته |
| [`assets.addSparePart`](../../server/routers/assets/assets.router.ts#L256) | **مرتبط** | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | رقم علاقة قطعة الغيار مع رقمَي الأصل والصنف دون تسجيل صرف |
| [`assets.create`](../../server/routers/assets/assets.router.ts#L28) | **مرتبط** | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | رقم موجب من نتيجة الإنشاء دون بيانات الأصل |
| [`assets.linkRfidTag`](../../server/routers/assets/assets.router.ts#L231) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `assetId` | إقرار ربط الوسم من الأصول دون حفظ قيمته |
| [`assets.removeSparePart`](../../server/routers/assets/assets.router.ts#L272) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | قبول إزالة العلاقة برقمها دون استنتاج صرف |
| [`assets.update`](../../server/routers/assets/assets.router.ts#L108) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | وجود حقل تعديل وتطابق رقم الأصل مع سجل النتيجة |
| [`assets.updateRfid`](../../server/routers/assets/assets.router.ts#L224) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `id` | إقرار تحديث الوسم من الأصول دون حفظ قيمته |
| [`attachments.add`](../../server/routers/uploads/attachments.router.ts#L71) | **مرتبط** | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | رقم المرفق من النتيجة دون روابط أو مفاتيح |
| [`assetCategories.create`](../../server/routers/assets/asset-categories.router.ts#L14) | **مرتبط** | ثالثة | متوسط | تحقق من النتيجة | ناتج `id` | رقم التصنيف من نتيجة الإنشاء |
| [`assetCategories.update`](../../server/routers/assets/asset-categories.router.ts#L25) | **مرتبط** | ثالثة | متوسط | تحقق من النتيجة | مدخل `id` | تطابق رقم التصنيف مع الرد عند قبول التعديل |
| [`assetDocuments.renamePhoto`](../../server/routers/assets/asset-documents.router.ts#L25) | **مرتبط** | ثالثة | متوسط | حقل محدد | مدخل `assetId` | قبول تغيير اسم الصورة برقم الأصل بعد فحص شكل الرابط دون نسخه |
| [`assets.calculateMetrics`](../../server/routers/assets/assets.router.ts#L284) | **مرتبط** | ثالثة | متوسط | تحقق من النتيجة | مدخل `assetId` | سجل مؤشرات مرتبط بالأصل المطلوب دون نسخ قيمه السابقة |

## الفرق والفنيون والتخصصات والمواقع (14)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`maintenanceTeams.save`](../../server/routers/maintenance-teams/router.ts#L64) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `teamId` | يؤكد `changed` حفظ تغييرات الفريق. لا تُنسخ قائمة الأعضاء أو الحالة المتوقعة. عند عدم التغيير `NO_CHANGE`. |
| [`maintenanceTeams.setActive`](../../server/routers/maintenance-teams/router.ts#L86) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `teamId` | حالة `active` عند تأكيد التغيير. التكرار `NO_CHANGE`. |
| [`maintenanceTeams.setMembership`](../../server/routers/maintenance-teams/router.ts#L95) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `teamId` | رقم العضو وحالة عضويته عند تأكيد التغيير. التكرار `NO_CHANGE`. |
| [`sections.delete`](../../server/routers/sections/sections.router.ts#L56) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قبول طلب الحذف عند إقرار النجاح دون استنتاج عدد الصفوف. |
| [`sites.delete`](../../server/routers/sites/sites.router.ts#L79) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قبول طلب الحذف عند إقرار النجاح دون استنتاج عدد الصفوف. |
| [`technicians.delete`](../../server/routers/technicians/technicians.router.ts#L57) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | قبول طلب الحذف عند إقرار النجاح دون استنتاج عدد الصفوف. |
| [`maintenanceTeams.create`](../../server/routers/maintenance-teams/router.ts#L51) | **مرتبط** | ثانية | مرتفع | حقل محدد | ناتج `id` | رقم الفريق الجديد من الرد دون خلطه بإسناد التذكرة. |
| [`users.updateSpecialty`](../../server/routers/users/users.router.ts#L181) | **مرتبط** | ثانية | متوسط | حقل محدد | مدخل `userId` | قبول تعديل أحد حقول التخصص على حساب المستخدم. لا يُحفظ النص. |
| [`sections.create`](../../server/routers/sections/sections.router.ts#L15) | **مرتبط** | ثالثة | متوسط | حقل محدد | ناتج `id` | رقم القسم من الرد ورقم الموقع من المدخل. |
| [`sites.create`](../../server/routers/sites/sites.router.ts#L20) | **مرتبط** | ثالثة | متوسط | تحقق من النتيجة | ناتج `id` | رقم الموقع من الرد. غيابه لا يثبت الإنشاء. |
| [`technicians.create`](../../server/routers/technicians/technicians.router.ts#L11) | **مرتبط** | ثالثة | متوسط | تحقق من النتيجة | ناتج `id` | رقم سجل الفني من الرد. غيابه لا يثبت الإنشاء. |
| [`sections.update`](../../server/routers/sections/sections.router.ts#L32) | **مرتبط** | ثالثة | محدود | حقل محدد | مدخل `id` | قبول طلب التعديل مع حقل مسموح وإقرار نجاح دون افتراض تغيّر الصف. |
| [`sites.update`](../../server/routers/sites/sites.router.ts#L45) | **مرتبط** | ثالثة | محدود | حقل محدد | مدخل `id` | قبول طلب التعديل مع حقل مسموح وإقرار نجاح دون افتراض تغيّر الصف. |
| [`technicians.update`](../../server/routers/technicians/technicians.router.ts#L34) | **مرتبط** | ثالثة | محدود | حقل محدد | مدخل `id` | قبول طلب التعديل مع حقل مسموح وإقرار نجاح دون افتراض تغيّر الصف. |

## مركز التحسين والتطوير (9)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`improvementIdeas.decide`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L187) | **مرتبط** | أولى | مرتفع | بلا ناتج | مدخل `id` | قبول القرار مع نوعه فقط، دون سبب الإلغاء أو ملاحظات الإدارة. |
| [`improvementIdeas.delete`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L332) | **مرتبط** | أولى | مرتفع | بلا ناتج | مدخل `id` | قبول الحذف وفق صلاحيات المسار وقيوده دون تأكيد عدد الصفوف. |
| [`improvementIdeas.linkToPurchaseOrder`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L251) | **مرتبط** | ثانية | مرتفع | بلا ناتج | مدخل `id` | رقم الفكرة هو الهدف و`purchaseOrderId` للطلب القائم عند قبول الربط اليدوي. |
| [`improvementIdeas.linkToTicket`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L233) | **مرتبط** | ثانية | مرتفع | بلا ناتج | مدخل `id` | رقم الفكرة هو الهدف و`ticketId` للبلاغ القائم عند قبول الربط اليدوي. |
| [`improvementIdeas.complete`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L269) | **مرتبط** | ثانية | متوسط | بلا ناتج | مدخل `id` | قبول إتمام الفكرة حسب مسارها دون بيانات التكلفة والتقييم. |
| [`improvementIdeas.create`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L65) | **مرتبط** | ثانية | متوسط | تحقق من النتيجة | ناتج `id` | معرّف موجب ورقم `requestNumber` بصيغة `IMP` من الرد وحده. |
| [`improvementIdeas.saveCostStudy`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L153) | **مرتبط** | ثانية | متوسط | بلا ناتج | مدخل `id` | قبول حفظ دراسة التكلفة دون مبالغ أو نصوص. |
| [`improvementIdeas.classify`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L129) | **مرتبط** | ثالثة | متوسط | بلا ناتج | مدخل `id` | قبول تصنيف الفكرة دون نسخ قيم التصنيف. |
| [`improvementIdeas.savePlan`](../../server/routers/improvement-ideas/improvement-ideas.router.ts#L168) | **مرتبط** | ثالثة | متوسط | بلا ناتج | مدخل `id` | قبول حفظ الخطة دون اسم أو نص أو نسبة تقدم. |

## التسعير والصرف المرتبطان بالتكامل (2)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`pscmDraftPricing.price`](../../server/routers/pscm-draft-pricing.ts#L27) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `id` | يشترط `saved=true` مع معرّف المسودة. رقم MR المقيّد والنسخة وعلامة إعادة السعر من الخدمة، دون تكلفة أو مفتاح البند |
| [`pscmFulfillment.issue`](../../server/routers/purchase/pscm-fulfillment.router.ts#L28) | **مرتبط** | أولى | مرتفع | حقل محدد | مدخل `purchaseOrderItemId` | بند الشراء مع سند DLV صالح وعلامة إعادة السند من الخدمة عند توفرها. تُشتق بصمة من مفتاح العملية دون تخزينه |

## الترجمة (1)

| الاستدعاء ومصدره | الربط | الأولوية | خطر الاستنتاج الخاطئ | شكل المعالجة | الهدف المقترح | ملاحظة المراجعة |
| --- | --- | --- | --- | --- | --- | --- |
| [`translation.manualOverride`](../../server/routers/translation/translation.ts#L87) | **مرتبط** | ثانية | مرتفع | مركّب | مدخل `entityId` ومفتاح الترجمة | إقرار طلب تعديل نوع سجل وحقل ولغة محددة دون نسخ النص أو إثبات إصدار نسخة. |
