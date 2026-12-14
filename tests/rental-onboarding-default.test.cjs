/* eslint-disable @typescript-eslint/no-require-imports -- Node regression tests execute the real TypeScript with isolated dependencies. */
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),ts=require("typescript");
const {loadTs}=require("./helpers/ts-loader.cjs");
const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
let snapshot,index;
const testReact={...React,useState(initial){return React.useState(index++===0?snapshot:initial);}};
const source=fs.readFileSync(path.join(__dirname,"../components/rental-request/RentalOnboardingPanel.tsx"),"utf8");
const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const mod={exports:{}};
vm.runInThisContext(`(function(require,module,exports){${output}\n})`)(name=>name==="@/components/payment/TransactionSafetyNotice"?require("./helpers/transaction-safety.cjs"):name === "@/components/common/EvidencePreview" ? { useEvidencePreview: () => ({open:()=>{},preview:null}) } : name==="@/components/common/ActionDialog"?{useActionDialog:()=>({confirm:async()=>false,askReason:async()=>null,dialog:null})}:name.startsWith("@/lib/")?loadTs("lib/"+name.slice(6)+".ts"):["./OnboardingStepper","./OnboardingPaymentCard","./EarlierStart"].includes(name)?loadTs("components/rental-request/"+name.slice(2)+".tsx",{"@/components/payment/PaymentHandover": require("./helpers/payment-handover.cjs")}):name==="react"?testReact:name==="@/components/common/PolicyDialog"?{ PolicyNotice: ({ summary, children, text }) => require("react").createElement("div", null, summary, children, text), PolicyConsent: () => null }:name==="./useRentalRequestSync"?{useRentalRequestSync:()=>{}}:name.startsWith("@/services/")?{rentalOnboardingService:{},default:{}}:name==="@/utils/apiError"?{getApiErrorMessage:()=>"error"}:["./RentalPaymentModal","./RentalWorkflowPanel","./DepositAgreementPanel","@/components/payment/PaymentReceiptActions","@/components/payment/DepositLedgerSummary","@/components/complaint/ComplaintPanel"].includes(name)?{default:()=>null}:require(name),mod,mod.exports);
function render(role,defaultCase={},stage="REQUIRES_REVIEW",extra={},props={}) {
  snapshot={stage,askerRole:role,serverNow:"2026-11-03T03:00:00Z",startsOn:"2026-11-01",endExclusive:"2027-02-01",payments:[],startChanges:[],history:[],canRequestCancellation:true,
    defaultCase:{eligibleKind:"FIRST_RENT",canComplete:false,...defaultCase},...extra};index=0;
  return renderToStaticMarkup(React.createElement(mod.exports.default,{rentalRequestId:"rental",...props}));
}

test("deposit workspace explains signed early termination and displays the replacement end for both parties",()=>{
  for(const role of ["LANDLORD","TENANT"]) {
    const html=render(role,{},"COMPLETED",{deposit:{},startsOn:"2026-11-17",endExclusive:"2026-12-17",originalEndExclusive:"2027-02-17",leaseTermSource:"EARLY_EXIT"});
    assert.match(html,/Kết thúc: <strong>17\/12\/2026<\/strong>/);
    assert.match(html,/Phụ lục chấm dứt sớm đã ký đủ hai bên/);
    assert.match(html,/Thời hạn cũ trên HĐ cọc đã được thay thế/);
    assert.match(html,/17\/02\/2027/);assert.match(html,/Không cần ký lại HĐ cọc/);
    assert.match(html,/tiền cọc tiếp tục được quản lý và quyết toán/);
  }
});

test("signed lease amendments and renewals show their end without claiming early termination",()=>{
  const html=render("TENANT",{},"COMPLETED",{deposit:{},endExclusive:"2027-05-01",originalEndExclusive:"2027-02-01",leaseTermSource:"SIGNED_ADJUSTMENT"});
  assert.match(html,/Kết thúc: <strong>01\/05\/2027<\/strong>/);
  assert.match(html,/Phụ lục \/ văn bản gia hạn đã ký đủ hai bên/);
  assert.doesNotMatch(html,/Phụ lục chấm dứt sớm đã ký/);
});

