"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { TriangleAlert, X } from "lucide-react";
import keycloak from "@/lib/keycloak";
import { useAppSelector } from "@/store/hooks";
import { useProfileGate } from "@/hooks/useProfileGate";
import {
  PROFILE_BANNER_DISMISSED_KEY,
  dismissProfileBanner,
  isProfileBannerDismissed,
  missingItems,
  profileBannerSessionToken,
} from "@/lib/profile-gate";

/** Fixed under the 80px Header; an in-flow spacer keeps page content clear and `--hs-banner-h` lets other fixed layers (sidebar) follow. */
export default function ProfileCompletionBanner() {
  const authenticated = useAppSelector((state) => state.auth.authenticated);
  const userId = useAppSelector((state) => state.auth.userId);
  const { missing } = useProfileGate();
  const items = missingItems(missing);
  const sessionId =
    (keycloak.tokenParsed as { sid?: string; session_state?: string } | undefined)?.sid ??
    (keycloak.tokenParsed as { session_state?: string } | undefined)?.session_state ??
    keycloak.sessionId ??
    null;
  const sessionToken = authenticated ? profileBannerSessionToken(userId, sessionId) : null;

  const [dismissedToken, setDismissedToken] = useState<string | null>(null);
  const dismissed = Boolean(
    sessionToken && (dismissedToken === sessionToken || isProfileBannerDismissed(sessionToken)),
  );
  const visible = authenticated && items.length > 0 && !dismissed;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionToken) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === PROFILE_BANNER_DISMISSED_KEY) {
        setDismissedToken(event.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [sessionToken]);

  useEffect(() => {
    const el = ref.current;
    if (!visible || !el) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--hs-banner-h", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--hs-banner-h");
    };
  }, [visible]);

  const handleDismiss = () => {
    if (!sessionToken) return;
    dismissProfileBanner(sessionToken);
    setDismissedToken(sessionToken);
  };

  if (!visible) return null;

  return (
    <>
      <div
        ref={ref}
        role="status"
        className="fixed inset-x-0 top-20 z-40 border-b border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
      >
        <div className="relative mx-auto flex max-w-7xl items-start justify-center gap-2 px-10 py-2 text-center text-sm sm:px-12">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="min-w-0">
            <span className="font-semibold">Hoàn thiện hồ sơ để sử dụng dịch vụ HomeSpace: </span>
            {items.map((item) => item.label).join(", ")}.{" "}
            {/* Points at the first missing item; it moves to the next one as each is completed. */}
            <Link
              href={items[0].href}
              className="font-semibold underline underline-offset-2 hover:no-underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900 dark:focus-visible:outline-amber-200"
            >
              Cập nhật thông tin
            </Link>
          </p>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Đóng thông báo tạm thời"
            title="Đóng tạm thời (sẽ hiện lại khi đăng nhập lần sau)"
            className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex size-7 items-center justify-center rounded-lg text-amber-900/75 transition-colors hover:bg-amber-200/80 hover:text-amber-950 dark:text-amber-100/75 dark:hover:bg-amber-900/70 dark:hover:text-amber-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900 dark:focus-visible:outline-amber-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div aria-hidden="true" style={{ height: "var(--hs-banner-h, 0px)" }} />
    </>
  );
}
