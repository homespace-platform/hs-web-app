"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import type { ListingDetailResponse } from "@/types/listing.type";
import type { PriceEstimate } from "@/lib/price-suggestion";
import { barPosition, classifyPrice, formatRange, formatTrainedMonth, loadPriceInsight, type PriceBadge } from "@/lib/price-insight";

const BADGES: Record<PriceBadge, { label: string; className: string }> = {
  LOW: { label: "Thấp hơn mức gợi ý", className: "bg-sky-500/10 text-sky-800 dark:text-sky-200 border-sky-500/30" },
  FAIR: { label: "Phù hợp với mức gợi ý", className: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-500/30" },
  HIGH: { label: "Cao hơn mức gợi ý", className: "bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-500/30" },
};
const HELP = "Mức gợi ý được tính từ các tin có diện tích, vị trí, nội thất tương tự trên HomeSpace.";

/** Renders nothing while loading, when ineligible, or on any failure. The only AI call site on the detail page. */
export default function PriceCompareBlock({ listing }: { listing: ListingDetailResponse }) {
  const [estimate, setEstimate] = useState<PriceEstimate | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Defer past first paint/interaction so the page never waits on the AI service.
    const run = () => void loadPriceInsight(listing).then((e) => { if (!cancelled) setEstimate(e); });
    const idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(() => { timer = window.setTimeout(run, 500); }, { timeout: 2000 })
      : undefined;
    let timer: number | undefined = idle === undefined ? window.setTimeout(run, 1000) : undefined;
    return () => {
      cancelled = true;
      if (idle !== undefined) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
    // Keyed by listing id: a refreshed detail object must not trigger another call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing.id]);

  if (!estimate) return null;
  const price = listing.pricing.amount;
  const badge = BADGES[classifyPrice(price, estimate.low, estimate.high)];
  const month = formatTrainedMonth(estimate.trainedAt);
  const pos = barPosition(price, estimate.low, estimate.high);
  const range = formatRange(estimate.low, estimate.high);

  return (
    <div role="status" className="mt-4 rounded-xl border border-border bg-muted/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-heading text-sm font-bold text-foreground">So với giá gợi ý</h3>
        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${badge.className}`} title={HELP}>
          {badge.label}
        </span>
      </div>

      {/* Middle half of the bar = suggested range; the marker is the listing price. */}
      <div
        role="img"
        aria-label={`${badge.label}. Khoảng gợi ý ${range}.`}
        className="relative h-2 rounded-full bg-border"
      >
        <div className="absolute inset-y-0 left-1/4 w-1/2 rounded-full bg-primary/30" />
        <div
          className="absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
          style={{ left: `${pos}%` }}
        />
      </div>

      <p className="text-sm text-foreground">Giá gợi ý cho tin có diện tích, vị trí và nội thất tương tự: <strong>{range}</strong></p>
      <ul className="space-y-1 text-xs text-muted-foreground">
        <li>Giá thực tế có thể chênh khoảng {Math.round(estimate.marginPercent)}% so với gợi ý</li>
        {month && <li>Cập nhật tháng {month}</li>}
        <li>Đây là giá rao để tham khảo, có thể thương lượng với chủ nhà.</li>
        <li className="flex items-start gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>{HELP}</span></li>
      </ul>
    </div>
  );
}