test("unchanged dates and legacy responses never invent an invalidated deposit term",()=>{
  const unchanged=render("TENANT",{},"COMPLETED",{deposit:{},originalEndExclusive:"2027-02-01",leaseTermSource:null});
  const legacy=render("TENANT",{},"COMPLETED",{deposit:{}});
  assert.doesNotMatch(unchanged,/Thời hạn cũ trên HĐ cọc đã được thay thế/);
  assert.doesNotMatch(legacy,/Thời hạn cũ trên HĐ cọc đã được thay thế/);
});

test("a tenant-only deposit signature still offers cancellation with a full refund",()=>{
  const html=render("TENANT",{},"WAITING_START",{depositAgreementTenantSigned:true,depositAgreementStatus:"LANDLORD_SIGNATURE_PENDING",canRequestCancellation:true});
  assert.match(html,/Đề nghị hủy và hoàn tiền/);assert.doesNotMatch(html,/tiền cọc không được hoàn/);
});
test("a fully signed deposit agreement warns that cancelling forfeits the deposit",()=>{
  const html=render("TENANT",{},"WAITING_START",{depositAgreementTenantSigned:true,depositAgreementStatus:"ACTIVE",canRequestCancellation:true});
  assert.match(html,/Đề nghị hủy \(mất cọc\)/);assert.match(html,/tiền cọc không được hoàn, chỉ hoàn tiền thuê tháng đầu nếu đã nhận/);
});
test("automatic default explains the deadline and does not ask the owner to finalize manually",()=>{
  const html=render("LANDLORD",{automatic:true,canComplete:true,notifiedAt:"2026-11-02T03:00:00Z"});
  assert.match(html,/Hệ thống tự xử lý khi hết hạn cuối/);assert.doesNotMatch(html,/Chốt giữ cọc &amp; hủy|Thông báo quá hạn trước khi xử lý cọc/);
});
test("completed unpaid-rent default shows the result without promising a refund or repeating the old warning",()=>{
  const message="Người thuê không thanh toán tháng đầu đúng hạn nên hồ sơ giữ phòng đã bị hủy. Chủ nhà giữ tiền cọc đã nhận. Không có tiền thuê cần hoàn.";
  const html=render("LANDLORD",{notifiedAt:"2026-11-09T00:01:00Z",respondBy:"2026-11-10T00:01:00Z",completedAt:"2026-11-10T00:01:01Z",reason:"Hết hạn sẽ tự chấm dứt HĐ cọc"},"CANCELLED_BY_SYSTEM",{message});
  assert.match(html,/Đã hủy giữ phòng · Chủ nhà giữ tiền cọc/);assert.match(html,/Không có tiền thuê cần hoàn/);
  assert.match(html,/Hạn cuối đã kết thúc:/);assert.match(html,/Đã hủy lúc:/);
  assert.doesNotMatch(html,/Tiền thuê đã nhận phải hoàn riêng|sẽ tự chấm dứt|Hạn phản hồi:/);
});
test("an open final notice never invents a received rent payment",()=>{
  const html=render("TENANT",{notifiedAt:"2026-11-09T00:01:00Z",respondBy:"2026-11-10T00:01:00Z",reason:"Người thuê chưa thanh toán tháng đầu."});
  assert.match(html,/Hạn cuối:/);assert.doesNotMatch(html,/Tiền thuê đã nhận phải hoàn riêng|Đã hủy lúc:/);
});
test("owner has notice first; retention is exposed only with server completion permission",()=>{
  assert.match(render("LANDLORD"),/Thông báo quá hạn trước khi xử lý cọc/);
  assert.doesNotMatch(render("LANDLORD"),/Chốt giữ cọc &amp; hủy/);
  assert.match(render("LANDLORD",{canComplete:true,notifiedAt:"2026-11-02T03:00:00Z"}),/Chốt giữ cọc &amp; hủy/);
});
test("tenant can respond and request mutual cancellation but never retain their own deposit",()=>{
  const html=render("TENANT",{canComplete:true,notifiedAt:"2026-11-02T03:00:00Z"});
  assert.match(html,/Phản hồi \/ Yêu cầu đối soát/);assert.match(html,/Đề nghị hủy và hoàn tiền/);
  assert.doesNotMatch(html,/Chốt giữ cọc &amp; hủy|Thông báo quá hạn trước khi xử lý cọc/);
});
test("disputed case explains reconciliation; closed or signed case does not pretend old notice is pending",()=>{
  const disputed=render("LANDLORD",{notifiedAt:"2026-11-02T03:00:00Z",disputedAt:"2026-11-03T00:00:00Z",eligibleKind:null});
  assert.match(disputed,/Chặn giữ cọc, cần đối soát/);assert.doesNotMatch(disputed,/Chốt giữ cọc &amp; hủy/);
  const closed=render("TENANT",{notifiedAt:"2026-11-02T03:00:00Z"},"CANCELLED_BY_RENTER");
  assert.match(closed,/Thông báo cũ không còn áp dụng/);assert.doesNotMatch(closed,/Phản hồi \/ Yêu cầu đối soát/);
});
test("zero-deposit progress skips signing and hides the exemption row instead of showing a bank receipt",()=>{
  for(const role of ["LANDLORD","TENANT"]) {
    const html=render(role,{eligibleKind:null,policyVersion:"RESERVATION_DEFAULT_V2"},"WAITING_START",{
      depositAgreementRequired:false,paymentOpensAt:"2026-11-10T17:00:00Z",payments:[
        {id:"exemption",type:"RESERVATION_DEPOSIT",totalAmount:0,status:"CONFIRMED",confirmedAt:"2026-11-03T00:00:00Z",transferReference:"ZERO-REFERENCE",lineItems:[]},
      ],
    });
    assert.match(html,/Bỏ qua hợp đồng cọc/);assert.match(html,/ký hợp đồng thuê/);
    assert.doesNotMatch(html,/ZERO-REFERENCE|Xác nhận:|Cọc đã nhận được giữ riêng|Tiền cọc giữ chỗ|Chốt giữ cọc/);
  }
});
test("exempt rentals keep first-rent payment and receipt actions visible",()=>{
  const payment={id:"rent",type:"INITIAL",totalAmount:5000000,status:"TRANSFER_REPORTED",direction:"TENANT_TO_LANDLORD",lineItems:[]};
  const owner=render("LANDLORD",{eligibleKind:null},"AWAITING_RENT_CONFIRMATION",{depositAgreementRequired:false,payments:[payment]});
  assert.match(owner,/Tiền thuê tháng đầu/);assert.match(owner,/5\.000\.000/);assert.match(owner,/Xác nhận đã nhận đủ tiền/);
  const tenant=render("TENANT",{eligibleKind:null},"AWAITING_FIRST_RENT",{depositAgreementRequired:false,payments:[{...payment,status:"AWAITING_TRANSFER"}]});
  assert.match(tenant,/Chuyển khoản \/ Gửi chứng từ/);assert.doesNotMatch(tenant,/Xác nhận đã nhận đủ tiền/);
});
test("late receipt offers both methods and disputed payments disable all actions",()=>{
  const payment={id:"rent",type:"INITIAL",totalAmount:5000000,status:"REJECTED",direction:"TENANT_TO_LANDLORD",lineItems:[]};
  const show=(role, extra)=>render(role,{eligibleKind:null},"REQUIRES_REVIEW",{payments:[{...payment,...extra}]});
  const late=show("LANDLORD");
  assert.match(late,/Đã nhận đủ tiền mặt/);
  assert.match(late,/Đã nhận đủ chuyển khoản/);
  for(const status of ["REJECTED","TRANSFER_REPORTED","AWAITING_TRANSFER"]){
    for(const role of ["LANDLORD","TENANT"]){
      const blocked=show(role,{status,paymentBlocked:true,canReportCash:true,canConfirmDirect:true});
      assert.match(blocked,/đang có khiếu nại/);
      assert.doesNotMatch(blocked,/Xác nhận đã nhận đủ tiền|Đã nhận đủ tiền mặt|Đã nhận đủ chuyển khoản|Chuyển khoản \/ Gửi chứng từ|mở lại thanh toán/i);
    }
  }
});
test("an unresolved zero-valued deposit record stays visible for reconciliation",()=>{
  const html=render("TENANT",{eligibleKind:null},"REQUIRES_REVIEW",{depositAgreementRequired:false,payments:[
    {id:"legacy",type:"RESERVATION_DEPOSIT",totalAmount:0,status:"REJECTED",direction:"TENANT_TO_LANDLORD",lineItems:[]},
  ]});
  assert.match(html,/Chứng từ chưa được/);assert.match(html,/Tiền cọc giữ chỗ/);
});
