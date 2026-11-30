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

const a = load("lib/price-assist.ts");
const range = { estimate: 4_000_000, low: 3_500_000, high: 4_500_000 };

test("pricePosition: no suggestion or no price", () => {
  assert.equal(a.pricePosition(4e6, null), null);
  assert.equal(a.pricePosition(0, range), null);
  assert.equal(a.pricePosition(NaN, range), null);
});

test("pricePosition: below / inside / above, edges are inside", () => {
  assert.equal(a.pricePosition(3_000_000, range).position, "below");
  assert.equal(a.pricePosition(3_500_000, range).position, "inside");
  assert.equal(a.pricePosition(4_500_000, range).position, "inside");
  assert.equal(a.pricePosition(5_000_000, range).position, "above");
  assert.equal(a.pricePosition(5_000_000, range).percent, 25);
  const p = a.pricePosition(4e6, range);
  assert.equal(p.percent, 0);
  assert.ok(p.rangeStart < p.marker && p.marker < p.rangeEnd);
});

test("priceCheckMessage never claims outcomes", () => {
  assert.equal(a.priceCheckMessage(a.pricePosition(5e6, range)), "Giá bạn nhập cao hơn khoảng giá thường gặp, cao hơn giá gợi ý khoảng 25%.");
  assert.match(a.priceCheckMessage(a.pricePosition(3e6, range)), /thấp hơn/);
  assert.match(a.priceCheckMessage(a.pricePosition(4e6, range)), /gần đúng/);
  assert.match(a.priceCheckMessage(a.pricePosition(4.2e6, range)), /nằm trong khoảng giá thường gặp/);
});

test("typo guard both directions and negatives", () => {
  assert.equal(a.typoSuggestion(40_000_000, range), 4_000_000); // extra zero
  assert.equal(a.typoSuggestion(400_000, range), 4_000_000); // missing zero
  assert.equal(a.typoSuggestion(12_000_000, range), null); // 3x but /10 = 1.2M is far below the range
  assert.equal(a.typoSuggestion(4_100_000, range), null); // not 3x off
  assert.equal(a.typoSuggestion(40_000_000, null), null);
  assert.equal(a.typoQuestion(39_000_000, 3_900_000), "Bạn muốn nhập 3.900.000 thay vì 39.000.000?");
});

test("explainFactors: labels, ordering, unknown keys, empty", () => {
  assert.deepEqual(a.explainFactors([]), []);
  assert.deepEqual(a.explainFactors(null), []);
  const out = a.explainFactors([{ key: "kitchen", deltaVnd: 200000 }, { key: "mystery", deltaVnd: 9e6 }, { key: "furnishing", deltaVnd: 400000 }, { key: "window", deltaVnd: 0 }]);
  assert.deepEqual(out.map((f) => f.key), ["furnishing", "kitchen"]);
  assert.equal(out[0].label, "Nâng nội thất lên Đầy đủ nội thất");
  assert.equal(out[0].amount, "+0,4 triệu");
  assert.equal(a.formatDeltaMillion(1_000_000), "+1 triệu");
  assert.equal(a.formatDeltaMillion(20_000), "+0,02 triệu");
});

test("median odd and even counts", () => {
  assert.equal(a.median([]), null);
  assert.equal(a.median([5, 1, 3]), 3);
  assert.equal(a.median([4, 1, 3, 2]), 3); // (2+3)/2 rounded
  assert.equal(a.median([7]), 7);
});

test("month and source line", () => {
  assert.equal(a.formatMonth("2026-11-05T10:00:00Z"), "11/2026");
  assert.equal(a.formatMonth("garbage"), null);
  assert.equal(a.formatMonth(null), null);
  assert.equal(
    a.sourceLine("2026-11-05T10:00:00Z", 9.7),
    "Cập nhật tháng 11/2026 · giá thực tế có thể chênh khoảng 10% · dựa trên giá rao của các tin đang đăng trên HomeSpace",
  );
  assert.equal(a.sourceLine(undefined, undefined), "dựa trên giá rao của các tin đang đăng trên HomeSpace");
});

test("noSuggestionReason priority and loading state", () => {
  const ok = { unit: "MONTH", area: 20, hasLocation: true, failure: null };
  assert.equal(a.noSuggestionReason(ok), null);
  assert.equal(a.noSuggestionReason({ ...ok, unit: "PERSON_MONTH" }), "Giá tính theo người hiện chưa có gợi ý");
  assert.equal(a.noSuggestionReason({ ...ok, area: 0 }), "Nhập diện tích để xem giá gợi ý");
  assert.equal(a.noSuggestionReason({ ...ok, hasLocation: false }), a.LOCATION_HINT);
  assert.equal(a.noSuggestionReason({ ...ok, failure: "outside" }), "Giá gợi ý hiện chỉ hỗ trợ khu vực TP.HCM");
  assert.match(a.noSuggestionReason({ ...ok, failure: "unavailable" }), /Bạn vẫn có thể nhập giá và đăng tin bình thường/);
});

test("failureKind and HCMC box", () => {
  assert.equal(a.failureKind({ response: { status: 422 } }), "outside");
  assert.equal(a.failureKind({ code: "ECONNABORTED" }), "unavailable");
  assert.equal(a.failureKind(null), "unavailable");
  assert.equal(a.isInHcmc(10.77, 106.69), true);
  assert.equal(a.isInHcmc(21.03, 105.85), false);
});
