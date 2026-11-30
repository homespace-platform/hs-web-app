"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import VndMoneyInput from "@/components/ui/vnd-money-input";
import priceNegotiationService from "@/services/price-negotiation.service";
import { getApiErrorMessage } from "@/utils/apiError";
import type { PriceNegotiationResponse } from "@/types/price-negotiation.type";
import {
  NEGOTIATION_MESSAGE_MAX, QUICK_PROPOSAL_PERCENTS, allowedProposalRange, quickProposal, formatVnd, parseVnd, proposalRangeHint, validateProposal,
} from "@/lib/price-negotiation";

interface Props {
  listingId: string;
  listingTitle?: string;
  currentPrice: number;
  onClose: () => void;
  onCreated: (created: PriceNegotiationResponse) => void;
}

/** Small modal where a tenant proposes a lower monthly rent. Range is only a UX hint; the server decides. */
export default function ProposePriceDialog({ listingId, listingTitle, currentPrice, onClose, onCreated }: Props) {
  const titleId = useId(), messageId = useId();
  const [amountText, setAmountText] = useState("");
  const [message, setMessage] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const lock = useRef(false);
  const panel = useRef<HTMLFormElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  const range = allowedProposalRange(currentPrice);
  const error = validateProposal(currentPrice, parseVnd(amountText));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLInputElement>("input")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseVnd(amountText);
    if (error || amount === null) { setTouched(true); return; }
    if (lock.current) return;
    lock.current = true;
    setSubmitting(true);
    try {
      const created = await priceNegotiationService.create({ listingId, proposedAmount: amount, message: message.trim() || undefined });
      toast.success("Đã gửi đề xuất giá tới chủ nhà.");
      onCreated(created);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Chưa gửi được đề xuất giá. Vui lòng thử lại."));
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[20000] flex items-end justify-center sm:items-center sm:p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />
      <form
        ref={panel} onSubmit={submit} noValidate role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-md flex-col overflow-y-auto rounded-t-3xl border border-border bg-card text-card-foreground shadow-2xl sm:rounded-3xl"
      >
        <div className="space-y-1 px-5 pt-5">
          <h3 id={titleId} className="text-base font-bold">Đề xuất giá thuê</h3>
          {listingTitle ? <p className="line-clamp-2 text-sm text-muted-foreground">{listingTitle}</p> : null}
        </div>
        <div className="space-y-4 px-5 pt-4 text-sm">
          <div className="flex justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
            <span className="text-muted-foreground">Giá hiện tại</span>
            <strong>{formatVnd(currentPrice)}/tháng</strong>
          </div>
          <VndMoneyInput
            label="Giá bạn đề xuất (mỗi tháng)" value={amountText} onValueChange={setAmountText}
            min={range?.min ?? 0} max={range?.max ?? currentPrice} hint={proposalRangeHint(currentPrice)}
          />
          {range ? (
            <div role="group" aria-label="Chọn nhanh mức giảm" className="flex flex-wrap gap-2">
              {QUICK_PROPOSAL_PERCENTS.map((percent) => {
                const amount = quickProposal(currentPrice, percent);
                if (amount === null) return null;
                const selected = parseVnd(amountText) === amount;
                return (
                  <button key={percent} type="button" aria-pressed={selected} aria-label={`Giảm ${percent}%: ${formatVnd(amount)}`}
                    onClick={() => { setAmountText(String(amount)); setTouched(true); }}
                    className={`min-h-10 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}>
                    −{percent}%
                  </button>
                );
              })}
            </div>
          ) : null}
          {touched && error ? <p role="alert" className="text-xs font-semibold text-destructive">{error}</p> : null}
          <div>
            <label htmlFor={messageId} className="block text-xs font-medium">Lời nhắn cho chủ nhà (không bắt buộc)</label>
            <textarea
              id={messageId} value={message} rows={3} maxLength={NEGOTIATION_MESSAGE_MAX}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="VD: Mình thuê dài hạn, thanh toán đúng hạn..."
              className="mt-1 w-full resize-none rounded-xl border border-border bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">{message.length}/{NEGOTIATION_MESSAGE_MAX}</p>
          </div>
          <p className="text-xs text-muted-foreground">Chủ nhà có 72 giờ để trả lời. Mỗi tin bạn chỉ có một đề xuất đang chờ.</p>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-border bg-muted/30 px-5 py-4 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Quay lại
          </button>
          <button type="submit" disabled={submitting} className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60">
            {submitting ? "Đang gửi..." : "Gửi đề xuất"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
