import React from "react";
import { pricePosition, priceCheckMessage, typoSuggestion, typoQuestion, type Range } from "@/lib/price-assist";

/** Compares the typed price with the usual range; offers a one-click fix for a likely extra/missing zero. */
export default function PriceCheck({ price, range, onApply }: {
  price: number; range: Range; onApply: (price: number) => void;
}) {
  const p = pricePosition(price, range);
  if (!p) return null;
  const typo = typoSuggestion(price, range);
  return (
    <div aria-live="polite" className="mt-2 text-sm text-foreground">
      <div className="relative h-2 rounded-full bg-muted" aria-hidden="true">
        <div className="absolute inset-y-0 rounded-full bg-primary/40" style={{ left: `${p.rangeStart}%`, width: `${p.rangeEnd - p.rangeStart}%` }} />
        <div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary" style={{ left: `${p.marker}%` }} />
      </div>
      <p className="mt-1.5">{priceCheckMessage(p)}</p>
      {typo !== null && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span>{typoQuestion(price, typo)}</span>
          <button type="button" onClick={() => onApply(typo)}
            className="min-h-11 cursor-pointer rounded-xl border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary/10">
            Đổi giá
          </button>
        </div>
      )}
    </div>
  );
}
