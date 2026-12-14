"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Banknote, HandCoins } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import paymentService from "@/services/payment-request.service";
import storageService from "@/services/storage.service";
import type { PaymentRequest } from "@/types/payment-request.type";
import { getApiErrorMessage } from "@/utils/apiError";
import { handoverAllowed, handoverSchema, sameHandover } from "@/validation/payment-handover";

type Props = {
  payment: PaymentRequest;
  payer: boolean;
  busy?: boolean;
  onUpdated: (updated: PaymentRequest) => void;
};

export function PaymentMethodInfo({ payment }: { payment: PaymentRequest }) {
  if (payment.paymentBlocked) return <p role="status" className="text-sm font-medium text-muted-foreground">Khoản này đang có khiếu nại. Tạm dừng thanh toán và xác nhận đến khi có kết quả.</p>;
  if (!payment.paymentMethod || !["TRANSFER_REPORTED", "CONFIRMED", "REJECTED"].includes(payment.status)) return null;
  return <p className="text-sm font-medium">{payment.paymentMethod === "CASH" ? "Tiền mặt" : "Chuyển khoản"}
    {payment.status === "CONFIRMED" && !payment.payerReportedAt && payment.payeeConfirmedAt ? " · Bên nhận chủ động xác nhận" : ""}
    {payment.handedAt && <span className="font-normal text-muted-foreground"> · {new Date(payment.handedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} (giờ Việt Nam)</span>}
    {payment.note && <span className="block break-words font-normal text-muted-foreground">{payment.note}</span>}
  </p>;
}

export default function PaymentHandover(props: Props) {
  const { payment, payer, busy } = props;
  const [open, setOpen] = useState(false);
  if (!handoverAllowed(payment, payer)) return null;
  return <>
    <Button type="button" variant={payer ? "outline" : "default"} className="min-h-11 rounded-xl px-4" disabled={busy}
      onClick={() => setOpen(true)} aria-haspopup="dialog">
      {payer ? <><Banknote />Tiền mặt</> : <><HandCoins />Tôi đã nhận đủ tiền</>}
    </Button>
    {open && <HandoverDialog key={[payment.id, payment.totalAmount, payment.status, payer].join(":")}
      {...props} close={() => setOpen(false)} />}
  </>;
}

function HandoverDialog({ payment, payer, busy, onUpdated, close }: Props & { close: () => void }) {
  const titleId = useId();
  const modal = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [proof, setProof] = useState<File>();
  const [error, setError] = useState("");
  const amount = payment.totalAmount.toLocaleString("vi-VN") + " đ";
  const [initialTime] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 19));
  const { register, handleSubmit, resetField, formState: { errors, isSubmitting } } = useForm<z.infer<typeof handoverSchema>>({
    resolver: zodResolver(handoverSchema),
    defaultValues: {
      paymentMethod: payer ? "CASH" : undefined,
      handedAt: initialTime,
      acknowledged: false,
    },
  });
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function submit({ paymentMethod, handedAt, note }: z.infer<typeof handoverSchema>) {
    if (lock.current || busy) return;
    if (proof && (!["image/jpeg", "image/png", "image/webp", "video/mp4", "application/pdf"].includes(proof.type)
      || !proof.size || proof.size > 15 * 1024 * 1024)) {
      setError("Chọn ảnh JPG, PNG, WebP, MP4 hoặc PDF không quá 15 MB.");
      return;
    }
    lock.current = true;
    setError("");
    try {
      const latest = await paymentService.getPaymentRequest(payment.id);
      if (!modal.current) return;
      if (!sameHandover(payment, latest, payer)) {
        setError("Khoản thanh toán đã thay đổi. Đóng và tải lại để kiểm tra trước khi tiếp tục.");
        return;
      }
      const proofStorageId = proof ? await storageService.uploadPaymentProof(proof, payment.id) : undefined;
      if (!modal.current) return;
      const payload = { expectedAmount: payment.totalAmount, handedAt: new Date(handedAt).toISOString(), proofStorageId, note: note || undefined };
      const updated = payer ? await paymentService.reportCash(payment.id, payload)
        : await paymentService.confirmDirect(payment.id, { ...payload, paymentMethod });
      if (!modal.current) return;
      if (proofStorageId && !updated.evidences?.some(e => e.storageObjectId === proofStorageId)) {
        toast.warning("Khoản này đã được cập nhật nhưng tệp vừa gửi chưa được ghi nhận. Hãy kiểm tra chứng từ trước khi thao tác tiếp.");
      } else {
        toast.success(payer ? "Đã báo trả tiền mặt. Đang chờ bên nhận xác nhận." : "Đã xác nhận nhận đủ tiền.");
      }
      close();
      onUpdated(updated);
    } catch (err) {
      setError(getApiErrorMessage(err, "Chưa xác định được kết quả. Kiểm tra trạng thái trước khi thử lại."));
    } finally { lock.current = false; }
  }

  return <dialog ref={modal} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); if (!isSubmitting) close(); }}
    className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border bg-card p-5 text-sm text-card-foreground shadow-xl backdrop:bg-black/50">
    <h3 id={titleId} className="text-lg font-bold">{payer ? "Báo đã trả tiền mặt" : "Xác nhận đã nhận tiền"}</h3>
    <div className="my-4 rounded-xl bg-primary/5 p-3">
      <p>{payment.direction === "LANDLORD_TO_TENANT" ? "Chủ nhà → Người thuê" : "Người thuê → Chủ nhà"}</p>
      <p className="text-xl font-bold tabular-nums text-primary">{amount}</p>
      <p className="mt-2 text-sm leading-relaxed">
        {payer ? "HomeSpace không giữ tiền. Hãy gặp đúng người nhận ở nơi an toàn và cùng kiểm đếm tiền. Giữ biên nhận hoặc chỉ chụp ảnh, quay video khi cả hai đồng ý. Nếu thiếu bằng chứng, bên nhận cần xác nhận thủ công."
          : "Hãy kiểm đếm tiền mặt hoặc kiểm tra tiền đã vào tài khoản của bạn. Đừng chỉ dựa vào ảnh giao dịch. Khi bạn xác nhận, bên trả không cần báo lại."}
      </p>
    </div>
    <form onSubmit={event => { event.stopPropagation(); void handleSubmit(submit)(event); }}>
      <fieldset disabled={isSubmitting || busy} className="min-w-0 space-y-4">
        {!payer && <fieldset className="flex flex-wrap gap-4"><legend className="mb-2 font-medium">Bạn đã nhận bằng cách nào?</legend>
          {(["CASH", "BANK_TRANSFER"] as const).map(method => <label key={method} className="flex items-center gap-2">
            <input type="radio" value={method} required {...register("paymentMethod", { onChange: () => resetField("acknowledged") })} />
            {method === "CASH" ? "Tiền mặt" : "Chuyển khoản"}
          </label>)}
        </fieldset>}
        <label className="block">Thời điểm {payer ? "giao" : "nhận"} tiền (giờ thiết bị)
          <input className="mt-1 block w-full rounded-lg border bg-background p-2" type="datetime-local" step="1" required {...register("handedAt")} />
        </label>
        <label className="block">Bằng chứng (không bắt buộc)
          <input className="my-1 block max-w-full file:mr-2 file:rounded-lg file:bg-muted file:p-2" type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,application/pdf" onChange={e => setProof(e.target.files?.[0])} />
          <span className="text-xs text-muted-foreground">Ảnh JPG, PNG, WebP, MP4 hoặc PDF tối đa 15 MB.</span>
        </label>
        <label className="block">Ghi chú (không bắt buộc)
          <textarea className="mt-1 block w-full rounded-lg border bg-background p-2" rows={2} maxLength={500} {...register("note")} />
        </label>
        <label className="flex items-start gap-2 font-medium">
          <input type="checkbox" className="mt-0.5 size-4 shrink-0" required {...register("acknowledged")} />
          Tôi xác nhận đã {payer ? "giao tiền mặt" : "thực nhận"} đủ {amount} cho khoản này.
        </label>
        {(error || errors.handedAt || errors.acknowledged) && <p role="alert" className="text-destructive">{errors.handedAt?.message || errors.acknowledged?.message || error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={close}>Hủy</Button>
          <Button type="submit" className="min-h-11">{isSubmitting ? "Đang gửi…" : payer ? "Báo đã trả tiền mặt" : "Xác nhận đã nhận đủ"}</Button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
