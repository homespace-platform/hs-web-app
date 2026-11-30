import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import listingService from "@/services/listing.service";
import { median, formatVnd } from "@/lib/price-assist";
import type { ListingCategory, PublicListingSummaryResponse } from "@/types/listing.type";

type Found = { key: string; items: PublicListingSummaryResponse[] | "error" };

/** Core-only lookup, triggered by a click. Hidden when city/ward/category/area are unknown. */
export default function SimilarListings({ cityId, wardId, category, area }: {
  cityId?: string | null; wardId?: string | null; category: ListingCategory; area: number;
}) {
  const [found, setFound] = useState<Found | null>(null);
  const [loading, setLoading] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  if (!cityId || !wardId || !category || !(area > 0)) return null;

  const key = [cityId, wardId, category, Math.round(area)].join("|");
  const load = async () => {
    setLoading(true);
    try {
      const page = await listingService.getPublicListings({
        cityId, wardId, category, areaMin: Math.round(area * 0.8), areaMax: Math.round(area * 1.2), size: 20, sort: "newest",
      });
      if (alive.current) setFound({ key, items: page.result ?? [] });
    } catch {
      if (alive.current) setFound({ key, items: "error" });
    } finally {
      if (alive.current) setLoading(false);
    }
  };

  const items = found?.key === key ? found.items : null; // inputs changed -> old result is stale
  // Only monthly prices are comparable with the price field.
  const monthly = Array.isArray(items) ? items.filter((l) => l.priceUnit === "MONTH" || l.priceUnit === "ROOM_MONTH") : [];
  const mid = median(monthly.map((l) => l.priceAmount));
  return (
    <div className="mt-2 text-sm">
      {(items === null || items === "error") && (
        <button type="button" onClick={load} disabled={loading}
          className="min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline disabled:opacity-60">
          {loading ? "Đang tìm..." : "Xem tin tương tự"}
        </button>
      )}
      <div aria-live="polite">
        {items === "error" && <p className="text-xs text-muted-foreground">Chưa tải được tin cùng khu vực lúc này.</p>}
        {Array.isArray(items) && (
          <div className="rounded-xl border border-border bg-muted/30 px-3 py-2.5">
            <p className="font-semibold text-foreground">Tin cùng khu vực đang đăng</p>
            {items.length === 0 ? <p className="text-xs text-muted-foreground">Chưa có tin cùng khu vực và diện tích gần giống.</p> : (
              <>
                {mid !== null && (
                  <p className="text-xs text-muted-foreground">
                    Mức giá ở giữa của {monthly.length} tin (một nửa rẻ hơn, một nửa đắt hơn): {formatVnd(mid)} ₫ / tháng. Dựa trên {items.length} tin gần nhất cùng khu vực.
                  </p>
                )}
                <ul className="mt-1.5 space-y-1">
                  {items.slice(0, 5).map((l) => (
                    <li key={l.id}>
                      <Link href={`/rent/${l.slug || l.id}`} target="_blank" className="flex justify-between gap-3 hover:underline">
                        <span className="min-w-0 truncate">{l.title}</span>
                        <span className="shrink-0">{formatVnd(l.priceAmount)} ₫ / tháng · {l.areaM2} m²</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
