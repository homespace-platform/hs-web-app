"use client";

import { useCallback, useEffect, useState } from "react";
import { Handshake } from "lucide-react";
import { toast } from "sonner";
import { useActionDialog } from "@/components/common/ActionDialog";
import { useAuth } from "@/features/auth/useAuth";
import priceNegotiationService from "@/services/price-negotiation.service";
import { getApiErrorMessage } from "@/utils/apiError";
import type { PriceNegotiationResponse } from "@/types/price-negotiation.type";
import { formatVnd, negotiationStatusLabel, savingVsCurrent, timeLeftText } from "@/lib/price-negotiation";

const PAGE_SIZE = 10;
const btn = "min-h-11 rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

/** Separate "Đề xuất giá" block under the rental requests. RECEIVED = landlord (pending only), SENT = tenant (all). */
export default function PriceNegotiationSection({ mode }: { mode: "RECEIVED" | "SENT" }) {
  const { initialized, authenticated } = useAuth();
  const { confirm, askReason, dialog } = useActionDialog();
  const [items, setItems] = useState<PriceNegotiationResponse[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const res = mode === "RECEIVED"
        ? await priceNegotiationService.getOwner({ status: "PENDING", page, size: PAGE_SIZE })
        : await priceNegotiationService.getMy({ page, size: PAGE_SIZE });
      setItems(res.result ?? []);
      setTotalPages(Math.max(1, res.totalPages ?? 1));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [mode, page]);

  useEffect(() => {
    if (!initialized || !authenticated) return;
    void load();
  }, [initialized, authenticated, load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const act = async (item: PriceNegotiationResponse, task: () => Promise<unknown>, success: string, fallback: string) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await task();
      toast.success(success);
    } catch (err) {
      toast.error(getApiErrorMessage(err, fallback));
    } finally {
      setBusyId(null);
      await load();
    }
  };

  const accept = async (item: PriceNegotiationResponse) => {
    const ok = await confirm({
      title: "Chấp nhận đề xuất giá", confirmLabel: "Xác nhận", cancelLabel: "Hủy",
      description: `Cập nhật giá tin về ${formatVnd(item.proposedAmount)}/tháng theo đề xuất này? Các đề xuất còn lại của tin này sẽ tự động bị từ chối kèm lý do.`,
    });
    if (ok) await act(item, () => priceNegotiationService.accept(item.id), "Đã chấp nhận đề xuất và cập nhật giá tin.", "Chưa chấp nhận được đề xuất. Vui lòng thử lại.");
  };

  const reject = async (item: PriceNegotiationResponse) => {
    const reason = await askReason({
      title: "Từ chối đề xuất giá", minLength: 0, label: "Lý do từ chối (không bắt buộc)", tone: "danger", confirmLabel: "Từ chối",
      description: <>Từ chối đề xuất {formatVnd(item.proposedAmount)} của <strong>{item.renterName || "khách thuê"}</strong>.</>,
    });
    if (reason !== null) await act(item, () => priceNegotiationService.reject(item.id, reason), "Đã từ chối đề xuất.", "Chưa từ chối được đề xuất. Vui lòng thử lại.");
  };

  const cancel = async (item: PriceNegotiationResponse) => {
    const ok = await confirm({
      title: "Hủy đề xuất giá?", tone: "danger", confirmLabel: "Hủy đề xuất", cancelLabel: "Giữ đề xuất",
      description: "Chủ nhà sẽ không còn thấy đề xuất này nữa.",
    });
    if (ok) await act(item, () => priceNegotiationService.cancel(item.id), "Đã hủy đề xuất giá.", "Chưa hủy được đề xuất. Vui lòng thử lại.");
  };

  const landlord = mode === "RECEIVED";
  // Landlord view groups proposals by listing; items arrive newest first, so group order follows the newest proposal.
  const groups = landlord
    ? [...items.reduce((map, item) => map.set(item.listingId, [...(map.get(item.listingId) ?? []), item]), new Map<string, PriceNegotiationResponse[]>()).values()]
    : [items];

  const card = (item: PriceNegotiationResponse) => {
    const saving = savingVsCurrent(item.currentListingPrice, item.proposedAmount);
    const pending = item.status === "PENDING";
    const left = timeLeftText(item.respondBy, now);
    return (
      <li key={item.id} className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-foreground">{landlord ? (item.renterName || "Khách thuê") : item.listingTitle}</p>
            <p className="text-muted-foreground">
              Đề xuất <strong className="text-foreground">{formatVnd(item.proposedAmount)}</strong>/tháng · giá tin hiện tại {formatVnd(item.currentListingPrice)}
              {saving.amount > 0 ? ` (thấp hơn ${formatVnd(saving.amount)}, ${saving.percent}%)` : ""}
            </p>
          </div>
          <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-semibold">{negotiationStatusLabel(item.status)}</span>
        </div>
        {item.message ? <p className="break-words rounded-lg bg-muted/40 p-2.5">{item.message}</p> : null}
        {item.rejectReason && !pending ? <p className="text-muted-foreground">Lý do: {item.rejectReason}</p> : null}
        {pending && left ? <p className="text-xs text-muted-foreground">{left} để trả lời</p> : null}
        {pending ? (
          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:justify-end">
            {landlord ? (
              <>
                <button type="button" disabled={busyId !== null} onClick={() => void reject(item)} className={`${btn} border border-border bg-card hover:bg-muted`}>Từ chối</button>
                <button type="button" disabled={busyId !== null} onClick={() => void accept(item)} className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}>Chấp nhận</button>
              </>
            ) : (
              <button type="button" disabled={busyId !== null} onClick={() => void cancel(item)} className={`${btn} border border-border bg-card hover:bg-muted`}>Hủy đề xuất</button>
            )}
          </div>
        ) : null}
      </li>
    );
  };

  return (
    <section aria-labelledby={`negotiation-title-${mode}`} className="space-y-3 border-t border-border pt-6">
      <h2 id={`negotiation-title-${mode}`} className="flex items-center gap-2 text-lg font-bold">
        <Handshake className="h-5 w-5 text-primary" aria-hidden="true" />
        <span>{landlord ? "Đề xuất giá từ khách" : "Đề xuất giá tôi đã gửi"}</span>
      </h2>
      {loading ? (
        <div role="status" aria-label="Đang tải đề xuất giá" className="h-24 animate-pulse rounded-xl border border-border bg-card/60" />
      ) : failed ? (
        <p role="alert" className="text-sm text-muted-foreground">
          Chưa tải được đề xuất giá. <button type="button" onClick={() => void load()} className="font-semibold text-primary underline">Thử lại</button>
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
          {landlord ? "Chưa có đề xuất giá nào đang chờ bạn trả lời." : "Bạn chưa gửi đề xuất giá nào."}
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group[0].listingId} className="space-y-2">
              {landlord ? <h3 className="text-sm font-semibold text-muted-foreground">{group[0].listingTitle}</h3> : null}
              <ul className="space-y-2">{group.map(card)}</ul>
            </div>
          ))}
          {totalPages > 1 && (
            <nav aria-label="Phân trang đề xuất giá" className="flex items-center justify-center gap-3 text-sm">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={`${btn} border border-border bg-card`}>Trước</button>
              <span className="font-semibold">Trang {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className={`${btn} border border-border bg-card`}>Sau</button>
            </nav>
          )}
        </div>
      )}
      {dialog}
    </section>
  );
}
