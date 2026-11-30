"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, ChevronRight, HandCoins, Home } from "lucide-react";
import { toast } from "sonner";
import { useActionDialog } from "@/components/common/ActionDialog";
import { PolicyDialog } from "@/components/common/PolicyDialog";
import UserAvatar from "@/components/common/UserAvatar";
import { useChatDemo } from "@/components/chat/ChatDemoProvider";
import { useAuth } from "@/features/auth/useAuth";
import priceNegotiationService from "@/services/price-negotiation.service";
import { getApiErrorMessage } from "@/utils/apiError";
import { chatConversationUrl } from "@/lib/chat-demo-state";
import { listingDetailPath } from "@/lib/listing-detail-access";
import { toneClasses } from "@/lib/rental-labels";
import type { PriceNegotiationResponse } from "@/types/price-negotiation.type";
import {
  NEGOTIATION_MESSAGE_MAX, NEGOTIATION_TABS, acceptConfirmLines, formatDateTime, formatDeadline, formatMillion, formatVnd, initials,
  priceDelta, statusPill, statusesForTab, tabForStatus, type NegotiationTab,
} from "@/lib/price-negotiation";

const PAGE_SIZE = 10;
const btn = "inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";
const btnOutline = `${btn} border border-border bg-card hover:bg-muted`;
type Item = PriceNegotiationResponse;

function ListingThumb({ item }: { item: Item }) {
  return item.listingThumbnailUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.listingThumbnailUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg border border-border object-cover" />
  ) : (
    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Home className="h-5 w-5" /></span>
  );
}

function ListingTitle({ item }: { item: Item }) {
  const title = item.listingTitle || "Tin cho thuê";
  return item.listingSlug ? (
    <Link href={listingDetailPath(item.listingId, item.listingSlug)} className="rounded font-semibold text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{title}</Link>
  ) : <span className="font-semibold text-foreground">{title}</span>;
}

/** Accept dialog body: counts the listing's other pending proposals when it opens; generic line while loading or on failure. */
function AcceptConfirmBody({ item }: { item: Item }) {
  const [others, setOthers] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    priceNegotiationService.getOwner({ listingId: item.listingId, status: "PENDING", size: 1 })
      .then((res) => { if (active) setOthers(Math.max(0, (res.totalElements ?? 0) - 1)); })
      .catch(() => { /* keep the generic line */ });
    return () => { active = false; };
  }, [item.listingId]);
  return <>{acceptConfirmLines(item.currentListingPrice, item.proposedAmount, others).map((line) => <p key={line}>{line}</p>)}</>;
}

