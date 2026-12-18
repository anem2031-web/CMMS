const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require(require.resolve("typescript", { paths: [process.cwd()] }));
const { compare, discover } = require("./coverage.cjs");

// Compile only in-memory sources. No imports, deployment changes, live routes or database.
function fixture({ rpc = "", screen = "", server = "" } = {}) {
  const files = new Map([
    [
      "server/routers/index.ts",
      `
     type Procedure<T> = {_def: {type:T}};
     export declare const appRouter: {_def:{ record:{
        orders:{ submit: Procedure<"mutation">; ${rpc} }
     }}};`,
    ],
    ["server/_core/index.ts", server],
    ["client/src/App.tsx", screen],
  ]);
  const options = {
    noLib: true,
    noResolve: true,
    types: [],
    target: ts.ScriptTarget.ESNext,
    jsx: ts.JsxEmit.Preserve,
  };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (name, version) =>
    files.has(name)
      ? ts.createSourceFile(name, files.get(name), version, true)
      : undefined;
  const program = ts.createProgram([...files.keys()], options, host);
  return discover(program);
}
const baseline = "transaction mutation orders.submit";
test("reject new nested RPC even if its name resembles an existing action", () => {
  const found = fixture({ rpc: 'sub: { submit: Procedure<"mutation"> };' });
  assert.match(
    compare(found, baseline).join("\n"),
    /missing classification: mutation orders\.sub\.submit/
  );
  assert.deepEqual(
    compare(found, baseline + "\ntransaction mutation orders.sub.submit"),
    []
  );
});
test("reject same-count replacements and read/write changes", () => {
  const found = fixture();
  for (const old of [
    "view query orders.submit",
    "transaction mutation orders.save",
  ]) {
    const issues = compare(found, old);
    assert.equal(issues.length, 2);
    assert.match(issues[0], /removed or renamed/);
    assert.match(issues[1], /missing classification/);
  }
});
test("ignore comments, layout, line changes and attribute order", () => {
  const screen = `const x=<Route>
    {/* <Route path="/old" component={Legacy} /> */}
    <Route component={NewPage}
           path={'/new'} />
    </Route>`;
  const found = fixture({ screen });
  assert.match(
    compare(found, baseline)[0],
    /missing classification: page \/new NewPage/
  );
  assert.deepEqual(compare(found, baseline + "\nview page /new NewPage"), []);
  assert.equal(
    compare(
      fixture({ screen: screen.replace("NewPage", "OtherPage") }),
      baseline + "\nview page /new NewPage"
    ).length,
    2
  );
});
test("tabs, dynamic values and conditional duplicate rendering", () => {
  const found = fixture({
    screen: `const x=<><TabsTrigger value="one" /><TabsTrigger value="one" />
       {[{value:'two'},{value:'three'}].map(tab=><TabsTrigger value={tab.value} />)}</>`,
  });
  assert.equal(compare(found, baseline).length, 3);
  assert(found.has("tab client/src/App.tsx three"));
  assert.throws(
    () => fixture({ screen: "const x=<TabsTrigger value={unknownValue} />" }),
    /Cannot resolve/
  );
});
test("HTTP methods, integrations and interval jobs require explicit review", () => {
  const found = fixture({
    server: `const path="/api/example";
    app.get(path, handler); app.post(path, handler);
    setInterval(syncPurchases, 5000);`,
  });
  assert.equal(compare(found, baseline).length, 3);
  assert.deepEqual(
    compare(
      found,
      baseline +
        "\nview http GET /api/example\ntransaction http POST /api/example\nsystem job syncPurchases"
    ),
    []
  );
  assert.throws(
    () => fixture({ server: "app.get(getPath(), handler)" }),
    /Cannot resolve HTTP path/
  );
  assert.throws(
    () => fixture({ server: "setInterval(()=>run(), 5000)" }),
    /stable function name/
  );
});
test("fail on duplicate, wildcard, stale, missing or invalid policy entries", () => {
  const found = fixture();
  for (const extra of [
    baseline,
    "transaction mutation orders.*",
    "invalid mutation orders.submit",
    "technical mutation orders.submit",
    "view fake",
    "mutation orders.submit",
    "transaction mutation old.save",
  ]) {
    assert(compare(found, baseline + "\n" + extra).length > 0);
  }
  assert.deepEqual(compare(found, "# comment\r\n" + baseline + "\r\n"), []);
});
