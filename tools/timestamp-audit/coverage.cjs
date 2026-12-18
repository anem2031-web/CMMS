// Static policy check. Do not import the application, open a database or read .env.
const fs = require("node:fs");
const path = require("node:path");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));

function position(node) {
  const file = node.getSourceFile();
  const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  return (
    path.relative(process.cwd(), file.fileName).replaceAll("\\", "/") +
    ":" +
    line
  );
}
function locationError(node, message) {
  throw new Error(position(node) + " " + message);
}

function walkRpc(checker, source, add) {
  const moduleSymbol = checker.getSymbolAtLocation(source);
  const app = checker
    .getExportsOfModule(moduleSymbol)
    .find(symbol => symbol.name === "appRouter");
  if (!app) throw Error("Cannot resolve appRouter");
  function prop(type, name) {
    const member = type?.getProperty(name);
    return member && checker.getTypeOfSymbolAtLocation(member, source);
  }
  function visit(type, prefix) {
    if (
      !type ||
      type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown) ||
      prefix.length > 140 ||
      checker.getIndexTypeOfType(type, ts.IndexKind.String)
    ) {
      throw Error("Cannot resolve typed router " + prefix);
    }
    for (const entry of type.getProperties()) {
      const child = prop(type, entry.name);
      const def = prop(child, "_def");
      const kind = prop(def, "type");
      const name = prefix + entry.name;
      if (kind) {
        if (!["query", "mutation", "subscription"].includes(kind.value))
          throw Error("Unknown operation " + name);
        add(kind.value + " " + name, entry.declarations?.[0] ?? source);
      } else {
        visit(prop(def, "record") ?? child, name + ".");
      }
    }
  }
  visit(
    prop(
      prop(checker.getTypeOfSymbolAtLocation(app, source), "_def"),
      "record"
    ),
    ""
  );
}

function strings(node, checker) {
  if (!node) return [];
  if (ts.isJsxExpression(node)) return strings(node.expression, checker);
  if (ts.isStringLiteralLike(node)) return [node.text];
  const type = checker.getTypeAtLocation(node);
  const types = type.isUnion() ? type.types : [type];
  return types.every(t => t.isStringLiteral()) ? types.map(t => t.value) : [];
}

// TypeScript widens [{value:"a"},{value:"b"}].map(tab => ...) to string.
function mappedTabValues(input, checker) {
  if (!input || !ts.isPropertyAccessExpression(input)) return [];
  const callback = ts.findAncestor(input, ts.isArrowFunction);
  if (
    !callback ||
    callback.parameters[0]?.name.getText() !== input.expression.getText()
  )
    return [];
  const call = callback.parent;
  if (
    !ts.isCallExpression(call) ||
    !ts.isPropertyAccessExpression(call.expression) ||
    call.expression.name.text !== "map"
  )
    return [];
  const items = call.expression.expression;
  if (!ts.isArrayLiteralExpression(items)) return [];
  const values = [];
  for (const item of items.elements) {
    if (
      !ts.isObjectLiteralExpression(item) ||
      item.properties.some(ts.isSpreadAssignment)
    )
      return [];
    const field = item.properties.find(
      p => ts.isPropertyAssignment(p) && p.name.getText() === input.name.text
    );
    const choices = strings(field?.initializer, checker);
    if (!choices.length) return [];
    values.push(...choices);
  }
  return values;
}

function inspectScreen(node, checker, add) {
  const tag = node.tagName.getText().split(".").pop();
  if (tag !== "Route" && tag !== "TabsTrigger") return;
  const attributes = node.attributes.properties;
  const attr = name =>
    attributes.find(a => ts.isJsxAttribute(a) && a.name.getText() === name);
  const isPage = tag === "Route";
  const key = attr(isPage ? "path" : "value");
  // A pathless layout / catch-all has no separate address.
  if (isPage && !key && !attributes.some(a => ts.isJsxSpreadAttribute(a)))
    return;
  let values = strings(key?.initializer, checker);
  if (!isPage && !values.length)
    values = mappedTabValues(key?.initializer?.expression, checker);
  if (!values.length)
    locationError(
      node,
      "Cannot resolve " +
        tag +
        " identifier. Declare a literal or a finite string union."
    );
  for (const value of values) {
    if (!value.trim()) locationError(node, "Empty " + tag + " identifier");
    if (isPage) {
      const component = attr("component")?.initializer?.expression;
      const name =
        component &&
        (ts.isIdentifier(component) || ts.isPropertyAccessExpression(component))
          ? component.getText()
          : "(inline)";
      add("page " + value + " " + name, node);
    } else {
      add("tab " + position(node).split(":")[0] + " " + value, node);
    }
  }
}

