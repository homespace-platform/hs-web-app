"use client";

import React, { useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { useChatDemo } from "@/components/chat/ChatDemoProvider";
import FloatingChatDock from "@/components/chat/FloatingChatDock";

export default function FloatingChatButton() {
  const pathname = usePathname();
  const { currentUserId, conversations } = useChatDemo();
  const [isHovered, setIsHovered] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // Ẩn khung chat nổi khi đang ở trang /chat hoặc /kyc (toàn màn hình)
  if (pathname === "/chat" || pathname.startsWith("/chat/") || pathname === "/kyc") {
    return null;
  }

  const unreadCount = currentUserId
    ? conversations.reduce((total, conversation) => total + conversation.unreadCount, 0)
    : 0;

  return (
    <>
      {isOpen ? (
        <FloatingChatDock onClose={() => setIsOpen(false)} />
      ) : (
        <div className="fixed bottom-28 right-6 z-40 flex items-center gap-3 select-none pointer-events-none">
          {/* Tooltip gợi ý khi hover */}
          {isHovered && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-card/95 backdrop-blur-md border border-border shadow-md text-foreground text-xs font-bold pointer-events-none animate-in fade-in-50 duration-150">
              <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
              <span>Trò chuyện & Trợ lý AI</span>
            </div>
          )}

          {/* Nút Chat tròn nổi bật ở góc dưới bên phải */}
          <button
            type="button"
            onClick={() => {
              setIsHovered(false);
              setIsOpen(true);
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="pointer-events-auto relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary hover:bg-primary/95 text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center cursor-pointer border-2 border-white/80 dark:border-white/20 group p-1"
            title="Mở khung trò chuyện nhanh"
            aria-label={unreadCount > 0 ? `Mở trò chuyện, ${unreadCount} tin nhắn chưa đọc` : "Mở trò chuyện"}
          >
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-1 shadow-xs overflow-hidden">
              <Image
                src="/logo/ai/homespace-ai-logo-removebg.png"
                alt="HomeSpace Assistant AI"
                width={40}
                height={40}
                className="w-full h-full object-contain filter drop-shadow-xs group-hover:scale-110 transition-transform duration-200"
                unoptimized
              />
            </div>

            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-background shadow-sm">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
        </div>
      )}
    </>
  );
}
