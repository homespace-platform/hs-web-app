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

test("status pills per viewer and sub-tab statuses", () => {
  assert.deepEqual(n.statusPill("PENDING", "OWNER"), { label: "Chờ bạn trả lời", tone: "warning" });
  assert.deepEqual(n.statusPill("PENDING", "RENTER"), { label: "Đang chờ chủ nhà", tone: "warning" });
  assert.deepEqual(n.statusPill("ACCEPTED", "RENTER"), { label: "Chủ nhà đã chấp nhận", tone: "success" });
  assert.deepEqual(n.statusPill("AUTO_REJECTED", "OWNER"), { label: "Tự động từ chối", tone: "danger" });
  assert.deepEqual(n.statusPill("CANCELLED_BY_RENTER", "OWNER"), { label: "Khách đã hủy", tone: "neutral" });
  assert.deepEqual(n.statusPill("CANCELLED_BY_RENTER", "RENTER"), { label: "Bạn đã hủy", tone: "neutral" });
  assert.deepEqual(n.statusPill("???", "OWNER"), { label: "???", tone: "neutral" });
  assert.deepEqual(n.statusesForTab("PENDING"), ["PENDING"]);
  assert.deepEqual(n.statusesForTab("REJECTED"), ["REJECTED", "AUTO_REJECTED"]);
  assert.deepEqual(n.statusesForTab("CLOSED"), ["EXPIRED", "CANCELLED_BY_RENTER"]);
  assert.equal(n.tabForStatus("AUTO_REJECTED"), "REJECTED");
  assert.equal(n.tabForStatus("EXPIRED"), "CLOSED");
  assert.equal(n.tabForStatus("???"), null);
  assert.deepEqual(n.NEGOTIATION_TABS.map((t) => t.label), ["Đang chờ", "Đã chấp nhận", "Đã từ chối", "Hết hạn / Đã hủy"]);
});

test("deadline and dates use Vietnam time", () => {
  const now = Date.parse("2026-11-30T17:00:00Z");
  assert.equal(n.formatDateTime("2026-12-03T16:59:00Z"), "23:59, 03/12/2026");
  assert.deepEqual(n.formatDeadline("2026-12-03T16:59:00Z", now), { text: "Hết hạn 23:59, 03/12/2026", left: "Còn 2 ngày 23 giờ" });
  assert.deepEqual(n.formatDeadline("2026-11-30T16:00:00Z", now), { text: "Hết hạn 23:00, 30/11/2026", left: "Đã hết hạn" });
  assert.deepEqual(n.formatDeadline(null, now), { text: "", left: "" });
});

test("price delta, comparison and quick proposals", () => {
  assert.equal(n.formatMillion(14_800_000), "14,8 triệu");
  assert.equal(n.formatMillion(13_000_000), "13 triệu");
  assert.equal(n.formatMillion(12_350_000), "12,35 triệu");
  assert.deepEqual(n.priceDelta(14_800_000, 13_000_000), { amount: 1_800_000, percent: 12, text: "−1,8 triệu · −12%" });
  assert.deepEqual(n.priceDelta(10_000_000, 11_000_000), { amount: 0, percent: 0, text: "" });
  assert.equal(n.priceComparisonText(14_800_000, 13_000_000), "Giá tin 14,8 triệu → Đề xuất 13 triệu/tháng");
  assert.equal(n.quickProposal(14_800_000, 5), 14_100_000);
  assert.equal(n.quickProposal(14_800_000, 10), 13_300_000);
  assert.equal(n.quickProposal(14_800_000, 15), 12_600_000);
  assert.equal(n.quickProposal(150_000, 5), 105_000); // rounds to 100.000, clamped up to the 70% floor
  assert.equal(n.quickProposal(0, 5), null);
});

test("initials and accept confirmation lines", () => {
  assert.equal(n.initials("Nguyễn Văn An"), "NA");
  assert.equal(n.initials("  an "), "A");
  assert.equal(n.initials(null), "");
  assert.deepEqual(n.acceptConfirmLines(14_800_000, 13_000_000, 2), [
    "Giá tin sẽ đổi từ 14.800.000 ₫ thành 13.000.000 ₫/tháng.",
    "2 đề xuất khác đang chờ cho tin này sẽ tự động bị từ chối kèm lý do.",
  ]);
  assert.deepEqual(n.acceptConfirmLines(14_800_000, 13_000_000, 0), ["Giá tin sẽ đổi từ 14.800.000 ₫ thành 13.000.000 ₫/tháng."]);
  assert.deepEqual(n.acceptConfirmLines(14_800_000, 13_000_000, null), [
    "Giá tin sẽ đổi từ 14.800.000 ₫ thành 13.000.000 ₫/tháng.",
    "Các đề xuất khác đang chờ cho tin này (nếu có) sẽ tự động bị từ chối kèm lý do.",
  ]);
});
