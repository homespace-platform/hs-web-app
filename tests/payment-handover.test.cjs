/* eslint-disable @typescript-eslint/no-require-imports -- project TS test loader. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { loadTs } = require("./helpers/ts-loader.cjs");
const { handoverSchema, handoverAllowed, sameHandover } = loadTs("validation/payment-handover.ts");
const { default: Action, PaymentMethodInfo } = require("./helpers/payment-handover.cjs");

const row = { id: "pay", payerId: "tenant", payeeId: "owner", totalAmount: 8000000,
  direction: "TENANT_TO_LANDLORD", status: "AWAITING_TRANSFER", canReportCash: true };
const render = (payment, payer) => renderToStaticMarkup(React.createElement(Action, { payment, payer }));

test("cash payer and direct payee actions are separate in both directions", () => {
  for (const payment of [row, { ...row, direction: "LANDLORD_TO_TENANT", payerId: "owner", payeeId: "tenant" }]) {
    assert.match(render(payment, true), /Tiền mặt/);
    assert.equal(render(payment, false), "");
    const payee = { ...payment, canReportCash: false, canConfirmDirect: true };
    assert.match(render(payee, false), /Tôi đã nhận đủ tiền/);
    assert.equal(render(payee, true), "");
    for (const status of ["CONFIRMED", "TRANSFER_REPORTED", "CANCELLED", "EXPIRED"]) {
      assert.equal(render({ ...payment, status }, true), "");
      assert.equal(render({ ...payee, status }, false), "");
    }
  }
});

test("stale amounts, changed parties, revoked actions and legacy responses cannot submit", () => {
  assert.equal(sameHandover(row, row, true), true);
  for (const patch of [{ id: "other" }, { payerId: "other" }, { payeeId: "other" }, { totalAmount: 1 },
    { paymentBlocked: true }, { rejectedAt: "2026-11-25T08:00:00Z" }, { canReportCash: false }, { canReportCash: undefined }, { status: "REJECTED" }]) {
    assert.equal(sameHandover(row, { ...row, ...patch }, true), false);
  }
  assert.equal(handoverAllowed({ ...row, totalAmount: 0 }, true), false);
});

test("root lease controls use only granted actions and request meter starts for the landlord", () => {
  let current;
  const Management = loadTs("components/contract/page/LeaseManagement.tsx", {
    "./usePolledRead": { usePolledRead: () => ({ data: current }) },
    "@/components/common/ActionDialog": { useActionDialog: () => ({}) },
    "@/components/ui/button": { Button: "button" },
  }).default;
  function screen(actions, landlord, extra = {}) {
    current = { status: "PAUSED_INACTIVITY", revision: 4, actions, ...extra };
    return renderToStaticMarkup(React.createElement(Management, { id: "root", actorId: "party", landlord }));
  }
  const meters = { needsElectricityStart: true, needsWaterStart: true };
  const owner = screen(["APPROVE_RESUME", "DECLINE_RESUME"], true, meters);
  assert.match(owner, /Chỉ số điện đầu kỳ/);
  assert.match(owner, /Chỉ số nước đầu kỳ/);
  assert.match(owner, /Đồng ý bật lại/);
  assert.doesNotMatch(owner, /Chấm dứt hợp đồng ngay/);
  assert.doesNotMatch(screen(["REQUEST_RESUME"], false, meters), /Chỉ số/);
  const choice = screen(["TERMINATE", "CONTINUE_LEASE"], true, { complaintId: "case", winner: "LANDLORD", winnerChoiceDueAt: "2026-11-25T08:00:00Z" });
  assert.match(choice, /Chấm dứt hợp đồng ngay/);
  assert.match(choice, /7 ngày, hợp đồng tự động tiếp tục/);
});

test("late reviews specify how the payee received money and reopening never declares payment", async () => {
  const calls = [];
  const service = loadTs("services/rental-onboarding.service.ts", { "@/lib/axios-client": { put: async (...args) => {
    calls.push(args); return { data: { result: {} } };
  } } }).rentalOnboardingService;
  for (const method of ["CASH", "BANK_TRANSFER"]) {
    await service.review("rent", "pay", true, "Đã kiểm tra và nhận đủ", method);
    assert.deepEqual(calls.at(-1)[1], { received: true, reason: "Đã kiểm tra và nhận đủ", paymentMethod: method });
  }
  await service.review("rent", "pay", false, "Mở lại thanh toán");
  assert.equal(calls.at(-1)[1].paymentMethod, undefined);
});

test("cash needs explicit acknowledgment and a valid time, no mandatory attachment", () => {
  const form = { paymentMethod: "CASH", acknowledged: true, handedAt: "2025-03-01T13:45", note: "" };
  assert.equal(handoverSchema.safeParse(form).success, true);
  for (const patch of [{ acknowledged: false }, { paymentMethod: undefined }, { handedAt: "invalid" },
    { handedAt: "2999-01-01T00:00" }, { note: "x".repeat(501) }]) {
    assert.equal(handoverSchema.safeParse({ ...form, ...patch }).success, false);
  }
  const payment = { ...row, status: "CONFIRMED", paymentMethod: "CASH", note: "Bàn giao tại nhà" };
  assert.match(renderToStaticMarkup(React.createElement(PaymentMethodInfo, { payment })), /Tiền mặt.*Bàn giao tại nhà/);
});

test("the API sends the exact method, amount and complaint for the authorized decision", async () => {
  const calls = [];
  const overrides = { "@/lib/axios-client": { post: async (...args) => {
    calls.push(args); return { data: { result: row } };
  } } };
  const service = loadTs("services/payment-request.service.ts", overrides).default;
  const management = loadTs("services/contract-management.service.ts", overrides).contractManagementService;
  const payload = { expectedAmount: row.totalAmount, handedAt: "2025-03-01T05:45:00Z" };
  await service.reportCash("pay", payload);
  await service.confirmDirect("pay", { ...payload, paymentMethod: "BANK_TRANSFER" });
  const expectedPayerReportedAt = "2026-11-25T08:00:00.234567Z";
  await service.confirmReceipt("pay", expectedPayerReportedAt);
  await service.rejectReceipt("pay", { reason: "Chưa nhận tiền" }, expectedPayerReportedAt);
  await management.act("lease", "TERMINATE", { revision: 3, complaintId: "case" });
  assert.deepEqual(calls, [
    ["/api/v1/payment-requests/pay/report-cash", payload],
    ["/api/v1/payment-requests/pay/confirm-direct", { ...payload, paymentMethod: "BANK_TRANSFER" }],
    ["/api/v1/payment-requests/pay/confirm-receipt", undefined, { params: { expectedPayerReportedAt } }],
    ["/api/v1/payment-requests/pay/reject-receipt", { reason: "Chưa nhận tiền" }, { params: { expectedPayerReportedAt } }],
    ["/api/v1/contracts/lease/management/TERMINATE", { revision: 3, complaintId: "case" }],
  ]);
  await assert.rejects(service.reportTransfer("pay", { proofStorageId: "new-proof" }), /chưa được ghi nhận/);
  await assert.rejects(service.reportTransfer("pay", { evidenceUploadSessionId: "session" }, "proof-mobile"), /chưa được ghi nhận/);
});