function inspectServer(node, file, checker, add) {
  const callee = node.expression.getText();
  const arg = node.arguments[0];
  if (callee === "setInterval" || callee === "globalThis.setInterval") {
    // Only internal housekeeping, not a scheduled business operation.
    if (
      file === "server/_core/rateLimiter.ts" &&
      ts.isArrowFunction(arg) &&
      arg.getText().includes("rateLimitStore")
    )
      return;
    if (
      file === "server/pmv2/monitoring/alert-scheduler.ts" &&
      arg.getText() === "run"
    ) {
      add("job pmv2AlertService.sweep", node);
      return;
    }
    if (!arg || !(ts.isIdentifier(arg) || ts.isPropertyAccessExpression(arg)))
      locationError(node, "Give this recurring job a stable function name.");
    add("job " + arg.getText(), node);
    return;
  }
  let method =
    /^(?:app|router|server)\.(get|head|options|all|post|put|patch|delete|route|use)$/
      .exec(callee)?.[1]
      ?.toUpperCase();
  const purchase = file === "server/services/pscm/purchase-request-routes.ts";
  if (purchase && callee === "registerRead") method = "POST";
  if (!method) return;
  if (method === "ROUTE")
    locationError(node, "Review chained routes in the coverage scanner.");
  if (method === "USE") {
    // Exclude middleware with no route, transport and existing rate-limit mounts.
    if (!arg || node.arguments.length < 2) return;
    if (
      ["apiLimiter", "authLimiter"].includes(node.arguments[1]?.getText()) ||
      (arg.text === "/api/trpc" &&
        node.arguments[1]?.getText().startsWith("createExpressMiddleware("))
    )
      return;
  }
  if (
    file === "server/services/catalog/catalogIntegrationRoutes.ts" &&
    method === "ALL" &&
    node.getText().includes(".status(405)")
  )
    return;
  if (purchase && callee === "app.all" && arg.getText() === "path") {
    // The two registerRead calls supply the paths of this local helper.
    return;
  }
  if (method === "ALL") {
    if (purchase || file === "server/services/pscm/draft-pricing-routes.ts")
      method = "POST";
    if (file === "server/services/pscm/reference-routes.ts")
      method = "GET/HEAD";
  }
  const paths = strings(arg, checker);
  if (!paths.length)
    locationError(node, "Cannot resolve HTTP path. Review this registration.");
  for (const url of paths) {
    if (
      file === "server/_core/vite.ts" &&
      ["/sw.js", "/build-version.json", "/assets", "*"].includes(url)
    )
      continue;
    add("http " + method + " " + url, node);
  }
}

function discover(program) {
  const found = new Map();
  const checker = program.getTypeChecker();
  function add(key, node) {
    if (key.startsWith("tab ") && found.has(key)) return; // same tab rendered for multiple roles
    if (found.has(key))
      locationError(
        node,
        "Duplicate coverage key " + key + " at " + found.get(key)
      );
    found.set(key, position(node));
  }
  walkRpc(checker, program.getSourceFile("server/routers/index.ts"), add);
  for (const sf of program.getSourceFiles()) {
    if (sf.isDeclarationFile) continue;
    const file = path
      .relative(process.cwd(), sf.fileName)
      .replaceAll("\\", "/");
    if (
      /\/(?:tests|__tests__)\//.test(file) ||
      /\.(test|spec)\.[jt]sx?$/.test(file)
    )
      continue;
    const ui = file.startsWith("client/src/") && /\.[jt]sx$/.test(file);
    if (!ui && !file.startsWith("server/")) continue;
    if (sf.parseDiagnostics.length) throw Error("Parse error in " + file);
    function visit(node) {
      if (
        ui &&
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      )
        inspectScreen(node, checker, add);
      if (!ui && ts.isCallExpression(node))
        inspectServer(node, file, checker, add);
      ts.forEachChild(node, visit);
    }
    visit(sf);
  }
  return found;
}

function loadProject() {
  const cfg = ts.getParsedCommandLineOfConfigFile(
    "tsconfig.json",
    { incremental: false, noEmit: true },
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: () => {
        throw Error("Cannot load tsconfig.json");
      },
    }
  );
  if (!cfg || cfg.errors.length) throw Error("Invalid tsconfig.json");
  return ts.createProgram(cfg.fileNames, cfg.options);
}

// Explicit assignments only. Never promote a newly discovered name to a reviewed entry.
const levels = {
  page: ["view", "sensitive"],
  tab: ["view", "sensitive"],
  job: ["system"],
  query: ["view", "sensitive", "technical", "document"],
  subscription: ["view", "sensitive", "service"],
  mutation: [
    "transaction",
    "sensitive",
    "service",
    "document",
    "activity",
    "view",
  ],
  http: ["transaction", "sensitive", "service", "document", "view"],
};
const technicalExceptions = new Set([
  "mutation systemUsage.record",
  "http GET /api/health",
]);
function compare(found, registry) {
  const issues = [],
    seen = new Set();
  const lines = registry.split(/\r?\n/);
  for (const [i, raw] of lines.entries()) {
    const row = raw.trim();
    if (!row || row.startsWith("#")) continue;
    const split = row.indexOf(" ");
    const level = row.slice(0, split),
      key = row.slice(split + 1);
    const kind = key.split(" ")[0];
    const at = "coverage.txt:" + (i + 1);
    if (
      split < 1 ||
      !Object.hasOwn(levels, kind) ||
      (!levels[kind].includes(level) &&
        !(level === "technical" && technicalExceptions.has(key)))
    ) {
      issues.push(at + " invalid level or format: " + row);
      continue;
    }
    if (seen.has(key)) issues.push(at + " duplicate: " + key);
    if (!found.has(key)) issues.push(at + " removed or renamed: " + key);
    seen.add(key);
  }
  for (const [key, at] of found) {
    if (!seen.has(key)) issues.push(at + " missing classification: " + key);
  }
  return issues;
}

function check() {
  const found = discover(loadProject());
  const registry = fs.readFileSync(
    path.join(__dirname, "coverage.txt"),
    "utf8"
  );
  const issues = compare(found, registry);
  if (issues.length) throw Error(issues.join("\n"));
  const totals = {};
  for (const key of found.keys()) {
    const kind = key.split(" ")[0];
    totals[kind] = (totals[kind] ?? 0) + 1;
  }
  console.log("Timestamp classification verified:", found.size, totals);
}
if (require.main === module) {
  try {
    check();
  } catch (error) {
    console.error("Timestamp coverage failed.\n" + error.message);
    console.error(
      "Review the action and assign its level in tools/timestamp-audit/coverage.txt. See docs/timestamp-audit/coverage.md."
    );
    process.exitCode = 1;
  }
}
module.exports = { discover, compare };
