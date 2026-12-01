/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS test harness with isolated TS module loading. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

const file = "services/listing-precheck.service.ts";
const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;
const mod = { exports: {} };
const resolve = (name) => (name === "@/lib/axios-client" ? { default: {} } : require(name));
vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename: file })(resolve, mod, mod.exports);
const { precheckBlockReasons, toPrecheckRequest } = mod.exports;

test("MANUAL blocks with the AI reasons", () => {
  assert.deepEqual(precheckBlockReasons({ verdict: "MANUAL", reasons: ["Ảnh mờ", " ", "Giá bất thường"] }), ["Ảnh mờ", "Giá bất thường"]);
  assert.equal(precheckBlockReasons({ verdict: "MANUAL", reasons: [] }).length, 1);
});

test("APPROVE, UNAVAILABLE and errors proceed", () => {
  for (const r of [{ verdict: "APPROVE", reasons: [] }, { verdict: "UNAVAILABLE", reasons: ["down"] }, null, undefined]) {
    assert.equal(precheckBlockReasons(r), null);
  }
});

test("maps the core payload to the precheck body", () => {
  const body = toPrecheckRequest({
    category: "ROOM", title: "T", description: "D", areaM2: 20, customAmenities: ["Gác xép"],
    pricing: { amount: 3000000, unit: "MONTH", depositMonths: 1, minimumLeaseMonths: 6 },
    roomDetail: { roomCode: "P101", floorNumber: 2, maxOccupants: 2, furnishingStatus: "BASIC" },
    furnishings: [{ assetName: "Giường", conditionNote: null }],
    charges: [
      { chargeType: "ELECTRICITY", billingMethod: "PER_KWH", amount: 3500 },
      { chargeType: "OTHER", billingMethod: "PER_MONTH", amount: 50000, customName: "Wifi" },
    ],
    policies: [{ code: "petPolicy", value: "NOT_ALLOWED", note: "Không chó" }, { code: "buildingRulesPolicy", value: "Giữ yên lặng", note: "" }],
  }, { wardId: "w1", imageCount: 3, policyDefinitions: [{ code: "buildingRulesPolicy", valueType: "TEXT" }] });
  assert.equal(body.unitCode, "P101");
  assert.equal(body.floor, 2);
  assert.deepEqual(body.electricity, { mode: "PER_KWH", rate: 3500 });
  assert.equal(body.water, null);
  assert.deepEqual(body.customFees, [{ name: "Wifi", amount: 50000 }]);
  assert.deepEqual(body.policyNotes, { pets: "Không chó", smoking: null, sublet: null, overnight: null, buildingRules: "Giữ yên lặng", commonAreas: null });
  assert.equal(body.imageCount, 3);
});
