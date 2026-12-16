/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS harness loads isolated TS modules. */
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

const root = path.join(__dirname, "..");

function load(relativePath, mocks = {}) {
  const filename = path.join(root, relativePath);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const moduleRef = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename })((name) => mocks[name] ?? require(name), moduleRef, moduleRef.exports);
  return moduleRef.exports;
}

// Real toPriceRequest, fake network.
const suggestion = load("lib/price-suggestion.ts", { "@/lib/axios-client": {} });
let fetcher = async () => ({ estimate: 4e6, low: 3.5e6, high: 4.3e6, pricePerM2: 1, marginPercent: 10.4, trainedAt: "2026-11-05T00:00:00Z" });
let calls = 0;
const insight = load("lib/price-insight.ts", {
  "@/lib/price-suggestion": {
    toPriceRequest: suggestion.toPriceRequest,
    fetchPriceSuggestion: (body, signal) => { calls++; return fetcher(body, signal); },
  },
});

const base = {
  id: "l1", status: "PUBLISHED", areaM2: 25, address: { wardId: '7948', latitude: 10.77, longitude: 106.69 },
  amenities: [{ code: "WIFI", name: "Wifi", sortOrder: 1 }], customAmenities: [],
  pricing: { amount: 4e6, unit: "MONTH" },
};
const room = { ...base, category: "ROOM", pricing: { amount: 4e6, unit: "ROOM_MONTH" },
  roomDetail: { furnishingStatus: "BASIC", restroomType: "PRIVATE", kitchenType: "NONE", balconyType: "NONE", hasWindow: true,
    hasMezzanine: false, parkingPolicy: "FREE", floorNumber: 3, maxOccupants: 2 } };
const apartment = { ...base, id: "l2", category: "APARTMENT",
  apartmentDetail: { floorNumber: 8, buildingTotalFloors: 20, bedroomCount: 2, bathroomCount: 2, furnishingStatus: "FULL", maxOccupants: 4 } };
const house = { ...base, id: "l3", category: "HOUSE",
  houseDetail: { landAreaM2: 60, totalFloors: 3, frontageWidthM: 5, hasGarage: true, hasRooftop: false, bedroomCount: 3, bathroomCount: 3, furnishingStatus: "NONE" } };

beforeEach(() => { insight.clearPriceInsightCache(); calls = 0; });

test("request mapping for room, apartment and house", () => {
  for (const item of [room, apartment, house]) {
    const req = insight.toDetailPriceRequest(item);
    assert.deepEqual(req, {
      category: item.category, ward_id: '7948', price_unit: item.pricing.unit,
      area_m2: item.areaM2, lat: 10.77, lon: 106.69,
      furnishing_status: (item.roomDetail ?? item.apartmentDetail ?? item.houseDetail).furnishingStatus,
    });
  }
});

test('cached price is invalidated on ward change or removal', async () => {
  const listing = room;
  await insight.loadPriceInsight(listing);
  await insight.loadPriceInsight({ ...listing, address: { ...listing.address, wardId: '28428' } });
  assert.equal(calls, 2);
  assert.equal(await insight.loadPriceInsight({ ...listing, address: null }), null);
});

test("ineligible listings give no request", () => {
  assert.equal(insight.toDetailPriceRequest({ ...room, address: null }), null);
  assert.equal(insight.toDetailPriceRequest({ ...room, address: { latitude: 1, longitude: null } }), null);
  assert.equal(insight.toDetailPriceRequest({ ...room, pricing: { amount: 1, unit: "PERSON_MONTH" } }), null);
  assert.equal(insight.toDetailPriceRequest({ ...room, areaM2: 0 }), null);
  assert.equal(insight.toDetailPriceRequest({ ...room, status: "RESERVED" }), null);
  assert.equal(insight.toDetailPriceRequest({ ...room, category: "OFFICE", roomDetail: null }), null);
});

test("badge classification incl. edges", () => {
  assert.equal(insight.classifyPrice(3_499_999, 3.5e6, 4.3e6), "LOW");
  assert.equal(insight.classifyPrice(3.5e6, 3.5e6, 4.3e6), "FAIR");
  assert.equal(insight.classifyPrice(4.3e6, 3.5e6, 4.3e6), "FAIR");
  assert.equal(insight.classifyPrice(4_300_001, 3.5e6, 4.3e6), "HIGH");
});

test("formatting helpers", () => {
  assert.equal(insight.formatRange(3.5e6, 4.3e6), "3,5 – 4,3 triệu/tháng");
  assert.equal(insight.formatRange(3e6, 4e6), "3 – 4 triệu/tháng");
  assert.equal(insight.formatTrainedMonth("2026-11-05T00:00:00Z"), "11/2026");
  assert.equal(insight.formatTrainedMonth("nope"), null);
  assert.equal(insight.barPosition(3.5e6, 3.5e6, 4.3e6), 25);
  assert.equal(insight.barPosition(4.3e6, 3.5e6, 4.3e6), 75);
  assert.equal(insight.barPosition(99e6, 3.5e6, 4.3e6), 100);
});

test("one call per listing within TTL, new call after expiry", async () => {
  const t0 = 1_000_000;
  assert.equal((await insight.loadPriceInsight(room, 8000, t0)).low, 3.5e6);
  await insight.loadPriceInsight(room, 8000, t0 + 9 * 60_000);
  assert.equal(calls, 1);
  await insight.loadPriceInsight(room, 8000, t0 + 10 * 60_000);
  assert.equal(calls, 2);
});

test("concurrent loads share one call; ineligible never calls", async () => {
  await Promise.all([insight.loadPriceInsight(room), insight.loadPriceInsight(room)]);
  assert.equal(calls, 1);
  assert.equal(await insight.loadPriceInsight({ ...room, id: "x", areaM2: 0 }), null);
  assert.equal(calls, 1);
});

test("failures return null without throwing", async () => {
  fetcher = async () => { throw new Error("500"); };
  assert.equal(await insight.loadPriceInsight(room), null);
  insight.clearPriceInsightCache();
  fetcher = () => new Promise(() => {}); // ignores the signal and never settles
  assert.equal(await insight.loadPriceInsight(room, 20), null);
  insight.clearPriceInsightCache();
  fetcher = async () => ({ low: 5, high: 1, marginPercent: 1 }); // malformed range
  assert.equal(await insight.loadPriceInsight(room), null);
});

test("list, home and server pages never import the AI price libs", () => {
  const dirs = ["components/home"];
  const files = ["components/rent/RentCollageCard.tsx", "app/rent/page.tsx", "app/page.tsx", "app/rent/[slug]/page.tsx",
    ...dirs.flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(".tsx")).map((f) => `${d}/${f}`))];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), "utf8");
    assert.ok(!/price-insight|price-suggestion|PriceCompareBlock/.test(src), `${f} must not use the price AI`);
  }
});
