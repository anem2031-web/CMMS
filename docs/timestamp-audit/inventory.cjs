// Phase 1. Run from the repository root. No runtime imports, application boot or DB access.
// node docs/timestamp-audit/inventory.cjs           -> Markdown on stdout
// node docs/timestamp-audit/inventory.cjs --check   -> verify snapshot
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const read = (f) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const cfg = ts.getParsedCommandLineOfConfigFile(
  "tsconfig.json",
  { incremental: false, noEmit: true },
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      throw Error(String(d.messageText));
    },
  },
);
assert.equal(cfg.errors.length, 0);
const p = ts.createProgram(["server/routers/index.ts"], cfg.options);
const c = p.getTypeChecker(),
  src = p.getSourceFile("server/routers/index.ts");
const app = c.getExportsOfModule(c.getSymbolAtLocation(src)).find((m) => m.name === "appRouter");
function prop(type, key) {
  const symbol = type?.getProperty(key);
  return symbol && c.getTypeOfSymbolAtLocation(symbol, src);
}
const record = prop(prop(c.getTypeOfSymbolAtLocation(app, src), "_def"), "record");
const rows = [],
  empty = [],
  out = [];
function loc(node) {
  const f = node.getSourceFile();
  const file = path.relative(process.cwd(), f.fileName).replace(/\\/g, "/");
  const line = f.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  assert(!file.startsWith(".."));
  return { file, line };
}
const ref = ({ file, line }, caption) =>
  "[" + (caption || file.split("/").pop() + ":" + line) + "](../../" + file + "#L" + line + ")";
const link = (file, line, label) => ref({ file, line }, label);
const trpc = read("server/_core/trpc.ts"),
  service = read("server/services/system-usage/service.ts");
