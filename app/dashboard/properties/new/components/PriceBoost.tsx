import React, { useEffect, useState } from "react";
import { fetchPriceExplain, type PriceEstimateRequest } from "@/lib/price-suggestion";
import { explainFactors } from "@/lib/price-assist";

/** Collapsed by default; /price/explain is only called while expanded (debounced like the estimate). */
export default function PriceBoost({ request }: { request: PriceEstimateRequest }) {
  const [open, setOpen] = useState(false);
  const [factors, setFactors] = useState<ReturnType<typeof explainFactors> | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(request);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchPriceExplain(JSON.parse(key), controller.signal)
        .then((r) => { setFailed(false); setFactors(explainFactors(r.factors)); })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, key]);

  return (
    <div className="mt-2 text-sm">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline">
        Cách tăng giá thuê {open ? "▴" : "▾"}
      </button>
      {open && (
        <div aria-live="polite" className="rounded-xl border border-border bg-muted/30 px-3 py-2.5">
          {failed && <p className="text-xs text-muted-foreground">Chưa lấy được gợi ý lúc này.</p>}
          {!failed && factors === null && <p className="text-xs text-muted-foreground">Đang tải gợi ý...</p>}
          {!failed && factors?.length === 0 && <p className="text-xs text-muted-foreground">Hiện chưa có gợi ý bổ sung nào cho tin này.</p>}
          {!failed && factors && factors.length > 0 && (
            <>
              <p className="text-xs text-muted-foreground">Mức chênh lệch của giá gợi ý nếu bạn bổ sung điều này</p>
              <ul className="mt-1.5 space-y-1">
                {factors.map((f) => (
                  <li key={f.key} className="flex justify-between gap-3"><span>{f.label}</span><span className="font-semibold">{f.amount}</span></li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
