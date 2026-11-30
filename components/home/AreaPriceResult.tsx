import Link from "next/link";
import { formatMillion, type AreaPriceSummary } from "@/lib/price-area";

export type AreaPriceState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; summary: AreaPriceSummary }
  | { status: "few" }          // too few listings to say anything fair
  | { status: "error" }
  | { status: "no-area" };     // no city chosen in the header yet

/** Plain-language result under the "Xem giá ngay" button. Everything here is an asking price, never a deal price. */
export default function AreaPriceResult({ state, areaLabel, categoryLabel, listHref }: {
  state: AreaPriceState; areaLabel: string; categoryLabel: string; listHref: string;
}) {
  if (state.status === "idle") return null;
  const link = (text: string) => (
    <Link href={listHref} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">{text}</Link>
  );
  return (
    <div aria-live="polite" className="mt-5 rounded-2xl border border-border bg-card p-4 shadow-sm">
      {state.status === "loading" && <p className="text-sm text-muted-foreground">Đang tổng hợp giá rao…</p>}
      {state.status === "no-area" && (
        <p className="text-sm text-muted-foreground">Hãy chọn khu vực ở thanh trên cùng để xem giá rao tại đó.</p>
      )}
      {state.status === "few" && (
        <>
          <p className="text-sm text-foreground">Khu vực này chưa có đủ tin để tổng hợp giá một cách công bằng.</p>
          {link("Xem các tin đang đăng")}
        </>
      )}
      {state.status === "error" && (
        <>
          <p className="text-sm text-foreground">Chưa tải được số liệu lúc này. Bạn vẫn có thể xem danh sách tin.</p>
          {link("Xem các tin đang đăng")}
        </>
      )}
      {state.status === "ready" && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Giá rao tại {areaLabel} · {categoryLabel}</p>
          <p className="mt-2 font-heading text-2xl font-bold text-foreground">
            {formatMillion(state.summary.median)}<span className="text-base font-semibold text-muted-foreground"> / tháng</span>
          </p>
          <p className="text-xs text-muted-foreground">Mức giá ở giữa: một nửa số tin rẻ hơn, một nửa đắt hơn.</p>
          <ul className="mt-3 space-y-1.5 text-sm text-foreground">
            <li>Một nửa số tin (ở giữa) có giá từ {formatMillion(state.summary.low)} đến {formatMillion(state.summary.high)} / tháng.</li>
            <li>Rẻ nhất {formatMillion(state.summary.min)} · đắt nhất {formatMillion(state.summary.max)} / tháng.</li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Tính từ {state.summary.count} tin đang đăng
            {state.summary.total > state.summary.count ? ` (trong tổng số ${state.summary.total} tin, lấy các tin mới nhất)` : ""}.
            Đây là giá rao để tham khảo, giá thuê thực tế có thể thương lượng với chủ nhà.
          </p>
          {link(`Xem tất cả ${state.summary.total} tin`)}
        </>
      )}
    </div>
  );
}
