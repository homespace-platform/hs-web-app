/* eslint-disable @typescript-eslint/no-require-imports -- Node regression tests execute the real TypeScript with isolated dependencies. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const lifecycleSource = fs.readFileSync(path.join(__dirname, "../components/contract/detail/ContractLifecyclePanel.tsx"), "utf8");
const paymentSource = fs.readFileSync(path.join(__dirname, "../components/contract/detail/SettlementPaymentPanel.tsx"), "utf8");
let fixture = null, stateIndex = 0, agreementMatcher;
const mockReact = { ...React, useState(initial) {
  const value = stateIndex++ === 0 && fixture ? fixture : initial;
  return React.useState(value);
} };
function load(source, lifecycle, namespace = false) {
  const compiled = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const mod = { exports: {} };
  const imports = name => name === "@/components/common/PolicyDialog" ? { PolicyNotice: ({ summary, children, text }) => require("react").createElement("div", null, summary, children, text), PolicyConsent: () => null }
    : name === "react" ? (lifecycle ? mockReact : React)
    : name === "@/components/common/SmartCaVideoGuide" ? require("./helpers/ts-loader.cjs").loadTs("components/common/SmartCaVideoGuide.tsx")
    : name === "next/link" ? { default: ({ children, ...props }) => React.createElement("a", props, children) }
    : name === "next/image" ? { default: ({ unoptimized, ...props }) => React.createElement("img", props) }
    : name === "@/components/payment/TransactionSafetyNotice" ? require("./helpers/transaction-safety.cjs")
    : name === "@/components/payment/PaymentHandover" ? require("./helpers/payment-handover.cjs")
    : name === "./SettlementPaymentPanel" ? { default: () => null }
    : ["@/components/payment/PaymentReceiptActions"].includes(name) ? { default: () => null }
    : ["@/components/complaint/ComplaintPanel","@/components/rental-request/RentalWorkflowPanel"].includes(name) ? { default: () => React.createElement("div", null, "CONTRACT_ONLY_WORKFLOW") }
    : name === "@/components/payment/DepositLedgerSummary" ? { default: load(fs.readFileSync(path.join(__dirname, "../components/payment/DepositLedgerSummary.tsx"), "utf8"), false) }
    : name === "./MeterReading" ? MeterComponents
    : name === "@/components/ui/vnd-money-input" ? { default: ({label, value}) => React.createElement("input", {"aria-label":label, value:value ?? "", readOnly:true}) }
    : name === "@/components/common/EvidencePreview" ? { useEvidencePreview: () => ({open:()=>{},preview:null}) } : name === "@/components/common/ActionDialog" ? { useActionDialog: () => ({ confirm: async () => true, askReason: async () => "lý do", dialog: null }) }
    : name === "@/lib/rental-labels" ? load(fs.readFileSync(path.join(__dirname, "../lib/rental-labels.ts"), "utf8"), false, true)
    : name === "@/lib/invoice-status" ? load(fs.readFileSync(path.join(__dirname, "../lib/invoice-status.ts"), "utf8"), false, true)
    : name.startsWith("@/services/") ? { contractLifecycleService: {}, default: {} }
    : name === "@/hooks/usePermission" ? { useFeatureGate: () => ({ allowed: true, title: undefined, guard: () => true }) }
    : name === "@/lib/permissions" ? { PERMISSIONS: new Proxy({}, { get: (_, key) => key }) }
    : name === "@/utils/apiError" ? { getApiErrorMessage: () => "test error" }
    : name === "@/lib/payment-module" ? { paymentModulePath: (id, section) => `/dashboard/payments-for/${id}?section=${section}` }
    : name === "@/lib/contract-routes" ? { contractDetailPath: (role, id) => `/dashboard/${role}/contracts/${id}`, invoiceDetailPath: id => `/dashboard/invoices/${id}` }
    : name === "@/hooks/useAgreementChangeSync" ? { useNotificationChangeSync(matches) { agreementMatcher = id => matches({ type: "agreement-changed", agreementId: id }); } }
    : require(name);
  vm.runInThisContext(`(function(require,module,exports){${compiled}\n})`)(imports, mod, mod.exports);
  return namespace ? mod.exports : mod.exports.default;
}
const MeterComponents = load(fs.readFileSync(path.join(__dirname, "../components/contract/detail/MeterReading.tsx"), "utf8"), false, true);
const Lifecycle = load(lifecycleSource, true), Payment = load(paymentSource, false);
const signingSource = fs.readFileSync(path.join(__dirname, "../components/contract/detail/SmartCaSignaturePanel.tsx"), "utf8");
const Signing = load(signingSource, false);
const base = { endExclusive: "2027-01-12", canRequestRenewal: false, canProposeClosure: false, heldDeposit: 20000000,
  billing: { allPaid: true, canIssueSupplement: false, bills: [] },
  renewals: [], renewalOpensAt: "2026-12-12T17:00:00Z", renewalSignBy: "2027-01-10T17:00:00Z" };
function renderLifecycle(data, isLandlord, mode = "all") {
  fixture = { ...base, ...data }; stateIndex = 0;
  return renderToStaticMarkup(React.createElement(Lifecycle, { contractId: "root", isLandlord, mode }));
}
function renderPayment(status, isLandlord, direction = "LANDLORD_TO_TENANT", type) {
  return renderToStaticMarkup(React.createElement(Payment, { isLandlord, refresh: async () => {}, payment: {
    id: "refund", totalAmount: 20000000, status, direction, type, evidences: [], qrImageUrl: "https://vietqr.test/refund",
    payeeBankAccountSnapshot: { bankName: "VCB", accountNumber: "1234", accountHolderName: "TENANT" },
  } }));
}

test("lifecycle recovery accepts generic or matching root and known child signals only", () => {
  renderLifecycle({ renewals: [{ id: "renewal", agreementContractId: "renewal-child" }] }, false);
  assert.equal(agreementMatcher(), true);
  assert.equal(agreementMatcher("root"), true);
  assert.equal(agreementMatcher("renewal-child"), true);
  assert.equal(agreementMatcher("foreign-root"), false);
});
test("renewal action and signing links respect party and server state", () => {
  assert.match(renderLifecycle({ canRequestRenewal: true }, false), /Gửi yêu cầu gia hạn/);
  const r = { id: "renewal", months: 3, status: "REQUESTED", note: "Tiếp tục thuê", startsOn: "2027-01-12", endExclusive: "2027-04-12" };
  assert.match(renderLifecycle({ renewals: [r] }, true), /Duyệt &amp; tạo văn bản/);
  assert.doesNotMatch(renderLifecycle({ renewals: [r] }, false), /Duyệt &amp; tạo văn bản/);
  assert.doesNotMatch(renderLifecycle({ renewals: [{ ...r, status: "APPROVED", agreementContractId: "child", agreementStatus: "DRAFT" }] }, false), /Mở văn bản gia hạn/);
  assert.match(renderLifecycle({ renewals: [{ ...r, status: "APPROVED", agreementContractId: "child", agreementStatus: "TENANT_SIGNATURE_PENDING" }] }, false), /target="_blank"/);
});

test("separate payment module preserves settlement consent and hides contract renewal actions", () => {
  const data = { canRequestRenewal: true, closure: { status: "PROPOSED", proposalVersion: 1, refundAmount: 20000000 },
    renewals: [{ id: "renewal", months: 3, status: "APPROVED", agreementContractId: "child", agreementStatus: "TENANT_SIGNATURE_PENDING" }] };
  const settlement = renderLifecycle(data, false, "settlement");
  assert.match(settlement, /Đồng ý quyết toán/);assert.doesNotMatch(settlement, /Gửi yêu cầu gia hạn|Mở văn bản gia hạn/);
  const renewal = renderLifecycle(data, false, "renewal");
  assert.match(renewal, /Gửi yêu cầu gia hạn/);assert.doesNotMatch(renewal, /Đồng ý quyết toán|Bàn giao &amp; tiền cọc/);
});

test("deposit settlement omits contract workflows and links complaint decisions to the complaint page, which works for EXPIRED/CLOSED too", () => {
  const closure = { status: "PROPOSED", proposalVersion: 1, refundAmount: 20000000, complaintCaseId: "complaint" };
  for (const isLandlord of [true, false]) {
    const html = renderLifecycle({ rentalRequestId: "rental", closure }, isLandlord, "settlement");
    assert.doesNotMatch(html, /CONTRACT_ONLY_WORKFLOW/);
    assert.match(html, /href="\/dashboard\/complaints\?requestId=rental&amp;complaintId=complaint"/);
    assert.doesNotMatch(html, /\/contracts\/root/);
  }
});

test("paid early-exit settlement accepts handover in the proposal without sending users to another workflow", () => {
  const closure={status:"WAITING_HANDOVER",proposalVersion:0};
  for(const isLandlord of [true,false]) {
    const html=renderLifecycle({closure,earlyReturnPending:true,canProposeClosure:isLandlord},isLandlord,"settlement");
    assert.match(html,/Xác nhận bàn giao cùng đề xuất quyết toán/);
    assert.doesNotMatch(html,/#workflow-early-exit|Mở bước xác nhận bàn giao/);
    if(isLandlord)assert.match(html,/Gửi đề xuất quyết toán/);else assert.doesNotMatch(html,/Gửi đề xuất quyết toán/);
  }
  const ready=renderLifecycle({closure,earlyReturnPending:false,canProposeClosure:true},true,"settlement");
  assert.match(ready,/Gửi đề xuất quyết toán/);assert.doesNotMatch(ready,/Mở bước xác nhận bàn giao/);
});

test("renewal disabled before server opening date, enabled for tenant only, cutoff explained", () => {
  assert.match(renderLifecycle({ serverNow: "2027-09-12T16:59:59Z", renewalOpensAt: "2027-09-12T17:00:00Z" }, false), /Mở yêu cầu từ/);
  assert.match(renderLifecycle({ serverNow: "2027-09-12T17:00:00Z", canRequestRenewal: true }, false), /Gửi yêu cầu gia hạn/);
  assert.doesNotMatch(renderLifecycle({ canRequestRenewal: true }, true), /Gửi yêu cầu gia hạn/);
  assert.match(renderLifecycle({ serverNow: "2027-01-11T17:00:00Z" }, false), /Đã hết thời gian yêu cầu\/ký gia hạn/);
});
test("only tenant consents to a versioned proposal; consent is not receipt", () => {
  const closure = { status: "PROPOSED", proposalVersion: 2, refundAmount: 20000000, balanceAmount: 0, note: "Không khấu trừ" };
  assert.match(renderLifecycle({ closure }, false), /Đồng ý quyết toán/);
  assert.match(renderLifecycle({ closure }, false), /Đây chưa phải xác nhận đã nhận tiền hoàn/);
  assert.doesNotMatch(renderLifecycle({ closure }, true), /Đồng ý quyết toán/);
  assert.match(lifecycleSource, /consent !== proposalKey/);
  assert.match(lifecycleSource, /data\?\.closure\?\.proposalVersion/);
  assert.match(lifecycleSource, /mutex\.current = true/);
});
test("zero held deposit skips refund instructions while retaining final bills and bilateral settlement",()=>{
  const closure={status:"PROPOSED",proposalVersion:1,refundAmount:0,balanceAmount:0,deductions:[]};
  const owner=renderLifecycle({heldDeposit:0,closure,canProposeClosure:true},true,"settlement");
  assert.match(owner,/Không có tiền cọc cần hoàn/);assert.match(owner,/xác nhận trả nhà/);assert.match(owner,/bỏ qua chuyển khoản hoàn cọc/);
  assert.match(owner,/Gửi đề xuất quyết toán/);assert.match(owner,/Thêm khoản phải trả/);
  assert.doesNotMatch(owner,/đề xuất hoàn nguyên cọc|Đề xuất hoàn cọc|chưa tạo QR hoàn cọc/);
  const tenant=renderLifecycle({heldDeposit:0,closure},false,"settlement");
  assert.match(tenant,/Đồng ý quyết toán/);assert.match(tenant,/Hồ sơ không phát sinh chuyển khoản hoàn cọc/);
  assert.doesNotMatch(tenant,/Đây chưa phải xác nhận đã nhận tiền hoàn/);
  const unpaid=renderLifecycle({heldDeposit:0,closure:{status:"WAITING_HANDOVER",proposalVersion:0},billing:{allPaid:false,canIssueSupplement:false,bills:[]}},true,"settlement");
  assert.match(unpaid,/Chưa hoàn tất hóa đơn/);assert.doesNotMatch(unpaid,/Gửi đề xuất quyết toán/);
});
test("zero-deposit completion says no refund transfer without pretending money was returned",()=>{
  const html=renderLifecycle({heldDeposit:0,closure:{status:"CLOSED",proposalVersion:1,refundAmount:0,balanceAmount:0}},false,"settlement");
  assert.match(html,/Đã kết thúc hợp đồng/);assert.match(html,/không phát sinh chuyển khoản hoàn cọc/);
  assert.doesNotMatch(html,/Đã hoàn 0|Đã xác nhận hoàn cọc|Đồng ý quyết toán/);
  const outstanding=renderLifecycle({heldDeposit:0,closure:{status:"BALANCE_PENDING",proposalVersion:1,refundAmount:0,balanceAmount:100000}},false,"settlement");
  assert.match(outstanding,/Chờ thanh toán khoản còn thiếu/);assert.doesNotMatch(outstanding,/Đã kết thúc hợp đồng/);
});
test("actual refund stays visible even if the current held balance becomes zero",()=>{
  const html=renderLifecycle({heldDeposit:0,refundPayment:{id:"actual-refund",totalAmount:3000000},closure:{status:"CLOSED",proposalVersion:1,refundAmount:3000000,balanceAmount:0}},false,"settlement");
  assert.match(html,/Đã hoàn 3\.000\.000/);assert.doesNotMatch(html,/không phát sinh chuyển khoản hoàn cọc/);
  assert.doesNotMatch(renderLifecycle({heldDeposit:null},false,"settlement"),/Không có tiền cọc cần hoàn/);
});
test("zero-deposit ledger is an exemption, while later received money retains its history",()=>{
  const ledger={status:"HELD",originalAmount:0,heldAmount:0,retainedAmount:0,refundableAmount:0,confirmedReceivedAmount:0,confirmedRefundedAmount:0};
  const html=renderLifecycle({heldDeposit:0,deposit:ledger},false,"settlement");
  assert.match(html,/Không đặt cọc/);assert.match(html,/không phải chứng từ đã chuyển hoặc hoàn tiền/);assert.doesNotMatch(html,/Đang giữ cọc/);
  const adjusted=renderLifecycle({heldDeposit:3000000,deposit:{...ledger,heldAmount:3000000,confirmedReceivedAmount:3000000}},false,"settlement");
  assert.match(adjusted,/3\.000\.000/);assert.doesNotMatch(adjusted,/Không đặt cọc/);
});
test("settlement can hide the deposit ledger when the page already shows it", () => {
  const ledger = { status: "HELD", originalAmount: 5, heldAmount: 5, retainedAmount: 0, refundableAmount: 5, confirmedReceivedAmount: 5, confirmedRefundedAmount: 0 };
  fixture = { ...base, deposit: ledger }; stateIndex = 0;
  assert.match(renderToStaticMarkup(React.createElement(Lifecycle, { contractId: "root", isLandlord: false, mode: "settlement" })), /aria-label="Sổ cọc"/);
  fixture = { ...base, deposit: ledger }; stateIndex = 0;
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(Lifecycle, { contractId: "root", isLandlord: false, mode: "settlement", showLedger: false })), /aria-label="Sổ cọc"/);
});
test("refund QR belongs to landlord while actual receipt belongs to tenant", () => {
  assert.match(renderPayment("AWAITING_TRANSFER", true), /Tôi đã chuyển khoản/);
  assert.doesNotMatch(renderPayment("AWAITING_TRANSFER", false), /Tôi đã chuyển khoản/);
  assert.match(renderPayment("TRANSFER_REPORTED", false), /Xác nhận đã nhận tiền/);
  assert.doesNotMatch(renderPayment("TRANSFER_REPORTED", true), /Xác nhận đã nhận tiền/);
});
test("balance settlement reverses roles and overdue obligation stays payable", () => {
  assert.match(renderPayment("OVERDUE", false, "TENANT_TO_LANDLORD"), /Tôi đã chuyển khoản/);
  assert.match(renderPayment("TRANSFER_REPORTED", true, "TENANT_TO_LANDLORD"), /Xác nhận đã nhận tiền/);
  assert.doesNotMatch(renderPayment("CONFIRMED", true), /Tôi đã chuyển khoản/);
  assert.match(paymentSource, /expectedAmount: payment.totalAmount/);
  assert.match(paymentSource, /useActionDialog/);assert.doesNotMatch(paymentSource, /window\.confirm/);
});
test("deposit adjustment distinguishes top-up and partial refund with correct receipt roles", () => {
  assert.match(renderPayment("AWAITING_TRANSFER",false,"TENANT_TO_LANDLORD","DEPOSIT_ADJUSTMENT"),/Bổ sung cọc|Tôi đã chuyển khoản/);
  assert.match(renderPayment("TRANSFER_REPORTED",true,"TENANT_TO_LANDLORD","DEPOSIT_ADJUSTMENT"),/Xác nhận đã nhận tiền/);
  assert.match(renderPayment("AWAITING_TRANSFER",true,"LANDLORD_TO_TENANT","DEPOSIT_ADJUSTMENT"),/Hoàn chênh lệch cọc/);
  assert.match(renderPayment("TRANSFER_REPORTED",false,"LANDLORD_TO_TENANT","DEPOSIT_ADJUSTMENT"),/Xác nhận đã nhận tiền/);
});
test("unpaid final bills show payment step and hide deposit proposal; only owner can issue supplement", () => {
  const closure = { status: "WAITING_HANDOVER", proposalVersion: 0 };
  const billing = { allPaid: false, canIssueSupplement: true, bills: [{ id: "final", periodIndex: 2, status: "UNPAID", totalAmount: 255000, paymentStatus: "TRANSFER_REPORTED" }] };
  const html = renderLifecycle({ closure, billing }, true);
  assert.match(html, /Bước 1 · Hoàn tất hóa đơn kỳ cuối/);
  assert.match(html, /Đã báo thanh toán · Chờ chủ nhà xác nhận/);
  assert.match(html, /Bước quyết toán\/hoàn cọc đang khóa/);
  assert.doesNotMatch(html, /Gửi đề xuất quyết toán/);
  assert.match(html, /Phát hành hóa đơn bổ sung kỳ cuối/);
  assert.doesNotMatch(renderLifecycle({ closure, billing: { ...billing, canIssueSupplement: false } }, false), /Phát hành hóa đơn bổ sung kỳ cuối/);
});
test("deposit proposal contains no utility input or deduction, preserves explicit billing-first gate", () => {
  const html = renderLifecycle({ closure: { status: "WAITING_HANDOVER", proposalVersion: 0 }, canProposeClosure: true }, true);
  assert.match(html, /Bước 2 · Lập đề xuất quyết toán cọc/);
  assert.doesNotMatch(html, /Điện bàn giao cuối|Nước bàn giao cuối/);
  assert.match(lifecycleSource, /!data.billing.allPaid/);
  assert.match(lifecycleSource, /crypto.randomUUID/);
  assert.match(lifecycleSource, /api.propose\(contractId, \{ otherDeduction/);
});

test("paid final bills collapse and supplemental invoice remains a closed optional exception", () => {
  const html = renderLifecycle({ closure: { status: "WAITING_HANDOVER", proposalVersion: 0 }, canProposeClosure: true,
    billing: { allPaid: true, canIssueSupplement: true, bills: [] } }, true);
  assert.match(html, /Đã hoàn tất ✓ — xem chi tiết/);
  assert.match(html, /Ngoại lệ · Bổ sung chi phí chưa thu \(không bắt buộc\)/);
  assert.doesNotMatch(html, /<details open/);
  assert.match(html, /Không có khoản khấu trừ: đề xuất hoàn nguyên cọc/);
  assert.match(html, /Thêm khoản khấu trừ/);
  assert.match(html, /Hoàn cho người thuê dự kiến/);
  assert.match(lifecycleSource, /expectedProposalVersion:/);
});

test("tenant sees itemized proposal and reasoned objection without forced acceptance", () => {
  const closure = { status: "PROPOSED", proposalVersion: 1, refundAmount: 19900000,
    deductions: [{ description: "Vỡ kính cửa", amount: 100000, evidenceIds: ["private-photo"] }] };
  const html = renderLifecycle({ closure }, false);
  assert.match(html, /Vỡ kính cửa/); assert.match(html, /100.000 đ/);
  assert.match(html, /Xem minh chứng 1/); assert.doesNotMatch(html, /href="private-photo"/);
  assert.match(html, /Lý do khiếu nại quyết toán/); assert.match(html, /Minh chứng khiếu nại/);
  assert.match(html, /không coi im lặng là đồng ý/);
  assert.doesNotMatch(renderLifecycle({ closure }, true), /Lý do khiếu nại quyết toán/);
});

test("dispute reason history and overdue attention are visible without payment assumption", () => {
  const closure = { status: "DISPUTED", proposalVersion: 1, respondBy: "2027-01-16T03:00:00Z", responseOverdueAt: "2027-01-16T03:00:00Z",
    history: [{ type: "DISPUTED", proposalVersion: 1, at: "2027-01-14T03:00:00Z", note: "Kính đã vỡ trước bàn giao", evidenceIds: ["proof"], deductions: [] }] };
  const html = renderLifecycle({ closure }, true);
  assert.match(html, /Chủ nhà cần phản hồi đối soát/); assert.match(html, /Đã quá hạn phản hồi/);
  assert.match(html, /Kính đã vỡ trước bàn giao/); assert.match(html, /Lịch sử quyết toán/);
  assert.match(html, /chưa tạo QR hoàn cọc/); assert.doesNotMatch(html, /Đồng ý quyết toán/);
  assert.match(renderLifecycle({ serverNow: "2027-01-31T03:00:00Z", closure: { status: "REFUND_PENDING", proposalVersion: 1,
    refundDueAt: "2027-01-29T03:00:00Z" } }, false), /Đã quá hạn chuyển tiền quyết toán/);
});
test("expired and closed contract no longer displays misleading signature wait", () => {
  for (const status of ["EXPIRED", "CLOSED"]) {
    const html = renderToStaticMarkup(React.createElement(Signing, { contract: { id: "root", status },
      state: { smartCaEnabled: true, activeRequest: null }, isLandlord: true, isTenant: false, hasReadyPdf: true, onUpdated: async () => {} }));
    assert.doesNotMatch(html, /đang chờ bên còn lại hoàn tất bước ký số/);
    assert.match(html, status === "EXPIRED" ? /hóa đơn, bàn giao và hoàn cọc/ : /hoàn tất quyết toán/);
  }
});
test("supplement form shows latest billed meter values even when bill order is unsorted", () => {
  const billing = { allPaid: true, canIssueSupplement: true, bills: [
    { id: "earlier", periodIndex: 1, status: "PAID", totalAmount: 0, electricityEnd: 1400, waterEnd: 150 },
    { id: "supplement", periodIndex: 3, finalCostSupplement: true, status: "PAID", totalAmount: 0, electricityEnd: 1600, waterEnd: 220 },
    { id: "final", periodIndex: 2, status: "PAID", totalAmount: 0, electricityEnd: 1500, waterEnd: 200 },
  ] };
  const html = renderLifecycle({ billing, closure: { status: "WAITING_HANDOVER", proposalVersion: 0 } }, true);
  assert.match(html, /Chỉ số điện đã tính trên hóa đơn \(kWh\)/);
  assert.match(html, /Chỉ số nước đã tính trên hóa đơn \(m³\)/);
  assert.match(html, /min="1600"/); assert.match(html, /min="220"/);
  assert.match(html, /1\.600<\/p>/); assert.match(html, />220<\/p>/);
  assert.doesNotMatch(html, /min="1400"|min="1500"/);
  assert.deepEqual(billing.bills.map(b => b.id), ["earlier", "supplement", "final"]);
});

test("renewal retry follows server permission and keeps rejected/expired history visible",()=>{
  const renewals=[{id:"old",months:3,status:"REJECTED",startsOn:base.endExclusive,endExclusive:"2027-04-12",requestedAt:"2026-12-13T03:00:00Z",decidedAt:"2026-12-14T03:00:00Z",note:"Đề nghị ba tháng trước đó"}];
  const html=renderLifecycle({canRequestRenewal:true,renewals},false,"renewal");
  assert.match(html,/Gửi yêu cầu gia hạn/);assert.match(html,/Bạn có thể gửi đề nghị mới/);
  assert.match(html,/Chủ nhà từ chối/);assert.match(html,/Đề nghị ba tháng trước đó/);assert.match(html,/Chủ nhà phản hồi lúc/);
  assert.doesNotMatch(renderLifecycle({canRequestRenewal:false,renewals},false,"renewal"),/>Gửi yêu cầu gia hạn</);
  assert.doesNotMatch(renderLifecycle({canRequestRenewal:false,renewals},true,"renewal"),/>Gửi yêu cầu gia hạn</);
});

test("absent deposit ledger never displays zero held or permits a settlement proposal",()=>{
  const html=renderLifecycle({heldDeposit:null,deposit:null,canProposeClosure:false,closure:{status:"WAITING_HANDOVER",proposalVersion:0}},true,"settlement");
  assert.match(html,/Chưa có sổ cọc để đối chiếu/);assert.match(html,/Cọc đang giữ:.*Chưa có dữ liệu/);
  assert.doesNotMatch(html,/>Gửi đề xuất quyết toán</);
});
