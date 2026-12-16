/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS harness loads isolated TS modules. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function load(relativePath, mocks = {}) {
  const filename = path.join(__dirname, "..", relativePath);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const moduleRef = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename })((name) => mocks[name] ?? require(name), moduleRef, moduleRef.exports);
  return moduleRef.exports;
}

const { toPriceRequest } = load("lib/price-suggestion.ts", { "@/lib/axios-client": {} });
const address = { wardId: '7948', latitude: 10.77, longitude: 106.69 };
const room = { category: "ROOM", areaM2: 20, pricing: { unit: "ROOM_MONTH" }, amenityCodes: ["WIFI"],
  roomDetail: { furnishingStatus: "BASIC", restroomType: "PRIVATE", kitchenType: "NONE", balconyType: "NONE", hasWindow: true,
    hasMezzanine: false, parkingPolicy: "FREE", floorNumber: null, maxOccupants: 2 } };

test("room payload becomes a price request with Core field names", () => {
  const request = toPriceRequest(room, address);
  assert.equal(request.category, "ROOM");
  assert.equal(request.area_m2, 20);
  assert.equal(request.lat, 10.77);
  assert.equal(request.ward_id, '7948');
  assert.equal(request.price_unit, 'ROOM_MONTH');
  assert.equal(request.bedroom_count, undefined);
  assert.equal(toPriceRequest(room, { ...address, wardId: null }), null);
  assert.ok(!("floor_number" in request)); // null fields are left out
});

test("no hint without coordinates or for per-person pricing", () => {
  assert.equal(toPriceRequest(room, null), null);
  assert.equal(toPriceRequest(room, { latitude: null, longitude: 1 }), null);
  assert.equal(toPriceRequest({ ...room, pricing: { unit: "PERSON_MONTH" } }, address), null);
});

test("fetchPriceExplain posts the same body to /price/explain and rejects on failure", async () => {
  const calls = [];
  let fail = false;
  const mod = load("lib/price-suggestion.ts", { "@/lib/axios-client": { __esModule: true, default: { post: async (url, body) => {
    calls.push({ url, body });
    if (fail) throw new Error("timeout");
    return { data: { result: { estimate: 1, factors: [{ key: "kitchen", deltaVnd: 1 }] } } };
  } } } });
  const ok = await mod.fetchPriceExplain({ a: 1 }, new AbortController().signal);
  assert.equal(calls[0].url, "/api/v1/ai/price/explain");
  assert.deepEqual(calls[0].body, { a: 1 });
  assert.equal(ok.factors[0].key, "kitchen");
  fail = true;
  await assert.rejects(mod.fetchPriceExplain({ a: 1 }, new AbortController().signal), /timeout/); // caller swallows
});
