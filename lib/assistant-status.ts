"use client";

import { useSyncExternalStore } from "react";
import axiosClient from "@/lib/axios-client";
import type { ApiResponse } from "@/types/api.type";

const loading = "Đang kiểm tra trạng thái trợ lý AI…";
const paused = "Quản trị viên đã tạm dừng trợ lý AI. Bạn vẫn có thể tìm nhà bằng bộ lọc.";
const unavailable = "Chưa kiểm tra được trạng thái trợ lý AI. Hệ thống sẽ tự kiểm tra lại.";
// All chat surfaces in the tab share a single status request and timer.
const listeners = new Set<() => void>();
let notice: string | null = loading;
let timer: number;
let version = 0;

function publish(value: string | null) {
  notice = value;
  listeners.forEach((listener) => listener());
}

async function refresh() {
  if (document.hidden) return;
  const request = ++version;
  try {
    const { data } = await axiosClient.get<ApiResponse<{ enabled: boolean }>>("/api/v1/ai/guest/agent/status", { timeout: 8000 });
    if (request === version) publish(data.result.enabled === true ? null : data.result.enabled === false ? paused : unavailable);
  } catch {
    if (request === version) publish(unavailable);
  }
}

export function handleAssistantPause(error: unknown) {
  const response = (error as { response?: { data?: { code?: string } } })?.response;
  if (response?.data?.code !== "AI_DISABLED") return false;
  version++;
  publish(paused);
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    timer = window.setInterval(refresh, 30000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      version++;
      notice = loading;
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    }
  };
}

export function useAssistantNotice() {
  return useSyncExternalStore(subscribe, () => notice, () => loading);
}
