"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Building, ExternalLink, Eye, Loader2, X } from "lucide-react";
import { isAxiosError } from "axios";
import RentDetailView from "@/components/rent/RentDetailView";
import listingService from "@/services/listing.service";
import { useAuth } from "@/features/auth/useAuth";
import { toRentProperty } from "@/lib/listing-to-rent-property";
import {
  fetchListingBySlugForViewer,
  fetchListingForViewer,
  isUuid,
  listingDetailPath,
  stripHtmlSuffix,
} from "@/lib/listing-detail-access";
import type { ListingDetailResponse } from "@/types/listing.type";

const HOVER_DELAY_MS = 500;
const REOPEN_COOLDOWN_MS = 400;
const CACHE_TTL_MS = 5 * 60 * 1000;

const previewCache = new Map<string, { detail: ListingDetailResponse; cachedAt: number }>();

type PreviewTarget = {
  href: string;
  key: string;
  idOrSlug: string;
  mode: "id" | "slug";
};

function parseListingPreviewHref(rawHref: string | null): PreviewTarget | null {
  if (!rawHref) return null;
  let pathname = rawHref;
  try {
    const parsed = new URL(rawHref, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    pathname = parsed.pathname;
  } catch {
    return null;
  }
  const match = pathname.match(/^\/rent\/([^/?#]+)$/);
  if (!match) return null;
  let segment = "";
  try {
    segment = decodeURIComponent(match[1]);
  } catch {
    segment = match[1];
  }
  if (!segment) return null;
  const bare = stripHtmlSuffix(segment);
  if (!bare) return null;
  const mode: "id" | "slug" = isUuid(bare) ? "id" : "slug";
  return {
    href: pathname,
    key: `${mode}:${bare}`,
    idOrSlug: bare,
    mode,
  };
}

export default function ListingHoverPreviewProvider() {
  const { authenticated } = useAuth();
  const [target, setTarget] = useState<PreviewTarget | null>(null);
  const [detail, setDetail] = useState<ListingDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hoverTimerRef = useRef<number | null>(null);
  const activeAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const closedAtRef = useRef<number>(0);
  const targetOpenRef = useRef<boolean>(false);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    activeAnchorRef.current = null;
  }, []);

  const closePreview = useCallback(() => {
    clearHoverTimer();
    closedAtRef.current = Date.now();
    targetOpenRef.current = false;
    setTarget(null);
    setDetail(null);
    setErrorMessage(null);
    setLoading(false);
  }, [clearHoverTimer]);

  // Global delegated 0.5s hover detection for listing links inside chat / preview scopes
  useEffect(() => {
    const handleMouseOver = (event: MouseEvent) => {
      if (targetOpenRef.current) return;
      if (Date.now() - closedAtRef.current < REOPEN_COOLDOWN_MS) return;
      const el = event.target instanceof Element ? event.target : null;
      const anchor = el?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || !anchor.closest("[data-listing-preview-scope]")) return;
      if (anchor.closest("[data-disable-listing-hover-preview]")) return;
      if (activeAnchorRef.current === anchor) return;

      const parsed = parseListingPreviewHref(anchor.getAttribute("href"));
      if (!parsed) return;

      clearHoverTimer();
      activeAnchorRef.current = anchor;
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        activeAnchorRef.current = null;
        targetOpenRef.current = true;
        setTarget(parsed);
      }, HOVER_DELAY_MS);
    };

    const handleMouseOut = (event: MouseEvent) => {
      const anchor = activeAnchorRef.current;
      if (!anchor) return;
      const related = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      if (related && anchor.contains(related)) return;
      clearHoverTimer();
    };

    const handlePointerDown = () => {
      clearHoverTimer();
    };

    document.addEventListener("mouseover", handleMouseOver, true);
    document.addEventListener("mouseout", handleMouseOut, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      clearHoverTimer();
      document.removeEventListener("mouseover", handleMouseOver, true);
      document.removeEventListener("mouseout", handleMouseOut, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [clearHoverTimer]);

  // Escape key to close modal
  useEffect(() => {
    if (!target) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePreview();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, closePreview]);

  // Fetch listing details when target changes
  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    const cacheKey = `${authenticated ? "auth" : "pub"}:${target.key}`;
    const cached = previewCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      setDetail(cached.detail);
      setErrorMessage(null);
      setLoading(false);
      return;
    }

    setDetail(null);
    setErrorMessage(null);
    setLoading(true);

    void (async () => {
      try {
        const fetched =
          target.mode === "slug"
            ? await fetchListingBySlugForViewer(target.idOrSlug, authenticated, listingService)
            : await fetchListingForViewer(target.idOrSlug, authenticated, listingService);
        if (cancelled) return;
        if (!fetched) {
          setErrorMessage("Tin đăng không tồn tại hoặc không còn hiển thị công khai.");
          setLoading(false);
          return;
        }
        previewCache.set(cacheKey, { detail: fetched, cachedAt: Date.now() });
        setDetail(fetched);
        setLoading(false);
      } catch (error) {
        if (cancelled) return;
        const status = isAxiosError(error) ? error.response?.status : undefined;
        setErrorMessage(
          status === 404 || status === 403
            ? "Tin đăng không tồn tại hoặc bạn không có quyền xem."
            : "Chưa tải được xem nhanh tin đăng. Bạn có thể bấm “Chuyển đến” để mở trang chi tiết.",
        );
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [target, authenticated]);

  if (!target || typeof document === "undefined") return null;

  const destinationHref = detail ? listingDetailPath(detail) : target.href;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem nhanh chi tiết tin đăng"
      onClick={closePreview}
      style={{ zIndex: 1010 }}
      className="fixed inset-0 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-[2px] animate-in fade-in-0 duration-150"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex h-[min(84vh,700px)] w-[min(780px,95vw)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl animate-in zoom-in-95 duration-150"
      >
        {/* Sticky modal header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Eye className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                Xem nhanh tin đăng
              </p>
              <p className="truncate text-sm font-bold text-foreground">
                {detail?.title || "Đang tải thông tin..."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={destinationHref}
              target="_blank"
              rel="noopener noreferrer"
              prefetch={false}
              onClick={closePreview}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <span>Chuyển đến</span>
              <ExternalLink className="size-3.5" />
            </Link>
            <button
              type="button"
              onClick={closePreview}
              aria-label="Đóng xem nhanh"
              title="Đóng (Esc)"
              className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Scrollable read-only detail body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="size-7 animate-spin text-primary" />
              <p className="text-sm font-medium">Đang tải chi tiết tin đăng...</p>
            </div>
          ) : errorMessage || !detail ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Building className="size-6" />
              </div>
              <p className="max-w-sm text-sm font-medium text-foreground">
                {errorMessage || "Không tìm thấy thông tin tin đăng."}
              </p>
              <Link
                href={destinationHref}
                target="_blank"
                rel="noopener noreferrer"
                prefetch={false}
                onClick={closePreview}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90"
              >
                <span>Chuyển đến trang chi tiết</span>
                <ExternalLink className="size-3.5" />
              </Link>
            </div>
          ) : (
            <RentDetailView
              property={toRentProperty(detail)}
              previewMode
              showLandlordContact={false}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
