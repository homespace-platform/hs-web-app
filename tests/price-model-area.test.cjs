/* eslint-disable @typescript-eslint/no-require-imports -- Node test and isolated TS loader. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./helpers/ts-loader.cjs");

const m = loadTs("lib/price-model-area.ts");

const ANSWER = {
  estimate: 14_800_000, low: 13_400_000, high: 16_300_000, pricePerM2: 247410, marginPercent: 9.7,
  trainedAt: "2026-11-30T06:24:02.024488+00:00", wardId: "7692", wardName: "Phường Sài Gòn", category: "APARTMENT", dataNote: "simulated",
};
const DEFAULTS = {
  wardId: "7692", wardName: "Phường Sài Gòn", category: "APARTMENT", areaM2: 69, bedroomCount: 2, bathroomCount: 2,
  furnishingStatus: "FULLY_FURNISHED", estimate: ANSWER,
};

test("an answer is accepted only when every field can be shown", () => {
  const a = m.normalizeAnswer(ANSWER);
  assert.equal(a.estimate, 14_800_000);
  assert.equal(a.wardName, "Phường Sài Gòn");
  const bad = [
    null, "x", {}, { ...ANSWER, estimate: 0 }, { ...ANSWER, low: 15_000_000 }, { ...ANSWER, high: 14_000_000 },
    { ...ANSWER, pricePerM2: -1 }, { ...ANSWER, marginPercent: 0 }, { ...ANSWER, trainedAt: "yesterday" },
    { ...ANSWER, wardName: " " }, { ...ANSWER, estimate: "14800000" }, { ...ANSWER, estimate: NaN },
  ];
  for (const raw of bad) assert.equal(m.normalizeAnswer(raw), null, JSON.stringify(raw));
});

test("defaults: the form the visitor starts with, per category", () => {
  const d = m.normalizeAreaDefaults(DEFAULTS);
  assert.deepEqual(d.form, { areaM2: 69, bedroomCount: 2, bathroomCount: 2, furnishingStatus: "FULLY_FURNISHED" });
  assert.equal(d.answer.estimate, 14_800_000);
  const room = m.normalizeAreaDefaults({ ...DEFAULTS, category: "ROOM", areaM2: 27, bedroomCount: null, bathroomCount: null });
  assert.deepEqual(room.form, { areaM2: 27, bedroomCount: null, bathroomCount: null, furnishingStatus: "FULLY_FURNISHED" });
  const bad = [
    null, {}, { ...DEFAULTS, category: "VILLA" }, { ...DEFAULTS, areaM2: 0 }, { ...DEFAULTS, furnishingStatus: "ROYAL" },
    { ...DEFAULTS, bedroomCount: null }, // an apartment needs its counts
    { ...DEFAULTS, category: "ROOM", bedroomCount: 2 }, // a room must not carry them
    { ...DEFAULTS, bedroomCount: 99 }, { ...DEFAULTS, bedroomCount: 1.5 }, { ...DEFAULTS, estimate: { ...ANSWER, low: 1e9 } },
  ];
  for (const raw of bad) assert.equal(m.normalizeAreaDefaults(raw), null, JSON.stringify(raw));
});

test("typed area and room counts: only sensible values pass", () => {
  assert.equal(m.parseAreaM2("45"), 45);
  assert.equal(m.parseAreaM2(" 45,5 "), 45.5);
  assert.equal(m.parseAreaM2("45.25"), 45.25);
  assert.equal(m.parseAreaM2("5"), 5);
  assert.equal(m.parseAreaM2("500"), 500);
  for (const bad of ["", "abc", "4", "501", "-5", "0", "45.123", "1e2", "4 5", "45m2", "1000"]) assert.equal(m.parseAreaM2(bad), null, bad);
  assert.equal(m.parseCount("0"), 0);
  assert.equal(m.parseCount(" 3 "), 3);
  assert.equal(m.parseCount("20"), 20);
  for (const bad of ["", "21", "-1", "1.5", "1,5", "abc", "100"]) assert.equal(m.parseCount(bad), null, bad);
});

test("which fields a category shows", () => {
  assert.deepEqual(m.formFields("ROOM"), ["area", "furnishing"]);
  assert.deepEqual(m.formFields("APARTMENT"), ["area", "bedrooms", "bathrooms", "furnishing"]);
  assert.deepEqual(m.formFields("HOUSE"), ["area", "bedrooms", "bathrooms", "furnishing"]);
  assert.deepEqual(m.FURNISHING_OPTIONS.map((o) => o.value), ["UNFURNISHED", "BASIC", "PARTIALLY_FURNISHED", "FULLY_FURNISHED", "LUXURY"]);
});

test("answer text is plain Vietnamese and honest about simulated data", () => {
  const v = m.buildAnswerView(m.normalizeAnswer(ANSWER), "Căn hộ chung cư", "x");
  assert.equal(v.title, "Giá ước tính từ model cho Phường Sài Gòn");
  assert.equal(v.subtitle, "Ước tính cho Căn hộ chung cư theo các thông tin bên dưới, không phải giá của một tin cụ thể");
  assert.equal(v.estimateLine, "Khoảng 14,8 triệu/tháng");
  assert.equal(v.rangeLine, "Thường gặp từ 13,4 đến 16,3 triệu/tháng");
  assert.equal(v.perM2Line, "Khoảng 247.410 ₫/m²");
  assert.equal(v.footnote, "Model học từ giá thuê mô phỏng của các tin đăng. Sai số trung bình khoảng 9,7%. Cập nhật tháng 11/2026.");
  assert.ok(!m.buildAnswerView({ ...m.normalizeAnswer(ANSWER), dataNote: "" }, "Phòng trọ", "x").footnote.includes("mô phỏng"));
});

test("the server's explanation is shown only when it is a short plain text", () => {
  const sentence = "Thông tin này nằm ngoài dữ liệu model đã học (căn hộ: diện tích từ 32 đến 118 m²). Hãy nhập trong khoảng này.";
  assert.equal(m.problemMessage(sentence), sentence);
  for (const detail of [undefined, null, "", "   ", 42, [{ msg: "x" }], { a: 1 }, "x".repeat(401)]) assert.equal(m.problemMessage(detail), m.ANSWER_UNAVAILABLE);
});

test("money groups with dots on every device", () => {
  assert.equal(m.formatVnd(0), "0");
  assert.equal(m.formatVnd(999), "999");
  assert.equal(m.formatVnd(1000), "1.000");
  assert.equal(m.formatVnd(12_345_678), "12.345.678");
});
