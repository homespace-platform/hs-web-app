"use client";

import { ShieldCheck, ShieldAlert } from "lucide-react";
import { PolicyNotice } from "@/components/common/PolicyDialog";

export function receiptCheck(amount: string, cash: boolean) {
  return cash
    ? `Hãy kiểm đếm tiền mặt. Chỉ xác nhận khi đã nhận đủ ${amount}.`
    : `Hãy kiểm tra tài khoản của bạn. Chỉ xác nhận khi đã nhận đủ ${amount}. Đừng chỉ dựa vào ảnh chuyển khoản.`;
}

const reminders = {
  request: {
    title: "Thuê nhà an toàn",
    tip: "Hãy xem nhà và xác minh người cho thuê. Ưu tiên giao dịch trực tiếp khi bạn đã kiểm tra đủ thông tin.",
  },
  transfer: {
    title: "Trước khi chuyển khoản",
    tip: "Kiểm tra tên, số tài khoản và số tiền. Nếu thông tin không khớp, hãy dừng và hỏi lại. Nhớ lưu chứng từ.",
  },
  invoice: {
    title: "Kiểm tra hóa đơn",
    tip: "Đối chiếu kỳ thuê, từng khoản phí và tổng tiền. Nếu chuyển khoản, hãy kiểm tra đúng tài khoản chủ nhà.",
  },
  settlement: {
    title: "Kiểm tra khoản quyết toán",
    tip: "Kiểm tra các khoản khấu trừ, số tiền phải trả hoặc hoàn lại và tài khoản bên nhận.",
  },
  complaint: {
    title: "Gửi khiếu nại và bảo vệ quyền lợi",
    tip: "Nêu rõ sự việc, thời điểm và đề nghị của bạn. Gửi chứng cứ liên quan và che thông tin riêng tư không cần thiết.",
  },
};

const guidance = [
  ["Giao tiền trực tiếp", "HomeSpace không nhận, giữ hay thu hồi tiền thuê và tiền cọc. Chỉ thanh toán khi bạn đã xác minh người nhận và có thể kiểm tra giao dịch. Giữ lại chứng từ ngân hàng hoặc biên nhận tiền mặt."],
  ["Khi có tranh chấp", "Bạn có thể gửi khiếu nại trên HomeSpace. Quản trị viên xem xét bằng chứng của hai bên và đưa ra kết luận trên nền tảng. Hai bên vẫn trực tiếp thanh toán hoặc hoàn tiền cho nhau."],
  ["Tiền cọc được xử lý thế nào?", "Khi hợp đồng thuê đang có hiệu lực và kết luận cho phép lựa chọn, bên thắng có 7 ngày từ khi có kết luận để chọn tiếp tục hoặc chấm dứt hợp đồng nếu đủ điều kiện. Nếu chọn tiếp tục hoặc không chọn đúng hạn, hợp đồng tiếp tục và tiền cọc giữ nguyên."],
  ["Nếu chọn chấm dứt", "Nếu chủ nhà thắng, chủ nhà được giữ phần cọc còn lại. Nếu người thuê thắng, chủ nhà phải hoàn phần cọc còn giữ trong 15 ngày kể từ khi chấm dứt. Chỉ xác nhận khi đã nhận đủ tiền hoàn. Quy tắc này không áp dụng cho hợp đồng miễn cọc."],
] as const;

export default function TransactionSafetyNotice({ kind }: { kind: keyof typeof reminders }) {
  const { title, tip } = reminders[kind];
  const warning = kind !== "request" && kind !== "complaint";
  const Icon = warning ? ShieldAlert : ShieldCheck;
  const details = guidance.map(([heading, body]) => (
    <section key={heading} className="space-y-1">
      <h4 className="font-semibold text-foreground">{heading}</h4>
      <p>{body}</p>
    </section>
  ));

  // The complaint form is a native modal dialog. A portal to document.body would be inert.
  if (kind === "complaint") return (
    <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm leading-relaxed">
      <p>{tip}</p>
      <details className="mt-2">
        <summary className="cursor-pointer font-semibold text-primary">Cách HomeSpace hỗ trợ và xử lý tiền cọc</summary>
        <div className="mt-3 space-y-3">{details}</div>
      </details>
    </div>
  );

  return (
    <PolicyNotice
      tone={warning ? "warning" : "info"}
      icon={<Icon className="h-5 w-5" />}
      title={title}
      actionLabel="Xem hướng dẫn giao dịch và xử lý tiền cọc"
      summary={<>
        <strong className="block">{title}</strong>
        {tip} HomeSpace không giữ tiền của hai bên.
        <span className="mt-1 block font-semibold underline underline-offset-2">Xem hướng dẫn về khiếu nại và tiền cọc</span>
      </>}
    >
      <p>{tip}</p>
      {details}
    </PolicyNotice>
  );
}
