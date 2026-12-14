"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useActionDialog } from "@/components/common/ActionDialog";
import { contractManagementService as service, type Management, type ManagementAction } from "@/services/contract-management.service";
import { getApiErrorMessage } from "@/utils/apiError";
import { usePolledRead } from "./usePolledRead";

const statusLabels: Record<Management["status"], string> = {
  MANAGED: "Đang quản lý trên HomeSpace",
  STOP_REQUESTED: "Chờ thống nhất dừng quản lý",
  EXTERNAL_MANAGEMENT: "Hai bên tự quản lý",
  PAUSED_INACTIVITY: "Đã tạm dừng do không có hoạt động",
};

const labels: Record<ManagementAction, string> = {
  REQUEST_STOP: "Đề nghị tự quản lý", APPROVE_STOP: "Đồng ý dừng quản lý",
  DECLINE_STOP: "Từ chối dừng", WITHDRAW_STOP: "Rút đề nghị dừng",
  KEEP_ACTIVE: "Tiếp tục trên HomeSpace",
  REQUEST_RESUME: "Đề nghị bật lại", APPROVE_RESUME: "Đồng ý bật lại",
  DECLINE_RESUME: "Từ chối bật lại", WITHDRAW_RESUME: "Rút đề nghị bật lại",
  CONTINUE_LEASE: "Tiếp tục thuê", TERMINATE: "Chấm dứt hợp đồng ngay",
  HANDOVER: "Xác nhận đã nhận lại nhà",
};
const stop = "Khi hai bên đồng ý, HomeSpace dừng phát hành hóa đơn từ kỳ tiếp theo. Hợp đồng, tình trạng phòng và số dư hiện tại được giữ nguyên.";
const resume = "Khi hai bên đồng ý, hệ thống bật lại từ kỳ tiếp theo, không phát hành bù. Hai bên tự thu xếp tiền thuê kỳ đầu khi bật lại và tiền điện nước trong khoảng dừng.";
const isResume = (action: ManagementAction) => action === "REQUEST_RESUME" || action === "APPROVE_RESUME";
function consequence(action: ManagementAction, view: Management) {
  if (isResume(action)) return resume;
  switch (action) {
    case "REQUEST_STOP": case "APPROVE_STOP": return stop;
    case "HANDOVER": return "Chỉ xác nhận sau khi người thuê đã dọn đi và bạn đã nhận lại nhà, chìa khóa. Việc này không xác nhận đã hoàn tiền.";
    case "KEEP_ACTIVE": return "Tiếp tục quản lý hóa đơn trên HomeSpace và gỡ cảnh báo không hoạt động.";
    case "CONTINUE_LEASE": return "Giữ hợp đồng hiện tại. Sau khi chọn, bạn không thể dùng lại kết luận này để chấm dứt ngay.";
    case "TERMINATE": return "Hợp đồng thuê và hợp đồng cọc liên quan sẽ chấm dứt ngay. " +
      (view.winner === "LANDLORD" ? "Chủ nhà giữ khoản cọc đang giữ." : "Chủ nhà phải hoàn lại khoản cọc đang giữ cho người thuê. Hai bên tự giao nhận tiền.") +
      " Thao tác này không thể hoàn tác.";
    default: return "Đề nghị đang chờ sẽ kết thúc. Hệ thống giữ nguyên chế độ quản lý hiện tại.";
  }
}

const reading = z.number().nonnegative().lt(1e12).multipleOf(0.001);
const meters = z.object({
  electricityStart: reading.optional(),
  waterStart: reading.optional(),
});

type Props = { id: string; actorId: string; landlord: boolean; onUpdated: () => Promise<void> };

