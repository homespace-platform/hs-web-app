"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";

type ThinkingStep = {
  label: string;
  atMs: number;
};

function foldVi(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function selectThinkingSteps(question: string): ThinkingStep[] {
  const folded = foldVi(question || "");
  const isRagGuide =
    /\b(ekyc|kyc|smartca|goi hoi vien|bien nhan|huong dan|quy trinh|la gi|lam sao de|kiem duyet|tai khoan|ngan hang|blockchain|trung tam tro giup)\b/.test(
      folded,
    );

  if (!isRagGuide && /\b(xung quanh|lan can|gan truong|gan benh vien|gan sieu thi|dia diem|tien ich xung quanh)\b/.test(folded)) {
    return [
      { label: "Phân tích nhu cầu vị trí & điểm đến", atMs: 0 },
      { label: "Đọc dữ liệu tiện ích xung quanh đã ghi nhận", atMs: 1100 },
      { label: "Đối chiếu các phòng theo mức độ thuận tiện", atMs: 2800 },
      { label: "Tổng hợp bảng đối chiếu & câu trả lời", atMs: 4800 },
    ];
  }

  if (!isRagGuide && /\b(khoan phi|tien dien|tien nuoc|gui xe|chi phi|tiet kiem|re nhat|phi hang thang)\b/.test(folded)) {
    return [
      { label: "Phân tích tiêu chí chi phí cần đối chiếu", atMs: 0 },
      { label: "Đọc dữ liệu giá thuê và các khoản phí từ tin đăng", atMs: 1100 },
      { label: "Kiểm chứng điểm khác biệt giữa các phòng", atMs: 2800 },
      { label: "Hoàn thiện bảng so sánh & tư vấn", atMs: 4800 },
    ];
  }

  if (!isRagGuide && /\b(lich xem|dat lich|khung gio|lich hen|xem nha|xem phong)\b/.test(folded)) {
    return [
      { label: "Phân tích yêu cầu về lịch xem nhà", atMs: 0 },
      { label: "Kiểm tra lịch hẹn & khung giờ khả dụng", atMs: 1200 },
      { label: "Tổng hợp thông tin lịch xem cho bạn", atMs: 2900 },
    ];
  }

  if (!isRagGuide && /\b(hop dong|phu luc|gia han|het han|thanh toan|hoan coc)\b/.test(folded)) {
    return [
      { label: "Phân tích câu hỏi về hợp đồng & giao dịch", atMs: 0 },
      { label: "Kiểm tra điều khoản và trạng thái liên quan", atMs: 1200 },
      { label: "Tổng hợp câu trả lời chi tiết", atMs: 2900 },
    ];
  }

  if (!isRagGuide && /\b(tim|phong|can ho|chung cu|nha nguyen can|trieu|ngan sach|so sanh|xem them|nguoi o|xe may|ban cong|noi that)\b/.test(folded)) {
    return [
      { label: "Phân tích yêu cầu & tiêu chí tìm kiếm", atMs: 0 },
      { label: "Truy vấn tin đăng phù hợp từ hệ thống", atMs: 1200 },
      { label: "Đối chiếu thông số & cân nhắc lựa chọn tốt nhất", atMs: 3000 },
      { label: "Trình bày kết quả và gợi ý tiếp theo", atMs: 5200 },
    ];
  }

  return [
    { label: "Phân tích câu hỏi của bạn", atMs: 0 },
    { label: "Tra cứu kho tri thức & quy trình HomeSpace", atMs: 1100 },
    { label: "Đối chiếu thông tin & biên soạn câu trả lời", atMs: 2800 },
  ];
}

export default function AiThinkingProgress({
  question,
  compact = false,
}: {
  question: string;
  compact?: boolean;
}) {
  const steps = useMemo(() => selectThinkingSteps(question), [question]);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 150);
    return () => window.clearInterval(timer);
  }, [question]);

  let activeIndex = 0;
  for (let i = 0; i < steps.length; i += 1) {
    if (elapsedMs >= steps[i].atMs) activeIndex = i;
  }

  const secondsText = `${(elapsedMs / 1000).toFixed(1)}s`;
  const progressPct = Math.min(
    94,
    Math.round(((activeIndex + 0.55) / steps.length) * 100),
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className={`min-w-0 rounded-2xl rounded-tl-sm border border-primary/20 bg-card text-foreground shadow-2xs ${
        compact ? "w-full max-w-[270px] px-3 py-2.5" : "w-full max-w-sm px-4 py-3"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Sparkles className="size-3.5 shrink-0 text-primary animate-pulse" aria-hidden="true" />
          <span className="truncate text-xs font-semibold text-foreground">
            AI đang suy nghĩ
          </span>
        </div>
        <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary tabular-nums">
          {secondsText}
        </span>
      </div>

      {/* Progress bar */}
      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Step timeline */}
      <ol className="mt-2.5 space-y-1.5">
        {steps.map((step, idx) => {
          const isDone = idx < activeIndex;
          const isActive = idx === activeIndex;
          return (
            <li
              key={step.label}
              className={`flex items-start gap-2 text-[11px] leading-snug transition-colors ${
                isActive
                  ? "font-medium text-foreground"
                  : isDone
                  ? "text-muted-foreground"
                  : "text-muted-foreground/55"
              }`}
            >
              <span className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center">
                {isDone ? (
                  <CheckCircle2 className="size-3.5 text-emerald-500" aria-hidden="true" />
                ) : isActive ? (
                  <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <span className="size-1.5 rounded-full bg-muted-foreground/40" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
