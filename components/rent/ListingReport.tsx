"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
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

  if (sent) return <span role="status" className="ml-auto">Đã gửi báo cáo</span>;
  return (
    <>
      <button type="button" aria-expanded={open} disabled={busy}
        className="ml-auto inline-flex items-center gap-1 py-1 font-medium hover:text-foreground hover:underline"
        onClick={() => {
          if (!authenticated) { login(); return; }
          if (gate.guard()) setOpen(!open);
        }}>
        <Flag className="size-3.5" /> Báo cáo tin
      </button>
      {open && (
        <form className="mt-2 w-full space-y-2 rounded-xl border border-border bg-muted/30 p-3 text-sm text-foreground"
          onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <label className="block font-semibold">
            Tin này có vấn đề gì?
            <textarea required maxLength={1000} rows={3} disabled={busy}
              className="mt-2 block w-full resize-y rounded-lg border border-border bg-background p-2.5 font-normal focus-visible:outline-primary"
              placeholder="Ví dụ, giá thực tế khác giá đăng hoặc ảnh không đúng với căn nhà."
              value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <p className="text-xs text-muted-foreground">Quản trị viên sẽ xem xét báo cáo. Vui lòng tránh ghi thông tin cá nhân.</p>
          <div className="flex items-center justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => { setOpen(false); setReason(""); }}
              className="rounded-lg px-3 py-2 hover:bg-muted">Hủy</button>
            <button type="submit" disabled={busy || !reason.trim()}
              className="rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50">
              {busy ? "Đang gửi…" : "Gửi báo cáo"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