export default function LeaseManagement(props: Props) {
  const state = usePolledRead(() => service.get(props.id), props.id + ":" + props.actorId);
  const view = state.data;
  if (state.error) return <p role="alert" className="text-sm">Chưa tải được chế độ quản lý hợp đồng. <Button variant="outline" onClick={state.reload}>Tải lại</Button></p>;
  if (!view) return <p role="status" className="text-sm text-muted-foreground">Đang tải chế độ quản lý…</p>;
  const attention = !!(view.warningAt || view.complaintId || view.respondBy || view.refundPaymentId
    || view.status !== "MANAGED" || view.actions.some(action => action !== "REQUEST_STOP"));
  if (!attention && !view.actions.length) return null;
  const resumePending = view.actions.some(a => a.endsWith("_RESUME") && a !== "REQUEST_RESUME");
  const stopScheduled = view.status === "STOP_REQUESTED" && !view.respondBy && !!view.effectiveOn;
  const resumeScheduled = view.status !== "STOP_REQUESTED" && !!view.effectiveOn && !resumePending &&
    view.effectiveOn > new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const status = view.winnerChoice === "TERMINATE" ? "Đã chấm dứt theo kết luận khiếu nại"
    : resumePending ? "Chờ thống nhất bật lại" : resumeScheduled ? "Đã hẹn bật lại"
    : stopScheduled ? "Đã hẹn dừng quản lý" : statusLabels[view.status];
  return <details key={String(attention)} open={attention} className="space-y-3 rounded-2xl border border-border bg-card p-4 text-sm">
    <summary className="cursor-pointer font-semibold">Quản lý hợp đồng · {status}</summary>
    {view.warningAt && view.status === "MANAGED" &&
      <p className="rounded-lg bg-amber-500/10 p-3">Hai kỳ liên tiếp không có hoạt động. Sau 7 ngày kể từ {new Date(view.warningAt).toLocaleString("vi-VN")}, HomeSpace sẽ tạm dừng phát hành hóa đơn, phí mới và nhắc nợ nếu hai bên vẫn không hoạt động.</p>}
    {view.handoverAt && <p>Đã nhận lại nhà lúc {new Date(view.handoverAt).toLocaleString("vi-VN")}</p>}
    {view.winnerChoice === "CONTINUE_LEASE" && <p>Hợp đồng tiếp tục theo thời hạn hiện tại.</p>}
    {view.effectiveOn && <p>Ngày áp dụng {view.effectiveOn.split("-").reverse().join("/")}</p>}
    {view.respondBy && <p>Hạn phản hồi {new Date(view.respondBy).toLocaleString("vi-VN")}. Nếu bên kia chưa phản hồi, bạn có thể nhờ hỗ trợ tại mục Khiếu nại.</p>}
    {view.status === "PAUSED_INACTIVITY" && <p>Đã tạm dừng phát hành hóa đơn, phí mới và nhắc nợ. Hợp đồng, tình trạng phòng và số dư vẫn được giữ nguyên.</p>}
    {(view.status === "STOP_REQUESTED" || view.actions.includes("REQUEST_STOP")) && <p>{stop}</p>}
    {view.winner && <p>Kết luận khiếu nại có lợi cho <strong>{view.winner === "LANDLORD" ? "chủ nhà" : "người thuê"}</strong>.</p>}
    {view.winner && !view.winnerChoice && view.winnerChoiceDueAt && <p>Hạn lựa chọn {new Date(view.winnerChoiceDueAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} (giờ Việt Nam). Nếu bên thắng không lựa chọn trong 7 ngày, hợp đồng tự động tiếp tục.</p>}
    {view.refundPaymentId && <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline"
      href={`/dashboard/payments?paymentId=${encodeURIComponent(view.refundPaymentId)}`}>Xem và xử lý khoản hoàn cọc</Link>}
    <Actions key={view.revision} {...props} view={view} accept={state.accept} reload={state.reload} />
  </details>;
}

function Actions({ id, view, landlord, onUpdated, accept, reload }: Props & {
  view: Management; accept: (next: Management) => void; reload: () => Promise<void>;
}) {
  const { confirm, dialog } = useActionDialog();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof meters>>({ resolver: zodResolver(meters) });
  const resumeAllowed = view.actions.some(isResume);
  const electricity = landlord && resumeAllowed && view.needsElectricityStart;
  const water = landlord && resumeAllowed && view.needsWaterStart;
  async function act(action: ManagementAction, readings?: z.infer<typeof meters>) {
    if (lock.current || !view.actions.includes(action)) return;
    lock.current = true;
    setBusy(true);
    try {
      const choice = action === "TERMINATE" || action === "CONTINUE_LEASE";
      if (choice && (!view.complaintId || !view.winner)) { toast.error("Thiếu kết luận khiếu nại. Hãy tải lại."); return; }
      if (!await confirm({ title: labels[action] + "?", confirmLabel: labels[action], description: consequence(action, view),
        tone: action === "TERMINATE" ? "danger" : "warning" })) return;
      const updated = await service.act(id, action, {
        revision: view.revision, complaintId: choice ? view.complaintId : undefined, ...readings,
      });
      accept(updated);
      toast.success("Đã cập nhật quản lý hợp đồng.");
      await onUpdated();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Chưa thể cập nhật. Hãy kiểm tra lại trạng thái."));
      await reload();
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return <>
    {resumeAllowed && <p>{resume}</p>}
    {(electricity || water) && <div className="flex flex-wrap gap-3">
      {electricity && <label>Chỉ số điện đầu kỳ mới (kWh)
        <input type="number" min={0} step="any" required className="mt-1 block w-full rounded-lg border bg-background p-2" {...register("electricityStart", { valueAsNumber: true })} /></label>}
      {water && <label>Chỉ số nước đầu kỳ mới (m³)
        <input type="number" min={0} step="any" required className="mt-1 block w-full rounded-lg border bg-background p-2" {...register("waterStart", { valueAsNumber: true })} /></label>}
      {(errors.electricityStart || errors.waterStart) && <p role="alert" className="text-destructive">Nhập đủ chỉ số từ 0 trở lên, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân.</p>}
    </div>}
    <div className="flex flex-wrap gap-2">
      {view.actions.filter(action => Object.hasOwn(labels, action)).map(action => <Button type="button" key={action}
        variant={action === "TERMINATE" ? "destructive" : "outline"} className="min-h-11" disabled={busy}
        onClick={() => isResume(action) ? void handleSubmit(values => act(action, values))() : void act(action)}>
        {labels[action]}
      </Button>)}
    </div>
    {dialog}
  </>;
}
