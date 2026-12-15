"use client";

import { useState } from "react";
import { CircleCheck, Flag } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/useAuth";
import { useFeatureGate } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/permissions";
import listingService from "@/services/listing.service";
import { getApiErrorMessage } from "@/utils/apiError";

export default function ListingReport({ listingId }: { listingId: string }) {
  const { authenticated, login } = useAuth();
  const gate = useFeatureGate(PERMISSIONS.COMPLAINT_CREATE);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (busy || !reason.trim() || !gate.guard()) return;
    setBusy(true);
    try {
      await listingService.report(listingId, reason.trim());
      setSent(true);
      toast.success("Đã gửi báo cáo cho quản trị viên.");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Chưa gửi được báo cáo. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  if (sent) return (
    <span role="status" className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
      <CircleCheck aria-hidden="true" className="size-5" /> Đã gửi báo cáo
    </span>
  );
  return (
    <>
      <button type="button" aria-expanded={open} disabled={busy}
        className="ml-auto inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 sm:w-auto dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900"
        onClick={() => {
          if (!authenticated) { login(); return; }
          if (gate.guard()) setOpen(!open);
        }}>
        <Flag aria-hidden="true" className="size-[18px] fill-current" /> Báo cáo tin đăng
      </button>
      {open && (
        <form className="mt-2 w-full space-y-3 rounded-xl border border-border bg-muted/30 p-4 text-sm text-foreground"
          onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <label className="block font-semibold">
            Tin này có vấn đề gì?
            <textarea required maxLength={1000} rows={3} disabled={busy}
              className="mt-2 block w-full resize-y rounded-lg border border-border bg-background p-3 text-base font-normal focus-visible:outline-primary sm:text-sm"
              placeholder="Ví dụ, giá thực tế khác giá đăng hoặc ảnh không đúng với căn nhà."
              value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <div className="flex justify-between gap-3 text-xs text-muted-foreground">
            <p>Quản trị viên sẽ xem xét báo cáo. Vui lòng tránh ghi thông tin cá nhân.</p>
            <span className="tabular-nums">{reason.length}/1000</span>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setReason(""); }}
              className="min-h-11 rounded-lg border border-border bg-background px-4 font-medium hover:bg-muted">Hủy</button>
            <button type="submit" disabled={busy || !reason.trim()}
              className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">
              {busy ? "Đang gửi…" : "Gửi báo cáo"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