/** "Đề xuất giá" tab body. RECEIVED = landlord (grouped by listing), SENT = renter. `highlightId` comes from ?negotiationId=. */
export default function PriceNegotiationSection({ mode, highlightId, onChanged }: { mode: "RECEIVED" | "SENT"; highlightId?: string | null; onChanged?: () => void }) {
  const router = useRouter();
  const { initialized, authenticated } = useAuth();
  const { openConversation } = useChatDemo();
  const { confirm, askReason, dialog } = useActionDialog();
  const landlord = mode === "RECEIVED";
  const [tab, setTab] = useState<NegotiationTab>("PENDING");
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [linkNote, setLinkNote] = useState("");
  const [linked, setLinked] = useState<Item | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const params = { status: statusesForTab(tab).join(","), page, size: PAGE_SIZE };
      const res = landlord ? await priceNegotiationService.getOwner(params) : await priceNegotiationService.getMy(params);
      setItems(res.result ?? []);
      setTotalPages(Math.max(1, res.totalPages ?? 1));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [landlord, tab, page]);

  useEffect(() => {
    if (!initialized || !authenticated) return;
    void load();
  }, [initialized, authenticated, load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Deep link: load the proposal by id, open the sub-tab holding its status and pin it on top of that tab.
  useEffect(() => {
    if (!highlightId || !initialized || !authenticated) return;
    let active = true;
    priceNegotiationService.getById(highlightId)
      .then((item) => {
        if (!active) return;
        const target = tabForStatus(item.status);
        if (!target) throw new Error("unknown status");
        setLinked(item);
        setTab(target);
        setPage(1);
        setOpenId(item.id);
        setLinkNote("Đề xuất giá bạn mở từ liên kết được đánh dấu bên dưới.");
      })
      .catch(() => { if (active) setLinkNote("Không tìm thấy đề xuất giá này trong danh sách của bạn. Đề xuất có thể đã cũ hoặc không thuộc tài khoản này."); });
    return () => { active = false; };
  }, [highlightId, initialized, authenticated]);

  // The linked proposal goes first on its own sub-tab, whatever page is open; a fresher copy from the page wins.
  const pinned = linked && tabForStatus(linked.status) === tab ? (items.find((item) => item.id === linked.id) ?? linked) : null;
  const shown = pinned ? [pinned, ...items.filter((item) => item.id !== pinned.id)] : items;
  const pinnedId = pinned?.id;

  useEffect(() => {
    if (!pinnedId || loading) return;
    document.getElementById(`negotiation-${pinnedId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [pinnedId, loading]);

  const act = async (item: Item, task: () => Promise<unknown>, success: string, fallback: string) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await task();
      toast.success(success);
    } catch (err) {
      toast.error(getApiErrorMessage(err, fallback));
    } finally {
      setBusyId(null);
      if (item.id === linked?.id) setLinked(await priceNegotiationService.getById(item.id).catch(() => null));
      await load();
      onChanged?.();
    }
  };

  const accept = async (item: Item) => {
    setOpenId(null);
    const ok = await confirm({
      title: "Chấp nhận đề xuất giá", confirmLabel: "Chấp nhận", cancelLabel: "Quay lại",
      description: <AcceptConfirmBody item={item} />,
    });
    if (ok) await act(item, () => priceNegotiationService.accept(item.id), "Đã chấp nhận đề xuất và cập nhật giá tin.", "Chưa chấp nhận được đề xuất. Vui lòng thử lại.");
  };

  const reject = async (item: Item) => {
    setOpenId(null);
    const reason = await askReason({
      title: "Từ chối đề xuất giá", minLength: 0, maxLength: NEGOTIATION_MESSAGE_MAX, label: "Lý do từ chối (không bắt buộc)", tone: "danger", confirmLabel: "Từ chối",
      description: <>Từ chối đề xuất {formatVnd(item.proposedAmount)}/tháng của <strong>{item.renterName || "khách thuê"}</strong>.</>,
    });
    if (reason !== null) await act(item, () => priceNegotiationService.reject(item.id, reason.trim()), "Đã từ chối đề xuất.", "Chưa từ chối được đề xuất. Vui lòng thử lại.");
  };

  const cancel = async (item: Item) => {
    setOpenId(null);
    const ok = await confirm({
      title: "Hủy đề xuất giá?", tone: "danger", confirmLabel: "Hủy đề xuất", cancelLabel: "Giữ đề xuất",
      description: "Chủ nhà sẽ không còn thấy đề xuất này nữa.",
    });
    if (ok) await act(item, () => priceNegotiationService.cancel(item.id), "Đã hủy đề xuất giá.", "Chưa hủy được đề xuất. Vui lòng thử lại.");
  };

  const chat = async (item: Item) => {
    setOpenId(null);
    const conversationId = await openConversation({
      contact: { id: item.renterId, name: item.renterName || "Khách thuê", avatar: item.renterAvatarUrl ?? undefined, role: "Khách thuê" },
    });
    if (conversationId) router.push(chatConversationUrl(conversationId));
  };

  const changeTab = (next: NegotiationTab) => {
    setTab(next);
    setPage(1);
    setLoading(true);
  };

  const badge = (item: Item) => {
    const deadline = formatDeadline(item.respondBy, now);
    const pill = statusPill(item.status, landlord ? "OWNER" : "RENTER");
    return item.status === "PENDING" && deadline.left ? (
      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${toneClasses.warning}`}>{deadline.left}</span>
    ) : (
      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${toneClasses[pill.tone]}`}>{pill.label}</span>
    );
  };

  // One card per proposal: listing, proposed price and status (plus the renter for a landlord). Details and actions open in a dialog.
  const row = (item: Item) => {
    const delta = priceDelta(item.currentListingPrice, item.proposedAmount);
    const highlighted = item.id === highlightId;
    const name = item.renterName || "Khách thuê";
    return (
      <li key={item.id} id={`negotiation-${item.id}`} aria-current={highlighted ? "true" : undefined}>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpenId(item.id)}
          className={`flex h-full w-full flex-col gap-3 rounded-xl border bg-card p-3 text-left text-sm transition hover:border-primary/50 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${highlighted ? "border-primary ring-2 ring-primary/30" : "border-border"}`}>
          <span className="flex items-start gap-3">
            <ListingThumb item={item} />
            <span className="line-clamp-2 min-w-0 flex-1 font-semibold text-foreground">{item.listingTitle || "Tin cho thuê"}</span>
          </span>
          <span className="flex items-end justify-between gap-2">
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground">Đề xuất</span>
              <span className="text-foreground"><strong className="text-base">{formatMillion(item.proposedAmount)}</strong>/tháng</span>
              {delta.text ? <span className="ml-1.5 text-xs font-semibold text-primary">{delta.text}</span> : null}
            </span>
            {badge(item)}
          </span>
          <span className="mt-auto flex items-center gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
            {landlord ? (
              <>
                <UserAvatar src={item.renterAvatarUrl} name={name} fallbackText={initials(item.renterName)} sizeClassName="h-6 w-6 text-[10px]" />
                <span className="truncate font-medium text-foreground">{name}</span>
                {item.renterVerified ? <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Đã xác minh danh tính" /> : null}
              </>
            ) : <span>Xem chi tiết</span>}
            <ChevronRight className="ml-auto h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
        </button>
      </li>
    );
  };

  const opened = openId ? (shown.find((item) => item.id === openId) ?? (linked?.id === openId ? linked : null)) : null;

  const detail = (item: Item) => {
    const pending = item.status === "PENDING";
    const delta = priceDelta(item.currentListingPrice, item.proposedAmount);
    const rejected = item.status === "REJECTED" || item.status === "AUTO_REJECTED";
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3"><ListingThumb item={item} /><div className="min-w-0"><ListingTitle item={item} /></div></div>
        {landlord ? (
          <div className="flex items-center gap-3">
            <UserAvatar src={item.renterAvatarUrl} name={item.renterName || "Khách thuê"} fallbackText={initials(item.renterName)} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{item.renterName || "Khách thuê"}</p>
              {item.renterVerified ? (
                <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${toneClasses.success}`}>
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />Đã xác minh danh tính
                </span>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            Giá tin <s className="text-muted-foreground">{formatMillion(item.currentListingPrice)}</s> → Đề xuất{" "}
            <strong className="text-foreground">{formatMillion(item.proposedAmount)}</strong>/tháng
          </span>
          {delta.text ? <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${toneClasses.info}`}>{delta.text}</span> : null}
          {badge(item)}
        </div>
        {item.message?.trim() ? (
          <figure className="space-y-1">
            <figcaption className="text-xs font-semibold text-muted-foreground">Lời nhắn của khách</figcaption>
            <blockquote className="break-words border-l-4 border-primary/40 bg-muted/40 p-2.5 italic">{item.message}</blockquote>
          </figure>
        ) : null}
        {rejected && item.rejectReason ? <p className="text-muted-foreground">Lý do: {item.rejectReason}</p> : null}
        <p className="text-xs text-muted-foreground">
          {pending ? formatDeadline(item.respondBy, now).text : item.respondedAt ? `Cập nhật ${formatDateTime(item.respondedAt)}` : `Gửi ${formatDateTime(item.createdAt)}`}
        </p>
      </div>
    );
  };

  const actions = (item: Item) =>
    item.status === "ACCEPTED" && !landlord ? (
      <>
        <button type="button" onClick={() => setOpenId(null)} className={btnOutline}>Đóng</button>
        {/* The listing already shows the agreed price; the form opens there with it. */}
        <Link href={`${listingDetailPath(item.listingId, item.listingSlug)}?action=rental-request`}
          className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}>Gửi yêu cầu thuê</Link>
      </>
    ) : item.status !== "PENDING" ? (
      <button type="button" onClick={() => setOpenId(null)} className={btnOutline}>Đóng</button>
    ) : landlord ? (
      <>
        <button type="button" onClick={() => void chat(item)} className={btnOutline}>Nhắn tin</button>
        <button type="button" disabled={busyId !== null} onClick={() => void reject(item)} className={btnOutline}>Từ chối</button>
        <button type="button" disabled={busyId !== null} onClick={() => void accept(item)} className={`${btn} bg-primary text-primary-foreground hover:bg-primary/90`}>Chấp nhận</button>
      </>
    ) : (
      <button type="button" disabled={busyId !== null} onClick={() => void cancel(item)} className={btnOutline}>Hủy đề xuất</button>
    );

  return (
    <section aria-label="Đề xuất giá" className="space-y-4">
      <div role="group" aria-label="Lọc đề xuất theo trạng thái" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {NEGOTIATION_TABS.map((t) => (
          <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => changeTab(t.key)}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              tab === t.key ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <p aria-live="polite" className={linkNote ? "rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm" : "sr-only"}>{linkNote}</p>
      {loading ? (
        <div role="status" aria-label="Đang tải đề xuất giá" className="h-24 animate-pulse rounded-xl border border-border bg-card/60" />
      ) : failed ? (
        <p role="alert" className="text-sm text-muted-foreground">
          Chưa tải được đề xuất giá. <button type="button" onClick={() => void load()} className="font-semibold text-primary underline">Thử lại</button>
        </p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">Không có đề xuất giá nào ở mục này.</p>
      ) : (
        <div className="space-y-5">
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.map(row)}</ul>
          {totalPages > 1 && (
            <nav aria-label="Phân trang đề xuất giá" className="flex items-center justify-center gap-3 text-sm">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className={btnOutline}>Trước</button>
              <span className="font-semibold">Trang {page} / {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className={btnOutline}>Sau</button>
            </nav>
          )}
        </div>
      )}
      <PolicyDialog open={opened !== null} onClose={() => setOpenId(null)} title="Chi tiết đề xuất giá" icon={<HandCoins className="h-5 w-5" />}
        footer={opened ? actions(opened) : null}>
        {opened ? detail(opened) : null}
      </PolicyDialog>
      {dialog}
    </section>
  );
}
