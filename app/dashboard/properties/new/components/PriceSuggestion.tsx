import React, { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { fetchPriceSuggestion, type PriceEstimate, type PriceEstimateRequest } from "@/lib/price-suggestion";
import { failureKind, isInHcmc, noSuggestionReason, sourceLine, type FailureKind } from "@/lib/price-assist";
import type { ListingCategory } from "@/types/listing.type";
import PriceCheck from "./PriceCheck";
import PriceBoost from "./PriceBoost";
import SimilarListings from "./SimilarListings";

const million = (value: number) => `${(value / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu`;

/** Optional assist under the price field. Any failure only changes a neutral note: the landlord can always publish without it. */
export default function PriceSuggestion({ request, onApply, price, unit, area, hasLocation, cityId, wardId, category }: {
  request: PriceEstimateRequest | null; onApply: (price: number) => void;
  price: number; unit?: string | null; area: number; hasLocation: boolean;
  cityId?: string | null; wardId?: string | null; category: ListingCategory;
}) {
  const [result, setResult] = useState<PriceEstimate | null>(null);
  const [failure, setFailure] = useState<FailureKind | null>(null);
  const key = request ? JSON.stringify(request) : null;

  useEffect(() => {
    setResult(null);
    setFailure(null);
    if (!key) return;
    const { lat, lon } = JSON.parse(key);
    if (typeof lat === "number" && typeof lon === "number" && !isInHcmc(lat, lon)) { setFailure("outside"); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchPriceSuggestion(JSON.parse(key), controller.signal)
        .then((r) => { if (!controller.signal.aborted) setResult(r); })
        .catch((error) => { if (!controller.signal.aborted) setFailure(failureKind(error)); });
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);

  const reason = result ? null : noSuggestionReason({ unit, area, hasLocation, failure });
  return (
    <>
      {reason && <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">{reason}</p>}
      {result && request && (
        <>
          <div role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm">
            <Lightbulb className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-foreground">Giá gợi ý: {result.estimate.toLocaleString("vi-VN")} ₫ / tháng</p>
              <p className="text-xs text-muted-foreground">Khoảng giá gợi ý: {million(result.low)} – {million(result.high)}. Chỉ để tham khảo.</p>
              <p className="text-xs text-muted-foreground">{sourceLine(result.trainedAt, result.marginPercent)}</p>
            </div>
            <button type="button" onClick={() => onApply(result.estimate)}
              className="min-h-11 cursor-pointer rounded-xl border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary/10">
              Dùng giá này
            </button>
          </div>
          <PriceCheck price={price} range={result} onApply={onApply} />
          <PriceBoost request={request} />
        </>
      )}
      <SimilarListings cityId={cityId} wardId={wardId} category={category} area={area} />
    </>
  );
}
