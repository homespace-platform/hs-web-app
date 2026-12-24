"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import axios from "axios";
import {
  ExternalLink,
  Loader2,
  MessageSquare,
  Minus,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import AiChatWindow from "@/components/chat/AiChatWindow";
import ChatWindow from "@/components/chat/ChatWindow";
import UserAvatar from "@/components/common/UserAvatar";
import { useChatDemo } from "@/components/chat/ChatDemoProvider";
import { useAuth } from "@/features/auth/useAuth";
import { aiService, guestAiService } from "@/services/ai.service";
import { aiConversationHref, toAiSession } from "@/lib/ai-conversation";
import { chatConversationUrl, listingToAttach } from "@/lib/chat-demo-state";
import { handleAssistantPause, useAssistantNotice } from "@/lib/assistant-status";
import { guestChatState, isGuestLoginRequired } from "@/lib/guest-ai-session";
import { getApiErrorMessage } from "@/utils/apiError";
import type { AiChatSession, ChatMessage } from "@/types/chat.type";

type ActiveTarget =
  | { kind: "ai"; id: string | null }
  | { kind: "direct"; id: string };

interface FloatingChatDockProps {
  onClose: () => void;
}

export default function FloatingChatDock({ onClose }: FloatingChatDockProps) {
  const { profile, authenticated, initialized, login } = useAuth();
  const ownerKey = !initialized ? null : authenticated ? profile?.id ?? null : "guest";
  const ownerRef = useRef(ownerKey);
  useLayoutEffect(() => {
    ownerRef.current = ownerKey;
    return () => {
      ownerRef.current = null;
    };
  }, [ownerKey]);

  useEffect(() => {
    if (ownerKey === "guest") return guestChatState.retain();
  }, [ownerKey]);

  const chatApi = authenticated ? aiService : guestAiService;
  const customerName = authenticated
    ? [profile?.lastName, profile?.firstName].filter(Boolean).join(" ").trim() || profile?.username || null
    : null;
  const isAdmin = authenticated && ["ADMIN", "ROLE_ADMIN"].includes(profile?.role?.toUpperCase() || "");

  const {
    currentUserId,
    conversations: directConversations,
    sendMessage: sendDirectMessage,
    pendingListings,
    clearPendingListing,
    toggleHideConversation,
    togglePinConversation,
    updateParticipantRole,
    loadConversationMessages,
    setActiveConversationId,
    manageMessage,
  } = useChatDemo();

  const assistantNotice = useAssistantNotice();
  const [aiSessions, setAiSessions] = useState<AiChatSession[]>([]);
  const [isInitializingAi, setIsInitializingAi] = useState(true);
  const [loadingAiSessionId, setLoadingAiSessionId] = useState<string | null>(null);
  const [pendingAiSessionId, setPendingAiSessionId] = useState<string | null>(null);
  const [deletingAiSessionId, setDeletingAiSessionId] = useState<string | null>(null);
  const [isCreatingAi, setIsCreatingAi] = useState(false);
  const [activeTarget, setActiveTarget] = useState<ActiveTarget>({ kind: "ai", id: null });
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const initializedForOwnerRef = useRef<string | null>(null);
  const sendInFlightRef = useRef(false);

  const visibleDirectConversations = useMemo(() => {
    return directConversations
      .filter((conv) => !conv.isHidden)
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
  }, [directConversations]);

  const totalDirectUnread = useMemo(
    () => (currentUserId ? visibleDirectConversations.reduce((sum, c) => sum + c.unreadCount, 0) : 0),
    [currentUserId, visibleDirectConversations],
  );

  // Load AI conversations when dock mounts or auth identity changes
  useEffect(() => {
    if (!ownerKey) {
      initializedForOwnerRef.current = null;
      setAiSessions([]);
      setIsInitializingAi(true);
      return;
    }
    if (initializedForOwnerRef.current === ownerKey) return;
    const requestOwner = ownerKey;
    initializedForOwnerRef.current = requestOwner;
    let cancelled = false;
    let completed = false;
    setIsInitializingAi(true);

    void (async () => {
      try {
        const list = await chatApi.listConversations();
        if (cancelled || ownerRef.current !== requestOwner) return;
        if (list.length > 0) {
          const first = list[0];
          try {
            const detail = await chatApi.getConversation(first.id);
            if (cancelled || ownerRef.current !== requestOwner) return;
            setAiSessions(list.map((item) => (item.id === first.id ? toAiSession(detail) : toAiSession(item))));
            setActiveTarget((prev) => (prev.kind === "ai" ? { kind: "ai", id: first.id } : prev));
          } catch {
            if (cancelled || ownerRef.current !== requestOwner) return;
            setAiSessions(list.map(toAiSession));
            setActiveTarget((prev) => (prev.kind === "ai" ? { kind: "ai", id: first.id } : prev));
          }
        } else if (authenticated) {
          setAiSessions([]);
          setActiveTarget((prev) => (prev.kind === "ai" ? { kind: "ai", id: null } : prev));
        } else {
          const fresh = await chatApi.createConversation();
          if (cancelled || ownerRef.current !== requestOwner) return;
          setAiSessions([toAiSession(fresh)]);
          setActiveTarget((prev) => (prev.kind === "ai" ? { kind: "ai", id: fresh.id } : prev));
        }
      } catch (error) {
        if (cancelled || ownerRef.current !== requestOwner) return;
        initializedForOwnerRef.current = null;
        toast.error(getApiErrorMessage(error, "Không tải được lịch sử trợ lý AI."));
      } finally {
        if (!cancelled) {
          completed = true;
          setIsInitializingAi(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (!completed && initializedForOwnerRef.current === requestOwner) {
        initializedForOwnerRef.current = null;
      }
    };
  }, [ownerKey, chatApi, authenticated]);

  // Sync active direct conversation with ChatDemoProvider for read receipts & message loading
  const selectedDirectId = activeTarget.kind === "direct" ? activeTarget.id : null;
  useEffect(() => {
    if (authenticated && selectedDirectId) {
      void loadConversationMessages(selectedDirectId);
    }
  }, [authenticated, selectedDirectId, loadConversationMessages]);

  useEffect(() => {
    setActiveConversationId(authenticated && selectedDirectId ? selectedDirectId : null);
    return () => setActiveConversationId(null);
  }, [authenticated, selectedDirectId, setActiveConversationId]);

  const handleSelectAiSession = useCallback(
    async (sessionId: string | null) => {
      setActiveTarget({ kind: "ai", id: sessionId });
      setMobileShowThread(true);
      if (!sessionId || !ownerKey) return;
      const existing = aiSessions.find((s) => s.id === sessionId);
      if (existing?.messagesLoaded) return;
      const requestOwner = ownerKey;
      setLoadingAiSessionId(sessionId);
      try {
        const detail = await chatApi.getConversation(sessionId);
        if (ownerRef.current !== requestOwner) return;
        setAiSessions((prev) => prev.map((s) => (s.id === sessionId ? toAiSession(detail) : s)));
      } catch (error) {
        if (ownerRef.current === requestOwner) {
          toast.error(getApiErrorMessage(error, "Không tải được nội dung cuộc trò chuyện AI."));
        }
      } finally {
        if (ownerRef.current === requestOwner) {
          setLoadingAiSessionId((cur) => (cur === sessionId ? null : cur));
        }
      }
    },
    [aiSessions, chatApi, ownerKey],
  );

  const handleCreateNewAiSession = useCallback(async (): Promise<string | null> => {
    if (!ownerKey || isInitializingAi || isCreatingAi) return null;
    if (!authenticated) {
      setActiveTarget({ kind: "ai", id: aiSessions[0]?.id ?? null });
      setMobileShowThread(true);
      return aiSessions[0]?.id ?? null;
    }
    const existingEmpty = aiSessions.find((s) => s.messages.length === 0 && s.title === "Đoạn chat mới");
    if (existingEmpty) {
      setActiveTarget({ kind: "ai", id: existingEmpty.id });
      setMobileShowThread(true);
      return existingEmpty.id;
    }
    const requestOwner = ownerKey;
    setIsCreatingAi(true);
    try {
      const fresh = await chatApi.createConversation();
      if (ownerRef.current !== requestOwner) return null;
      const mapped = toAiSession(fresh);
      setAiSessions((prev) => [mapped, ...prev]);
      setActiveTarget({ kind: "ai", id: mapped.id });
      setMobileShowThread(true);
      return mapped.id;
    } catch (error) {
      if (ownerRef.current === requestOwner) {
        toast.error(getApiErrorMessage(error, "Không tạo được cuộc trò chuyện AI mới."));
      }
      return null;
    } finally {
      if (ownerRef.current === requestOwner) setIsCreatingAi(false);
    }
  }, [ownerKey, isInitializingAi, isCreatingAi, authenticated, aiSessions, chatApi]);

  const handleDeleteAiSession = useCallback(
    async (sessionId: string) => {
      if (!ownerKey || !authenticated || deletingAiSessionId || pendingAiSessionId === sessionId) return;
      const requestOwner = ownerKey;
      setDeletingAiSessionId(sessionId);
      try {
        await chatApi.deleteConversation(sessionId);
        if (ownerRef.current !== requestOwner) return;
        const remaining = aiSessions.filter((s) => s.id !== sessionId);
        setAiSessions(remaining);
        if (activeTarget.kind === "ai" && activeTarget.id === sessionId) {
          const next = remaining[0] ?? null;
          setActiveTarget({ kind: "ai", id: next?.id ?? null });
          if (next && !next.messagesLoaded) {
            void handleSelectAiSession(next.id);
          }
        }
        toast.success("Đã xoá cuộc trò chuyện AI.");
      } catch (error) {
        if (ownerRef.current === requestOwner) {
          toast.error(getApiErrorMessage(error, "Không xoá được cuộc trò chuyện AI."));
        }
      } finally {
        if (ownerRef.current === requestOwner) {
          setDeletingAiSessionId((cur) => (cur === sessionId ? null : cur));
        }
      }
    },
    [
      activeTarget,
      aiSessions,
      authenticated,
      chatApi,
      deletingAiSessionId,
      handleSelectAiSession,
      ownerKey,
      pendingAiSessionId,
    ],
  );

  const handleSendAiMessage = useCallback(
    async (sessionId: string, text: string) => {
      if (sendInFlightRef.current || isInitializingAi || !ownerKey) return;
      if (!authenticated && !guestChatState.canAsk(text)) return;
      const requestOwner = ownerKey;
      sendInFlightRef.current = true;

      let targetSessionId = sessionId;
      if (!targetSessionId || !aiSessions.some((s) => s.id === targetSessionId)) {
        const createdId = await handleCreateNewAiSession();
        if (!createdId || ownerRef.current !== requestOwner) {
          sendInFlightRef.current = false;
          return;
        }
        targetSessionId = createdId;
      }

      setPendingAiSessionId(targetSessionId);
      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
      const userMsg: ChatMessage = {
        id: `mini-user-${Date.now()}`,
        sender: "me",
        content: text,
        timestamp: timeStr,
        dateGroup: "Hôm nay",
        status: "read",
      };

      setAiSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                title: s.title === "Đoạn chat mới" ? text.slice(0, 60) : s.title,
                messages: [...s.messages, userMsg],
                messagesLoaded: true,
              }
            : s,
        ),
      );

      try {
        const reply = await chatApi.ask(text, targetSessionId);
        if (ownerRef.current !== requestOwner) return;
        const replyNow = new Date();
        const replyTime = `${replyNow.getHours().toString().padStart(2, "0")}:${replyNow.getMinutes().toString().padStart(2, "0")}`;
        const aiMsg: ChatMessage = {
          id: `mini-ai-${Date.now()}`,
          sender: "them",
          content: reply.answer,
          timestamp: replyTime,
          dateGroup: "Hôm nay",
          status: "read",
          aiStatus: reply.status,
          listingIds: reply.listingIds,
          listingPositions: reply.listingPositions,
          contractCards: reply.contractCards,
          appointmentCards: reply.appointmentCards,
          dataSources: reply.dataSources,
          suggestedQuestions: reply.suggestedQuestions,
        };
        setAiSessions((prev) =>
          prev.map((s) => (s.id === targetSessionId ? { ...s, messages: [...s.messages, aiMsg] } : s)),
        );
      } catch (error) {
        if (ownerRef.current !== requestOwner) return;
        if (handleAssistantPause(error) || isGuestLoginRequired(error)) {
          setAiSessions((prev) =>
            prev.map((s) =>
              s.id === targetSessionId ? { ...s, messages: s.messages.filter((m) => m.id !== userMsg.id) } : s,
            ),
          );
          return;
        }
        const errorMessage =
          axios.isAxiosError(error) && [502, 503, 504].includes(error.response?.status ?? 0)
            ? "Trợ lý AI đang khởi động hoặc tạm gián đoạn. Vui lòng thử lại sau ít phút."
            : getApiErrorMessage(error, "Không thể kết nối trợ lý AI. Vui lòng thử lại sau.");
        setAiSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: [
                    ...s.messages,
                    {
                      id: `mini-ai-err-${Date.now()}`,
                      sender: "them",
                      content: errorMessage,
                      timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
                      status: "read",
                    },
                  ],
                }
              : s,
          ),
        );
      } finally {
        sendInFlightRef.current = false;
        if (ownerRef.current === requestOwner) setPendingAiSessionId(null);
      }
    },
    [aiSessions, authenticated, chatApi, handleCreateNewAiSession, isInitializingAi, ownerKey],
  );

  const activeAiSession =
    activeTarget.kind === "ai" && activeTarget.id
      ? aiSessions.find((s) => s.id === activeTarget.id) || null
      : null;

  const activeDirectConversation =
    activeTarget.kind === "direct"
      ? directConversations.find((c) => c.id === activeTarget.id) || null
      : null;

  const fullChatHref =
    activeTarget.kind === "direct" && activeDirectConversation
      ? chatConversationUrl(activeDirectConversation.id)
      : activeAiSession?.id
      ? aiConversationHref(activeAiSession.id)
      : "/chat";

  return (
    <section
      aria-label="Khung trò chuyện nhanh"
      data-disable-listing-hover-preview=""
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex h-[min(660px,calc(100vh-3.5rem))] w-[min(680px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-4 duration-200"
    >
      {/* Top Dock Bar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MessageSquare className="size-4" />
          </div>
          <span className="truncate text-sm font-bold text-foreground">Tin nhắn</span>
          {totalDirectUnread > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
              {totalDirectUnread > 99 ? "99+" : totalDirectUnread}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href={fullChatHref}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
            title="Mở trang trò chuyện đầy đủ"
          >
            <span>Trang /chat</span>
            <ExternalLink className="size-3.5" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Thu gọn khung chat"
            title="Thu gọn"
            className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <Minus className="size-4" />
          </button>
        </div>
      </div>

      {/* Main Split Body: Left Conversation List | Right Active Chat */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside
          aria-label="Danh sách cuộc trò chuyện"
          className={`${
            mobileShowThread ? "hidden md:flex" : "flex"
          } w-full md:w-[205px] shrink-0 flex-col border-r border-border bg-card/50 overflow-hidden`}
        >
          <div className="flex-1 overflow-y-auto overscroll-contain p-2 space-y-3">
            {/* Section 1: AI Conversations (Always at Top) */}
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                  <Sparkles className="size-3" />
                  Trợ lý AI
                </span>
                {authenticated && (
                  <button
                    type="button"
                    onClick={() => void handleCreateNewAiSession()}
                    disabled={!!assistantNotice || isCreatingAi || isInitializingAi}
                    className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/10 disabled:opacity-50 cursor-pointer"
                    title="Tạo cuộc trò chuyện AI mới"
                  >
                    <Plus className="size-3" />
                    <span>Mới</span>
                  </button>
                )}
              </div>

              {assistantNotice && <p role="status" className="px-2 py-2 text-xs md:hidden">{assistantNotice}</p>}
              <div className="max-h-[210px] space-y-0.5 overflow-y-auto overscroll-contain pr-0.5">
                {isInitializingAi ? (
                  <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin text-primary" />
                    <span>Đang tải trợ lý AI...</span>
                  </div>
                ) : aiSessions.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleSelectAiSession(null)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer ${
                      activeTarget.kind === "ai"
                        ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                        : "hover:bg-muted/70 text-foreground"
                    }`}
                  >
                    <div className="relative size-6 shrink-0 rounded-full border border-primary/25 bg-white p-0.5">
                      <Image
                        src="/logo/ai/homespace-ai-logo-removebg.png"
                        alt="HomeSpace AI"
                        width={20}
                        height={20}
                        className="h-full w-full object-contain"
                        unoptimized
                      />
                      {!assistantNotice && <span className="absolute -bottom-0.5 -right-0.5 size-1.5 rounded-full bg-emerald-500 ring-1 ring-card" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">HomeSpace AI</p>
                    </div>
                  </button>
                ) : (
                  aiSessions.map((session) => {
                    const isSelected = activeTarget.kind === "ai" && activeTarget.id === session.id;
                    const isDeleting = deletingAiSessionId === session.id;
                    return (
                      <div
                        key={session.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => void handleSelectAiSession(session.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleSelectAiSession(session.id);
                          }
                        }}
                        className={`group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                            : "hover:bg-muted/70 text-foreground"
                        }`}
                      >
                        <div className="relative size-5 shrink-0 rounded-full border border-primary/20 bg-white p-0.5">
                          <Image
                            src="/logo/ai/homespace-ai-logo-removebg.png"
                            alt="HomeSpace AI"
                            width={16}
                            height={16}
                            className="h-full w-full object-contain"
                            unoptimized
                          />
                        </div>
                        <p className="min-w-0 flex-1 truncate text-xs font-medium">
                          {session.title || "HomeSpace AI"}
                        </p>
                        {session.isPinned && <Pin className="size-3 shrink-0 text-primary/70" />}
                        {authenticated && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteAiSession(session.id);
                            }}
                            disabled={Boolean(deletingAiSessionId) || pendingAiSessionId === session.id}
                            aria-label={`Xoá cuộc trò chuyện ${session.title || "HomeSpace AI"}`}
                            title="Xoá cuộc trò chuyện"
                            className="shrink-0 rounded p-0.5 text-muted-foreground/70 opacity-70 transition-colors hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 disabled:opacity-40 cursor-pointer"
                          >
                            {isDeleting ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Trash2 className="size-3" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Visual Divider between AI & Human Conversations */}
            <div className="border-t border-border/80 pt-3">
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Users className="size-3" />
                  Hội thoại khác
                </span>
                {totalDirectUnread > 0 && (
                  <span className="rounded-full bg-rose-600/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    {totalDirectUnread} mới
                  </span>
                )}
              </div>

              {!authenticated ? (
                <div className="mx-1 rounded-xl border border-dashed border-border bg-muted/30 p-3 text-center">
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Đăng nhập để nhắn tin trực tiếp với chủ nhà hoặc khách thuê.
                  </p>
                  <button
                    type="button"
                    onClick={() => login()}
                    className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
                  >
                    Đăng nhập
                  </button>
                </div>
              ) : visibleDirectConversations.length === 0 ? (
                <p className="px-2 py-2 text-xs text-muted-foreground">
                  Chưa có cuộc trò chuyện nào với người dùng khác.
                </p>
              ) : (
                <div className="space-y-1">
                  {visibleDirectConversations.map((conv) => {
                    const isSelected = activeTarget.kind === "direct" && activeTarget.id === conv.id;
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => {
                          setActiveTarget({ kind: "direct", id: conv.id });
                          setMobileShowThread(true);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-foreground ring-1 ring-primary/25"
                            : "hover:bg-muted/70 text-foreground"
                        }`}
                      >
                        <div className="relative shrink-0">
                          <UserAvatar
                            src={conv.userAvatar}
                            name={conv.userName}
                            sizeClassName="w-9 h-9 text-xs"
                          />
                          {conv.isOnline && (
                            <span className="absolute bottom-0 right-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className={`truncate text-xs ${conv.unreadCount > 0 ? "font-extrabold" : "font-semibold"}`}>
                              {conv.userName}
                            </p>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {conv.lastMessageTime}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-1.5">
                            <p className={`truncate text-[11px] ${conv.unreadCount > 0 ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                              {conv.lastMessage || "Bắt đầu trò chuyện"}
                            </p>
                            {conv.unreadCount > 0 && (
                              <span className="flex min-w-4 h-4 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                                {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Pane: Active Conversation */}
        <div
          className={`${
            mobileShowThread ? "flex" : "hidden md:flex"
          } min-w-0 flex-1 flex-col overflow-hidden bg-background`}
        >
          {activeTarget.kind === "ai" ? (
            <AiChatWindow
              size="mini"
              session={activeAiSession}
              customerName={customerName}
              isGuest={!authenticated}
              isAdmin={isAdmin}
              onBack={() => setMobileShowThread(false)}
              onSendMessage={(sessionId, text) => void handleSendAiMessage(sessionId, text)}
              onSelectTopic={(prompt) => void handleSendAiMessage(activeAiSession?.id || "", prompt)}
              isSending={pendingAiSessionId !== null && pendingAiSessionId === activeAiSession?.id}
              isLoadingHistory={isInitializingAi || (activeAiSession !== null && loadingAiSessionId === activeAiSession.id)}
            />
          ) : activeDirectConversation ? (
            <ChatWindow
              key={activeDirectConversation.id}
              conversation={activeDirectConversation}
              compactMode
              currentUserId={currentUserId}
              pendingListing={listingToAttach(
                pendingListings[activeDirectConversation.id],
                activeDirectConversation.messages,
                currentUserId ?? "",
              )}
              onDismissPendingListing={() => clearPendingListing(activeDirectConversation.id)}
              onBack={() => setMobileShowThread(false)}
              onSendMessage={(conversationId, text, attachments) =>
                sendDirectMessage(conversationId, text, undefined, attachments)
              }
              onToggleHideConversation={toggleHideConversation}
              onTogglePinConversation={togglePinConversation}
              onUpdateParticipantRole={updateParticipantRole}
              onStartCall={() => {
                // Calls are intentionally disabled in the compact mini-chat dock.
              }}
              onMessageAction={manageMessage}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
              <MessageSquare className="size-8 opacity-40" />
              <p className="text-sm font-medium text-foreground">Chọn một cuộc trò chuyện để bắt đầu</p>
              <p className="text-xs">{assistantNotice ?? "Bạn có thể hỏi Trợ lý AI hoặc nhắn tin trực tiếp với người dùng khác."}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