assert(trpc.includes('opts.type === "mutation"') && trpc.includes(".use(systemUsageOperation)"));
const omitted1 = new RegExp(trpc.match(/!\/(\^\(.*)\/\.test\(opts\.path\)/)[1]);
const omitted2 = new RegExp(service.match(/const OMIT_RPC = \/(.*)\/;/)[1]);
function observed(name, kind, init) {
  if (kind === "query") return "قراءة";
  if (init.startsWith("approvedPricingDocumentProcedure")) return "مسار خاص";
  if (name === "systemUsage.record") return "استقبال";
  if (name === "auth.login") return "دخول مستقل";
  return omitted1.test(name) || omitted2.test(name) ? "مستثنى" : "مشروط";
}
// Proposed requirements, independent of observability through the middleware.
function target(n, kind) {
  if (
    /^(systemUsage\.record|system\.health|auth\.me|notifications\.(summary|unreadCount)|push\.getVapidPublicKey)$/.test(
      n,
    )
  )
    return "تقني";
  if (
    /^(auth\.|users\.(updateRole|updateSignature|resetPassword|toggleActive|delete|create|update$)|push\.|catalogIntegrationTokens\.|backups\.|systemUsage\.|audit\.list|catalog\.audit\.|construction\.members\.)/.test(
      n,
    )
  )
    return "حساس";
  if (
    /([Pp]rint|[Pp]df|\.export\w+|openingBalanceExport$|Template$|\.document$|^deliveryDocuments\.generate$|^upload\.)/.test(
      n,
    )
  )
    return "وثيقة";
  if (kind === "query") return "استعراض";
  if (
    /^(ai\..+|image\..+|llm\..+|preventive\.(analyzeFaultImage|predictAtRiskAssets)|pmv2\.checklists\.items\.translateTitle|warehouseReceiptsV2\.(analyzeInvoice|generateItemBarcodes?)|catalog\.itemCandidates\.suggestExisting|catalog\.itemSuppliers\.matchInvoiceItems)$/.test(
      n,
    )
  )
    return "خدمة";
  if (
    /\.(scanTag|scanBarcode|resolveLotSearch|resolveDeliveryLot|resolveLot|resolveRecipientReturnSource|resolveReturnLot|openingBalanceImportPreview|previewMove|importPreview)$/.test(
      n,
    )
  )
    return "استعراض";
  if (
    /^(audit\.recordPwaUpdateDecision|notifications\.|translation\.(setLanguage|retryFailed|queueTranslation)|system\.notifyOwner)/.test(
      n,
    )
  )
    return "نشاط";
  return "معاملة";
}
// Positive evidence local to the declaration only. Delegation is not proof of a gap.
function direct(node) {
  const hits = new Map();
  function visit(x) {
    if (ts.isCallExpression(x)) {
      const fn = x.expression.getText().split(".").pop();
      const table = x.arguments[0]?.getText();
      const found =
        fn === "createAuditLog" || (fn === "insert" && table === "auditLogs")
          ? "تدقيق"
          : fn === "addTicketStatusHistory" || (fn === "insert" && table === "ticketStatusHistory")
            ? "حالة"
            : fn === "insert" && table === "catalogAuditLogs"
              ? "كتالوج"
              : fn === "insert" && table === "purchaseOrderItemHistory"
                ? "شراء"
                : fn === "recordSystemUsageLogin"
                  ? "دخول"
                  : null;
      if (found && !hits.has(found)) hits.set(found, ref(loc(x), found + " " + loc(x).line));
    }
    ts.forEachChild(x, visit);
  }
  visit(node);
  return [...hits.values()].join("، ") || "—";
}
function scan(t, pre = "") {
  assert(pre.length < 150);
  if (!t.getProperties().length) empty.push(pre);
  for (const symbol of t.getProperties()) {
    const v = prop(t, symbol.name),
      def = prop(v, "_def"),
      k = prop(def, "type");
    const n = pre + symbol.name;
    if (!k) {
      scan(prop(def, "record") || v, n + ".");
      continue;
    }
    const d = symbol.declarations[0];
    assert(ts.isPropertyAssignment(d) && ["query", "mutation"].includes(k.value), n);
    const init = d.initializer.getText();
    rows.push({
      n,
      kind: k.value,
      source: loc(d),
      evidence: direct(d),
      watch: observed(n, k.value, init),
      goal: target(n, k.value),
    });
  }
}
scan(record);
assert.deepEqual(empty, ["assetMaintenance."]);
assert.equal(new Set(rows.map((r) => r.n)).size, rows.length);
const count = (data, key) =>
  data.reduce((acc, row) => {
    acc[row[key]] = (acc[row[key]] || 0) + 1;
    return acc;
  }, {});
const groups = Object.groupBy(rows, (r) => r.n.split(".")[0]);
const unique = new Set(rows.map((r) => r.source.file + ":" + r.source.line));
const watches = count(rows, "watch");
assert.equal(rows.length - unique.size, 4);
for (const r of groups.purchaseCategories) {
  assert.deepEqual(
    r.source,
    rows.find((a) => a.n === r.n.replace("purchaseCategories", "centerCategories")).source,
  );
}
const marker = (s) => String.fromCharCode(96) + s + String.fromCharCode(96);

// Selected positive evidence in underlying services. Line + expected fragment keep links reviewable.
const evidence = {
  operationalIssues: [
    "services/operational-issues/",
    {
      create: ["service.ts", 140, "operational_issue_created"],
      approve: ["service.ts", 151, "operational_issue_approved"],
      issue: ["service.ts", 311, "operational_issue_delivered"],
      returnMaterial: ["service.ts", 327, "operational_issue_returned"],
      createPrepared: ["prepared.ts", 272, "operational_issue_created"],
      issuePrepared: ["prepared.ts", 432, "operational_issue_batch_delivered"],
      addToPurchaseDraft: ["stock-procurement.ts", 149, "INSERT INTO audit_logs"],
    },
  ],
  delegatePricingBundles: [
    "services/delegate-pricing-bundles/",
    {
      send: ["service.ts", 348, "pricing_bundle_sent"],
      add: ["service.ts", 216, "pricing_bundle_item_added"],
      remove: ["service.ts", 234, "pricing_bundle_item_returned"],
      archive: ["service.ts", 484, "pricing_bundle_archived"],
      approveManagement: ["unified-approval.ts", 842, "approve_dpb_"],
      approveAccounting: ["unified-approval.ts", 842, "approve_dpb_"],
    },
  ],
  "pmv2.technician": [
    "pmv2/technician/",
    { startItem: ["execution-service.ts", 241, "insert(pmv2ItemActions)"] },
  ],
  inventoryCount: [
    "services/inventory/",
    {
      submitSettlementDraft: ["settlement-review.ts", 644, '"submitted"'],
      returnSettlementDraft: ["settlement-review.ts", 670, '"returned"'],
      approveSettlementDraft: ["settlement-review.ts", 841, '"applied"'],
    },
  ],
};
let extra = 0;
for (const [group, [base, refs]] of Object.entries(evidence)) {
  for (const [name, [filename, line, pattern]] of Object.entries(refs)) {
    const file = "server/" + base + filename;
    const r = rows.find((a) => a.n === group + "." + name);
    assert(r && read(file).split("\n")[line - 1].includes(pattern), group + "." + name);
    r.evidence = (r.evidence === "—" ? "" : r.evidence + "، ") + link(file, line, "خدمة " + line);
    extra++;
  }
}
const core = "server/_core/index.ts",
  appFile = "client/src/App.tsx";
function matches(file, re) {
  return [...read(file).matchAll(re)].map((m) => ({
    file,
    line: m.input.slice(0, m.index).split("\n").length,
    parts: m.slice(1),
  }));
}
// Only count actual JSX elements. A commented-out route is not a page.
const http = [], pages = [];
const view = ts.createSourceFile(appFile, read(appFile), ts.ScriptTarget.Latest, true);
assert.equal(view.parseDiagnostics.length, 0);
function collectPages(node) {
  if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && node.tagName.getText() === "Route") {
    const attr = (name) => node.attributes.properties.find(a =>
      ts.isJsxAttribute(a) && a.name.getText() === name);
    const url = attr("path");
    if (url) {
      const component = attr("component")?.initializer?.expression;
      assert(url.initializer && ts.isStringLiteral(url.initializer) && component, "Review dynamic screen");
      pages.push({ ...loc(node), parts: [url.initializer.text, component.getText()] });
    }
  }
  ts.forEachChild(node, collectPages);
}
collectPages(view);
for (const file of [core, "server/_core/oauth.ts"]) {
  const entries = matches(file, /app\.(get|post|patch|put|delete|all)\("([^"]+)"/g);
  assert.equal(entries.length, matches(file, /app\.(get|post|patch|put|delete|all)\(/g).length);
  for (const e of entries) {
    const [method, url] = e.parts;
    const goal = url === "/api/health" ? "تقني" : /oauth|audit-log/.test(url) ? "حساس" : "وثيقة";
    http.push({ ...e, method: method.toUpperCase(), url, goal });
  }
}
// Integrations register constants, loops and method-restricted app.all declarations.
const ps = "server/services/pscm/",
  cat = "server/services/catalog/catalogIntegrationRoutes.ts";
for (const [file, method, re, goal] of [
  [cat, "GET", /app\.get\(path,/g, "استعراض"],
  [cat, "GET", /app\.get\(imagePath,/g, "وثيقة"],
  [ps + "reference-routes.ts", "GET/HEAD", /app\.all\(path,/g, "استعراض"],
  [ps + "draft-pricing-routes.ts", "POST", /app\.all\(/g, "معاملة"],
  [ps + "purchase-request-routes.ts", "POST", /app\.all\(\s*pscmPurchasePath/g, "معاملة"],
  [ps + "purchase-request-routes.ts", "POST", /registerRead\("([^"]+)"/g, "استعراض"],
]) {
  for (const e of matches(file, re)) {
    const source = file.endsWith("purchase-request-routes.ts")
      ? ps + "purchase-request-contract.ts"
      : file;
    const urls = matches(source, /"(\/api\/v1\/[^"]+)"/g).map((x) => x.parts[0]);
    const active = e.parts[0]
      ? [e.parts[0]]
      : urls.filter((u) => file !== cat || (goal === "وثيقة") === u.includes("/image/"));
    assert(active.length);
    for (const url of active) http.push({ ...e, url, method, goal });
  }
}
assert.equal(new Set(http.map((x) => x.method + x.url)).size, http.length);
const jobs = matches(core, /setInterval\((run\w+),\s*(\w+)\)/g);
const alertFile = "server/pmv2/monitoring/alert-scheduler.ts";
jobs.push({
  ...matches(alertFile, /setInterval\(run, 5 \* 60 \* 1000\)/g)[0],
  parts: ["pmv2AlertService.sweep", "FIVE_MINUTES"],
});
const timeFields = [];
for (const file of ["drizzle/schema.ts", "drizzle/pscm-draft-pricing.ts"]) {
  const sf = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  assert(!sf.parseDiagnostics.length);
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const v of st.declarationList.declarations) {
      const call = v.initializer;
      if (!call || !ts.isCallExpression(call) || call.expression.getText() !== "mysqlTable")
        continue;
      const [name, body] = call.arguments;
      assert(ts.isObjectLiteralExpression(body));
      const fields = [];
      for (const d of body.properties) {
        if (!ts.isPropertyAssignment(d)) continue;
        let value = d.initializer;
        while (ts.isCallExpression(value) && ts.isPropertyAccessExpression(value.expression))
          value = value.expression.expression;
        if (!ts.isCallExpression(value)) continue;
        const kind = value.expression.getText();
        if (!["timestamp", "datetime"].includes(kind)) continue;
        const col = kind + "(" + (value.getText().match(/\bfsp:\s*(\d+)/)?.[1] ?? 0) + ")";
        const key = value.arguments[0]?.text ?? d.name.getText();
        fields.push({ col, key });
      }
      timeFields.push({ name: name.text, fields, at: loc(v) });
    }
  }
}
assert.deepEqual(count(rows, "kind"), { mutation: 436, query: 358 });
assert.equal(unique.size, 790);
assert.deepEqual(watches, {
  قراءة: 358,
  مشروط: 419,
  مستثنى: 14,
  "دخول مستقل": 1,
  استقبال: 1,
  "مسار خاص": 1,
});
assert.equal(pages.length, 87);
assert.equal(http.length, 51);
assert.equal(jobs.length, 9);
assert.equal(timeFields.length, 159);
assert.equal(timeFields.flatMap((r) => r.fields).length, 349);
const fmt = (s) => marker(s);
function table(title, labels, body) {
  out.push(
    "## " + title,
    "",
    "| " + labels.join(" | ") + " |",
    "|" + labels.map(() => "---").join("|") + "|",
  );
  for (const row of body) {
    assert.equal(row.length, labels.length);
    out.push("| " + row.join(" | ") + " |");
  }
  out.push("");
}
out.push(
  "# فهرس إجراءات CMMS وحقول الوقت",
  "",
  "اقرأ [مفتاح التصنيف وحدود الحصر](01-current-state.md) قبل استخدام الفهرس. يصف عمود «المطلوب» مستوى مقترحًا للتوثيق. الشرطة في عمود «موضع تسجيل» تعني أن الفحص المحلي لم يجد أحد الاستدعاءات المحددة داخل التعريف نفسه، وقد تتولى الخدمة التسجيل.",
  "",
  "المصدر هو نوع " +
    marker("appRouter") +
    " في " +
    ref(loc(app.declarations[0])) +
    ". عدد الأسماء " +
    rows.length +
    "، ومواضع التعريف المختلفة " +
    unique.size +
    ". لا إجراءات في " +
    marker("assetMaintenance") +
    " حاليًا. المسارات التي تبدأ بـ " +
    marker("purchaseCategories") +
    " أسماء بديلة لـ " +
    marker("centerCategories") +
    ".",
  "",
);
table(
  "التوزيع حسب الوحدة",
  ["الوحدة", "قراءات", "تنفيذ", "تتبّع مشروط", "كل الأسماء"],
  Object.entries(groups).map(([g, a]) => [
    fmt(g),
    a.filter((r) => r.kind === "query").length,
    a.filter((r) => r.kind === "mutation").length,
    a.filter((r) => r.watch === "مشروط").length,
    a.length,
  ]),
);
table("مسجّل العمليات العام", ["تصنيف المرور", "عدد الأسماء"], Object.entries(watches));
table(
  "المستوى المقترح لمسارات tRPC",
  ["المطلوب", "عدد الأسماء"],
  Object.entries(count(rows, "goal")),
);
table(
  "نقاط HTTP المباشرة والتكاملات",
  ["الطريقة", "المسار", "المطلوب", "موضع التعريف"],
  http.map((r) => [r.method, fmt(r.url), r.goal, ref(r)]),
);
table(
  "المهام المتكررة",
  ["الدالة", "الفترة بالرمز", "المطلوب", "الموضع"],
  jobs.map((r) => [fmt(r.parts[0]), fmt(r.parts[1]), "آلي", ref(r)]),
);
table(
  "مسارات الشاشات",
  ["المسار", "المكوّن", "المطلوب عند الفتح المقصود", "الموضع"],
  pages.map((r) => [
    fmt(r.parts[0]),
    fmt(r.parts[1]),
    r.parts[0] === "/system-usage" ? "حساس" : "استعراض",
    ref(r),
  ]),
);
for (const [g, a] of Object.entries(groups)) {
  table(
    "إجراءات " + g,
    ["الاسم", "النوع", "المسجّل العام", "المطلوب", "الموضع", "موضع تسجيل"],
    a.map((r) => [fmt(r.n), r.kind, r.watch, r.goal, ref(r.source), r.evidence]),
  );
}
const all = timeFields.flatMap((t) => t.fields);
table(
  "أنواع حقول الوقت في تعريفات Drizzle",
  ["النوع والدقة", "عدد الحقول"],
  Object.entries(count(all, "col")),
);
table(
  "جرد حقول الوقت",
  ["الجدول", "الحقول حسب الدقة في التعريف", "الموضع"],
  timeFields.map((r) => [
    fmt(r.name),
    Object.entries(Object.groupBy(r.fields, (x) => x.col))
      .map(([col, fields]) => fmt(col) + " " + fields.map((f) => fmt(f.key)).join("، "))
      .join(" • ") || "—",
    ref(r.at),
  ]),
);
const report = out.join("\n");
assert.equal(rows.filter((r) => r.evidence !== "—").length, 164);
for (const [n, watch, goal] of [
  ["auth.login", "دخول مستقل", "حساس"],
  ["auth.logout", "مستثنى", "حساس"],
  ["systemUsage.record", "استقبال", "تقني"],
  ["notifications.markRead", "مستثنى", "نشاط"],
  ["approvedPricingDocuments.pdf", "مسار خاص", "وثيقة"],
  ["operationalIssues.detail", "قراءة", "استعراض"],
  ["operationalIssues.issuePrepared", "مشروط", "معاملة"],
  ["warehouseReceipts.scanBarcode", "مشروط", "استعراض"],
  ["catalog.importExport.importCommit", "مشروط", "معاملة"],
  ["inventoryCount.approveSettlementDraft", "مشروط", "معاملة"],
  ["delegatePricingBundles.archive", "مشروط", "معاملة"],
  ["warehouseReceiptsV2.receiveFromPurchaseV2", "مشروط", "معاملة"],
]) {
  const r = rows.find((a) => a.n === n);
  assert(r && r.watch === watch && r.goal === goal, n);
}
const stats = {
  rpc: rows.length,
  units: Object.keys(groups).length,
  definitions: unique.size,
  kind: count(rows, "kind"),
  watches,
  requirements: count(rows, "goal"),
  evidenceRows: rows.filter((r) => r.evidence !== "—").length,
  extra,
  http: http.length,
  pages: pages.length,
  jobs: jobs.length,
  tables: timeFields.length,
  withoutDateTime: timeFields.filter((r) => !r.fields.length).length,
  fields: count(all, "col"),
};
console.error(JSON.stringify(stats));
if (process.argv.includes("--check")) {
  assert(
    read(path.join(__dirname, "inventory.md")) === report,
    "Snapshot differs. Review the routes, references and proposed requirements.",
  );
} else process.stdout.write(report);
