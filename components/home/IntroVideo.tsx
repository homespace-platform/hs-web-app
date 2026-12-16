"use client";

import { useEffect, useRef, useState } from "react";
import { Play, X } from "lucide-react";

// Video nằm trên S3; thiếu link hoặc link lỗi thì ẩn cả section.
const LOOP_SRC = process.env.NEXT_PUBLIC_INTRO_LOOP_VIDEO_URL;
const VOICE_SRC = process.env.NEXT_PUBLIC_INTRO_VOICE_VIDEO_URL;

export default function IntroVideo() {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const loopRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Lỗi tải có thể xảy ra trước khi React gắn onError (video render sẵn từ server).
    const v = loopRef.current;
    if (v && (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE)) {
      setFailed(true);
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      loopRef.current?.pause();
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!LOOP_SRC || !VOICE_SRC || failed) return null;

  return (
    <section className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full pt-10">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Xem video giới thiệu HomeSpace có thuyết minh"
        className="group relative block w-full overflow-hidden rounded-2xl border border-border shadow-sm aspect-[21/9] sm:aspect-[24/9] bg-slate-900"
      >
        <video
          ref={loopRef}
          src={LOOP_SRC}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setFailed(true)}
          preload="metadata"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/10 to-transparent" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-primary shadow-lg transition-transform group-hover:scale-110">
            <Play className="h-6 w-6 translate-x-0.5 fill-current" />
          </span>
          <span className="text-sm sm:text-base font-semibold drop-shadow">
            Xem video giới thiệu HomeSpace
          </span>
        </div>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Video giới thiệu HomeSpace"
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng video"
              className="absolute -top-11 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30"
            >
              <X className="h-5 w-5" />
            </button>
            <video
              src={VOICE_SRC}
              controls
              autoPlay
              playsInline
              onError={() => setFailed(true)}
              className="max-h-[85vh] w-full rounded-xl bg-black"
            />
          </div>
        </div>
      )}
    </section>
  );
}
