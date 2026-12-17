"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CalendarCheck, Eye, X } from "lucide-react";

type Props = {
  onBook: () => void;
  onContinue: () => void;
  onClose: () => void;
};

/** Soft warning for a tenant who asks to rent a listing they have no viewing booked for. */
export default function ViewFirstNoticeModal({ onBook, onContinue, onClose }: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-first-title"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-600">
              <Eye className="h-5 w-5" />
            </span>
            <h2 id="view-first-title" className="text-base font-bold text-foreground">
              Nên xem nhà trước khi thuê
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-md p-1 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Bạn chưa có lịch xem cho nhà này. HomeSpace khuyến khích <b className="text-foreground">ưu tiên đặt lịch xem trước</b> để
          đảm bảo nhà đúng như mô tả, rồi mới gửi yêu cầu thuê và đặt cọc.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={onBook}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <CalendarCheck className="h-4 w-4" />
            Đặt lịch xem trước
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
          >
            Vẫn gửi yêu cầu thuê
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
