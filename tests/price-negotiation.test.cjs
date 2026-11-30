/* eslint-disable @typescript-eslint/no-require-imports -- Node test and isolated TS loader. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadTs } = require("./helpers/ts-loader.cjs");

const n = loadTs("lib/price-negotiation.ts");

test("allowed range is 70% up to 1 VND below the current price", () => {
  assert.deepEqual(n.allowedProposalRange(10_000_000), { min: 7_000_000, max: 9_999_999 });
  assert.deepEqual(n.allowedProposalRange(1_000_001), { min: 700_001, max: 1_000_000 });
  assert.equal(n.allowedProposalRange(0), null);
  assert.equal(n.allowedProposalRange(1), null);
  assert.equal(n.allowedProposalRange(NaN), null);
});

test("VND parsing and formatting", () => {
  assert.equal(n.parseVnd("12.500.000 đ"), 12_500_000);
  assert.equal(n.parseVnd(""), null);
  assert.equal(n.parseVnd("abc"), null);
  assert.equal(n.formatVnd(12_500_000), "12.500.000 ₫");
  assert.equal(n.formatVnd(999), "999 ₫");
  assert.equal(n.formatVnd(0), "0 ₫");
});

test("proposal validation uses the range edges", () => {
  assert.equal(n.validateProposal(10_000_000, 7_000_000), null);
  assert.equal(n.validateProposal(10_000_000, 9_999_999), null);
  assert.match(n.validateProposal(10_000_000, 6_999_999), /7\.000\.000 ₫ đến 9\.999\.999 ₫/);
  assert.ok(n.validateProposal(10_000_000, 10_000_000));
  assert.ok(n.validateProposal(10_000_000, null));
});

test("saving, status labels and time left", () => {
  assert.deepEqual(n.savingVsCurrent(10_000_000, 8_500_000), { amount: 1_500_000, percent: 15 });
  assert.deepEqual(n.savingVsCurrent(10_000_000, 12_000_000), { amount: 0, percent: 0 });
  assert.equal(n.negotiationStatusLabel("PENDING"), "Đang chờ chủ nhà");
  assert.equal(n.negotiationStatusLabel("???"), "???");
  const now = Date.parse("2026-01-01T00:00:00Z");
  const at = (min) => new Date(now + min * 60000).toISOString();
  assert.equal(n.timeLeftText(at(125), now), "Còn 2 giờ 5 phút");
  assert.equal(n.timeLeftText(at(20), now), "Còn 20 phút");
  assert.equal(n.timeLeftText(at(60), now), "Còn 1 giờ");
  assert.equal(n.timeLeftText(at(72 * 60), now), "Còn 3 ngày");
  assert.equal(n.timeLeftText(at(0), now), "Đã hết hạn");
  assert.equal(n.timeLeftText(null, now), "");
});
