"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import storage from "@/services/storage.service";

type LoadFile = (signal: AbortSignal) => Promise<Blob>;

export function useEvidencePreview() {
  const [load, setLoad] = useState<LoadFile | null>(null);
  return {
    open: (id: string, verifiedPdf?: LoadFile) =>
      setLoad(() => verifiedPdf ?? ((signal: AbortSignal) => storage.previewEvidence(id, signal))),
    preview: load && <EvidencePreview load={load} close={() => setLoad(null)} />,
  };
}

function EvidencePreview({ load, close }: { load: LoadFile; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState<{ url: string; type: string }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    load(controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      const type = blob.type.split(";")[0];
      if (!blob.size || !["image/jpeg", "image/png", "image/webp", "application/pdf", "video/mp4"].includes(type)) {
        setFailed(true);
        return;
      }
      url = URL.createObjectURL(blob);
      setFile({ url, type });
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [load, attempt]);

  return (
    <dialog ref={dialog} aria-label="Xem bằng chứng"
      className="fixed inset-0 m-auto w-[min(96vw,64rem)] max-w-none overflow-hidden rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-950/70"
      onCancel={event => { event.stopPropagation(); event.preventDefault(); close(); }}
      onKeyDown={event => event.stopPropagation()}
      onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) close(); }}>
      <header className="flex items-center justify-between px-5 py-2 text-slate-900">
        <h2 className="font-semibold">Xem bằng chứng</h2>
        <button type="button" aria-label="Đóng" onClick={close} className="rounded-full p-3 hover:bg-slate-100">
          <X size={20} />
        </button>
      </header>
      <div className="flex h-[min(78dvh,50rem)] items-center justify-center bg-slate-950 text-white">
        {failed ? <div role="alert" className="p-6 text-center">
          <p>Không mở được bằng chứng. Vui lòng kiểm tra kết nối và quyền truy cập.</p>
          <button type="button" className="mt-3 rounded-lg bg-white px-4 py-2 text-slate-900"
            onClick={() => { setFailed(false); setFile(undefined); setAttempt(n => n + 1); }}>Thử lại</button>
        </div> : !file ? <p role="status">Đang tải bằng chứng…</p>
          : file.type === "application/pdf" ? <iframe title="Bằng chứng PDF" src={file.url} className="h-full w-full" />
          : file.type === "video/mp4" ? <video controls playsInline src={file.url} className="h-full w-full" onError={() => setFailed(true)} />
          // eslint-disable-next-line @next/next/no-img-element -- private blob URLs are only available in this browser.
          : <img src={file.url} alt="Ảnh bằng chứng" className="h-full w-full object-contain" onError={() => setFailed(true)} />}
      </div>
    </dialog>
  );
}
