"use client";

import { useRef, useState } from "react";
import { CirclePlay, ExternalLink, X } from "lucide-react";

const videoId = "KJhQlcER8og";
const title = "Hướng dẫn ký số bằng VNPT SmartCA";

export default function SmartCaVideoGuide() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          setPlaying(true);
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/20 bg-card px-3 py-2 text-left text-sm font-semibold text-primary transition hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary"
      >
        <CirclePlay aria-hidden="true" className="h-5 w-5 shrink-0" />
        Video hướng dẫn ký số với VNPT SmartCA
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        onClose={() => setPlaying(false)}
        onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
        className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%_-_2rem)] max-w-3xl overflow-y-auto rounded-2xl bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/65"
      >
        <header className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <h2 className="text-base font-bold">{title}</h2>
          <button type="button" aria-label="Đóng video" onClick={() => dialog.current?.close()}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-muted">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        {playing && (
          <iframe
            title={title}
            className="block aspect-video w-full border-0 bg-black"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        )}
        <footer className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-muted-foreground sm:px-5">
          <span>VniTeach · Giáo viên 4.0</span>
          <a href={`https://youtu.be/${videoId}`} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            Xem trên YouTube <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        </footer>
      </dialog>
    </>
  );
}
