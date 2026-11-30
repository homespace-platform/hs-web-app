import React, { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { fetchPriceSuggestion, type PriceEstimate, type PriceEstimateRequest } from "@/lib/price-suggestion";

const million = (value: number) => `${(value / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu`;

/** Optional hint under the price field. Any failure hides it: the landlord can always publish without it. */
export default function PriceSuggestion({ request, onApply }: {
  request: PriceEstimateRequest | null; onApply: (price: number) => void;
}) {
  const [result, setResult] = useState<PriceEstimate | null>(null);
  const key = request ? JSON.stringify(request) : null;

  useEffect(() => {
    setResult(null);
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchPriceSuggestion(JSON.parse(key), controller.signal).then(setResult).catch(() => setResult(null));
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key]);

  if (!key) {
    return <p className="mt-2 text-xs text-muted-foreground">Nhập diện tích và chọn chi nhánh hoặc vị trí để nhận giá gợi ý.</p>;
  }
  if (!result) return null;
  return (
    <div role="status" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm">
      <Lightbulb className="size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">Giá gợi ý: {million(result.low)} – {million(result.high)}</p>
        <p className="text-xs text-muted-foreground">
          Khoảng {result.estimate.toLocaleString("vi-VN")} ₫ / tháng. Mô hình học từ dữ liệu mô phỏng, sai số ±{result.marginPercent}%.
        </p>
      </div>
      <button type="button" onClick={() => onApply(result.estimate)}
        className="min-h-11 cursor-pointer rounded-xl border border-primary px-4 text-sm font-semibold text-primary hover:bg-primary/10">
        Dùng giá này
      </button>
    </div>
  );
}
