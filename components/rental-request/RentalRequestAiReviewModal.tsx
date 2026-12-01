"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Scale, Sparkles, X } from "lucide-react";
import AiMarkdownMessage from "@/components/chat/AiMarkdownMessage";
import { reviewRows } from "@/lib/rental-request-presentation";
import rentalRequestReviewService from "@/services/rental-request-review.service";
import type { RentalReview, RentalReviewRow } from "@/types/rental-request.type";
import { getApiErrorMessage } from "@/utils/apiError";

const button = "rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50";

const money = (value: number | null) =>
  value == null ? "Chưa rõ" : `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
const day = (value: string | null) => {
  if (!value) return "Chưa rõ";
  const [year, month, date] = value.slice(0, 10).split("-");
  return `${date}/${month}/${year}`;
};

function Facts({ row }: { row: RentalReviewRow }) {
  const { facts } = row;
  const items = [
    facts.leaseMonths != null && `${facts.leaseMonths} tháng`,
    facts.occupantCount != null && `${facts.occupantCount} người`,
    `Dọn vào ${day(facts.moveInDate)}`,
    `Cọc ${money(facts.depositAmount)}`,
  ].filter(Boolean) as string[];
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-xs">{item}</span>
      ))}
    </div>
  );
}

/** Ranking of competing PENDING requests of one listing. Read-only: accepting still goes through the normal dialog. */
export default function RentalRequestAiReviewModal({ listingId, listingTitle, onClose, onAccept }: {
  listingId: string;
  listingTitle: string;
  onClose: () => void;
  onAccept: (requestId: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const alive = useRef(false);
  const [review, setReview] = useState<RentalReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const next = await rentalRequestReviewService.review(listingId);
      if (alive.current) setReview(next);
    } catch (e) {
      if (alive.current) {
        setReview(null);
        setError(getApiErrorMessage(e, "Chưa đánh giá được các yêu cầu lúc này. Vui lòng thử lại."));
      }
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => { alive.current = false; };
  }, [load]);
  useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);

  // While loading/erroring keep the AI header; once FORMULA arrives the AI did not score, so show a plain comparison.
  const byAi = review == null || review.source === "AI";
  const shown = (row: RentalReviewRow) => (byAi && row.aiScore != null ? row.aiScore : row.score);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ai-review-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-card p-5">
        <div className="min-w-0">
          <h2 id="ai-review-title" className="flex items-center gap-2 text-lg font-bold">
            {byAi
              ? <><Sparkles className="h-5 w-5 text-primary" />AI đánh giá yêu cầu thuê</>
              : <><Scale className="h-5 w-5 text-primary" />So sánh yêu cầu thuê</>}
          </h2>
          <p className="truncate text-xs text-muted-foreground">{listingTitle}</p>
        </div>
        <button type="button" className={button} onClick={onClose} aria-label={byAi ? "Đóng đánh giá AI" : "Đóng so sánh"}><X className="h-4 w-4" /></button>
      </header>

      <div className="space-y-4 p-5">
        {loading && <p role="status" className="text-sm text-muted-foreground">Đang đọc và so sánh các yêu cầu…</p>}
        {error && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">{error}</p>}

        {review && (
          <>
            {byAi ? <section className="space-y-2 rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
              <p className="flex items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4" />Đề xuất cho chủ nhà
              </p>
              <AiMarkdownMessage content={review.summary} />
            </section> : (
              <p className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                AI tạm thời chưa chấm điểm được. Dưới đây là thông tin các yêu cầu để bạn tự so sánh.
              </p>
            )}

            <ol className="space-y-3">
              {reviewRows(review.source, review.ranking).map((row) => (
                <li key={row.requestId}
                  className={`space-y-2 rounded-xl border p-4 text-sm ${byAi && row.rank === 1 ? "border-emerald-400" : "border-border"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {byAi && <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs text-primary">{row.rank}</span>}
                      {row.renterName}
                    </p>
                    {byAi && <p className="text-xs font-semibold text-muted-foreground">{shown(row)}/100</p>}
                  </div>
                  {byAi && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, shown(row)))}%` }} />
                    </div>
                  )}
                  <Facts row={row} />
                  {row.renterNote && <p className="text-xs italic text-muted-foreground">Lời nhắn: “{row.renterNote}”</p>}
                  {row.strengths.length > 0 && (
                    <ul className="space-y-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                      {row.strengths.map((item) => <li key={item}>✓ {item}</li>)}
                    </ul>
                  )}
                  {row.weaknesses.length > 0 && (
                    <ul className="space-y-0.5 text-xs text-amber-800 dark:text-amber-300">
                      {row.weaknesses.map((item) => <li key={item}>• {item}</li>)}
                    </ul>
                  )}
                  <div className="flex justify-end">
                    <button type="button" className={button} onClick={() => { onClose(); onAccept(row.requestId); }}>
                      Chấp thuận yêu cầu này
                    </button>
                  </div>
                </li>
              ))}
            </ol>

            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {byAi
                ? "Điểm do AI chấm theo lợi ích chủ nhà từ thời hạn, số người ở, ngày dọn vào, tiền cọc, phương tiện và lời nhắn. Đây chỉ là gợi ý; bạn là người quyết định chấp thuận hay từ chối."
                : "Đây chỉ là thông tin để tham khảo; bạn là người quyết định chấp thuận hay từ chối."}
            </p>
          </>
        )}
      </div>

      <footer className="sticky bottom-0 flex justify-end gap-2 border-t bg-card p-4">
        <button type="button" className={button} disabled={loading} onClick={() => void load()}>Đánh giá lại</button>
        <button type="button" className={button} onClick={onClose}>Đóng</button>
      </footer>
    </dialog>
  );
}
