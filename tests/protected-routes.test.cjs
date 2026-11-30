/* eslint-disable @typescript-eslint/no-require-imports -- Node VM test harness. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const source = ts.transpileModule(
  fs.readFileSync(path.join(__dirname, "..", "features/auth/protectedRoutes.ts"), "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
).outputText;
const mod = { exports: {} };
new Function("module", "exports", source)(mod, mod.exports);
const { isProtectedRoute, isLoginInPlaceRoute } = mod.exports;

// One row per top-level route group in app/ plus nested edge cases.
const table = [
  ["/", false],
  ["/rent", false],
  ["/rent/abc", false],
  ["/news", false],
  ["/news/x", false],
  ["/u/someone", false],
  ["/users/123", false],
  ["/membership", false],
  ["/chat", false],
  ["/about", false],
  ["/support", false],
  ["/privacy", false],
  ["/terms", false],
  ["/careers", false],
  ["/press", false],
  ["/projects", false],
  ["/deposit-guide", false],
  ["/housing-criteria", false],
  ["/chat/call", true],
  ["/chat/call/room", true],
  ["/settings", true],
  ["/favorites", true],
  ["/history", true],
  ["/notifications", true],
  ["/kyc", true],
  ["/dashboard", true],
  ["/dashboard/", true],
  ["/dashboard/membership", true],
  ["/dashboard/contracts/1", true],
  ["/dashboardx", false],
  ["/dashboard-x/a", false],
  ["/settingsx", false],
];

test("isProtectedRoute classifies paths", () => {
  for (const [p, expected] of table) assert.equal(isProtectedRoute(p), expected, p);
});

test("every app/ route group is classified", () => {
  const dirs = fs.readdirSync(path.join(__dirname, "..", "app"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("(") && d.name !== "api")
    .map((d) => d.name);
  const privateGroups = ["settings", "favorites", "history", "notifications", "kyc", "dashboard"];
  for (const d of dirs) {
    assert.equal(isProtectedRoute(`/${d}`), privateGroups.includes(d), `/${d}`);
  }
});

test("only /kyc logs in in place", () => {
  assert.equal(isLoginInPlaceRoute("/kyc"), true);
  assert.equal(isLoginInPlaceRoute("/dashboard"), false);
});
