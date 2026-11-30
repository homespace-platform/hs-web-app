/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS harness loads isolated TS modules. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function load(relativePath) {
  const filename = path.join(__dirname, "..", relativePath);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const moduleRef = { exports: {} };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename })(require, moduleRef, moduleRef.exports);
  return moduleRef.exports;
}

const { summarizeAreaPrices, formatMillion, SAMPLE_SIZE } = load("lib/price-area.ts");
const monthly = (...prices) => prices.map((priceAmount) => ({ priceAmount, priceUnit: "MONTH" }));

test("median and quartiles for an even and an odd number of listings", () => {
  const even = summarizeAreaPrices(monthly(8, 1, 7, 2, 6, 3, 5, 4));
  assert.equal(even.median, 4.5);
  assert.equal(even.low, 2);   // nearest rank of the 25th percentile
  assert.equal(even.high, 6);
  assert.equal(even.min, 1);
  assert.equal(even.max, 8);
  const odd = summarizeAreaPrices(monthly(5, 1, 3, 2, 4));
  assert.deepEqual([odd.median, odd.low, odd.high], [3, 2, 4]);
});

test("only monthly prices count; per-person, zero and broken prices are ignored", () => {
  const items = [
    ...monthly(3e6, 4e6, 5e6),
    { priceAmount: 900000, priceUnit: "PERSON_MONTH" },
    { priceAmount: 0, priceUnit: "MONTH" },
    { priceAmount: null, priceUnit: "ROOM_MONTH" },
    { priceAmount: Number.NaN, priceUnit: "MONTH" },
    { priceAmount: 6e6, priceUnit: "ROOM_MONTH" },
  ];
  const s = summarizeAreaPrices(items);
  assert.equal(s.count, 4);
  assert.equal(s.median, 4.5e6);
});

test("fewer than 3 usable listings gives no summary", () => {
  assert.equal(summarizeAreaPrices([]), null);
  assert.equal(summarizeAreaPrices(monthly(3e6, 4e6)), null);
  assert.equal(summarizeAreaPrices([...monthly(3e6, 4e6), { priceAmount: 9e5, priceUnit: "PERSON_MONTH" }]), null);
});

test("total comes from the API when it is larger, otherwise equals the sample", () => {
  assert.equal(summarizeAreaPrices(monthly(1, 2, 3), 120).total, 120);
  assert.equal(summarizeAreaPrices(monthly(1, 2, 3), 2).total, 3);        // nonsense total is not trusted
  assert.equal(summarizeAreaPrices(monthly(1, 2, 3), undefined).total, 3);
});

test("million formatting and the page-size limit of the public API", () => {
  assert.match(formatMillion(10200000), /^10[.,]2 triệu$/);
  assert.match(formatMillion(5e6), /^5 triệu$/);
  assert.equal(SAMPLE_SIZE, 50); // the API rejects size > 50
});
