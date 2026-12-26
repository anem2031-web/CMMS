// Explicitly opt in to local Chromium. Build the test entry only, with no environment files.
import { startVitest } from "vitest/node";
import { build } from "vite";
import tailwind from "@tailwindcss/vite";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import config from "./vitest.config.mjs";
const chrome =
  process.env.PUPPETEER_EXECUTABLE_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
if (!existsSync(chrome)) throw Error("Set PUPPETEER_EXECUTABLE_PATH to a local Chromium executable");
const bundle = await build({
  configFile: false,
  envFile: false,
  publicDir: false,
  logLevel: "error",
  plugins: [tailwind()],
  resolve: config.resolve,
  esbuild: config.esbuild,
  build: {
    write: false,
    rollupOptions: {
      input: resolve(import.meta.dirname, "browser-entry.jsx"),
      output: { inlineDynamicImports: true },
    },
  },
});
const dir = await mkdtemp(resolve("tools/delegate-custody/.smoke-"));
const js = resolve(dir, "app.js"),
  css = resolve(dir, "app.css");
try {
  await writeFile(js, bundle.output.find(x => x.type === "chunk").code);
  await writeFile(css, bundle.output.find(x => x.fileName.endsWith(".css")).source);
  const context = await startVitest(
    "test",
    [],
    { config: false, watch: false },
    {
      ...config,
      test: {
        ...config.test,
        env: {
          CUSTODY_FIXTURE_DIR: dir,
          PUPPETEER_EXECUTABLE_PATH: chrome,
          SYSTEM_USAGE_TRACKING_ENABLED: "false",
          TIMESTAMP_AUDIT_ENABLED: "false",
        },
        include: ["tools/delegate-custody/browser.integration.mjs"],
      },
    }
  );
  process.exitCode =
    !context ||
    !context.state.getFiles().length ||
    context.state.getFiles().some(f => f.result?.state === "fail") ||
    context.state.getUnhandledErrors().length
      ? 1
      : 0;
  await context?.close();
} finally {
  for (const path of [js, css]) if (existsSync(path)) await unlink(path);
  await rmdir(dir);
}
