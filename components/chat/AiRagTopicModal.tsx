"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { MessageCircleQuestion, X } from "lucide-react";
import type { AiRagTopic } from "@/data/ai-rag-topics";

export default function AiRagTopicModal({ topic, disabled, onPick, onClose }: {
  topic: AiRagTopic | null;
  disabled?: boolean;
  onPick: (question: string) => void;
  onClose: () => void;
}) {
  return <Dialog.Root open={topic !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
        <header className="flex items-start gap-3 border-b border-border px-4 py-3">
          <div className="min-w-0 flex-1">
            <Dialog.Title className="text-sm font-semibold text-foreground">{topic?.title}</Dialog.Title>
            <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">{topic?.desc}. Chọn một câu hỏi để gửi cho trợ lý AI.</Dialog.Description>
          </div>
          <Dialog.Close aria-label="Đóng" className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-muted"><X className="size-4" /></Dialog.Close>
        </header>
        <ul className="flex flex-col gap-1.5 overflow-y-auto p-3">
          {topic?.questions.map((question) => <li key={question}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => { onPick(question); onClose(); }}
              className="flex w-full items-start gap-2 rounded-xl border border-border/60 bg-background px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <MessageCircleQuestion className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{question}</span>
            </button>
          </li>)}
        </ul>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
