"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpRight, ImageOff, Table2, X } from "lucide-react";
import { formatHousingWording } from "@/lib/housing-wording";

const LISTING_HREF = /^\/rent\/[0-9a-fA-F-]{36}$/;
const LISTING_MARKDOWN_LINK = /\[([^\]]+)\]\((\/rent\/[0-9a-fA-F-]{36})(?:\s+"([^"]*)")?\)/;
const SAFE_IMAGE = /^https:\/\/[^\s<>()"'\\]+$/;
const TABLE_SEPARATOR_ROW = /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/;

type MarkdownSegment =
  | { type: "text"; content: string }
  | { type: "table"; markdown: string };

type CompactTableListing = {
  label: string;
  href: string;
  title: string;
  price?: string;
  area?: string;
};

function splitMarkdownCells(row: string): string[] {
  const trimmed = row.trim();
  const stripped = trimmed.replace(/^\|/, "").replace(/\|$/, "");
  return stripped.split("|").map((cell) => cell.trim());
}

function splitMarkdownTables(content: string): MarkdownSegment[] {
  const lines = content.split(/\r?\n/);
  const segments: MarkdownSegment[] = [];
  let textBuffer: string[] = [];

  const flushText = () => {
    const joined = textBuffer
      .filter((line) => line.trim() !== "Bấm tên hoặc ảnh để xem chi tiết tin.")
      .join("\n")
      .trim();
    textBuffer = [];
    if (joined) segments.push({ type: "text", content: joined });
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const next = lines[i + 1];
    if (line.trim().startsWith("|") && next && TABLE_SEPARATOR_ROW.test(next)) {
      flushText();
      const tableLines: string[] = [line, next];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i += 1;
      }
      segments.push({ type: "table", markdown: tableLines.join("\n") });
      continue;
    }
    textBuffer.push(line);
    i += 1;
  }
  flushText();
  return segments;
}

function extractTableListings(markdown: string): CompactTableListing[] {
  const lines = markdown.split(/\r?\n/).filter((l) => l.trim().startsWith("|"));
  if (lines.length < 2) return [];
  const headers = splitMarkdownCells(lines[0]);
  const bodyRows = lines.slice(2).map(splitMarkdownCells);

  const findRow = (matcher: RegExp) =>
    bodyRows.find((cells) => cells[0] && matcher.test(cells[0].replace(/\*/g, "").trim()));

  const titleRow = findRow(/^tiêu đề$/i);
  const priceRow = findRow(/^giá thuê$/i);
  const areaRow = findRow(/^diện tích$/i);

  const items: CompactTableListing[] = [];
  headers.forEach((cell, colIdx) => {
    const match = cell.match(LISTING_MARKDOWN_LINK);
    if (!match) return;
    const label = match[1].trim();
    const href = match[2];
    const linkTitle = (match[3] || "").trim();
    const rowTitle = (titleRow?.[colIdx] || "").trim();
    const rawPrice = (priceRow?.[colIdx] || "").replace(/\*/g, "").trim();
    const rawArea = (areaRow?.[colIdx] || "").replace(/\*/g, "").trim();
    const cleanMeta = (v: string) => (v && v !== "—" && v !== "Chưa rõ" ? v : undefined);

    items.push({
      label,
      href,
      title: cleanMeta(rowTitle) || cleanMeta(linkTitle) || label,
      price: cleanMeta(rawPrice),
      area: cleanMeta(rawArea),
    });
  });

  return items;
}

function CompactTableBlock({ markdown }: { markdown: string }) {
  const listings = useMemo(() => extractTableListings(markdown), [markdown]);
  const [modalOpen, setModalOpen] = useState(false);

  const closeModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, closeModal]);

  return (
    <div className="my-2 space-y-2">
      {listings.length > 0 && (
        <ul className="space-y-1.5 pl-0 list-none">
          {listings.map((item) => {
            const meta = [item.price, item.area].filter(Boolean).join(" · ");
            const displayLabel =
              item.title && item.title !== item.label ? `${item.label}: ${item.title}` : item.label;
            return (
              <li
                key={item.href}
                className="rounded-xl border border-border/70 bg-muted/30 px-2.5 py-2 text-xs leading-snug"
              >
                <Link
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  prefetch={false}
                  title={item.title}
                  className="group/listing inline-flex items-start gap-1 font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="break-words">{displayLabel}</span>
                  <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 opacity-80 group-hover/listing:translate-x-0.5 transition-transform" aria-hidden="true" />
                </Link>
                {meta && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{meta}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 cursor-pointer"
          title="Mở bảng so sánh đầy đủ"
        >
          <Table2 className="size-3.5 shrink-0" />
          <span>Bảng so sánh</span>
        </button>
      </div>

      {modalOpen && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bảng so sánh chi tiết"
          onClick={closeModal}
          style={{ zIndex: 1000 }}
          className="fixed inset-0 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-[2px] animate-in fade-in-0 duration-150"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[84vh] w-[min(900px,95vw)] flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Table2 className="size-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                    So sánh chi tiết
                  </p>
                  <p className="text-sm font-bold text-foreground">Bảng so sánh</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Đóng bảng so sánh"
                title="Đóng (Esc)"
                className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-auto overscroll-contain p-4">
              <AiMarkdownMessage content={markdown} />
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

type MarkdownNode = { type: string; value?: string; children?: MarkdownNode[] };
// GFM table cells need explicit line breaks for multiple POIs. Convert ONLY a
// standalone <br> node inside cells; all other raw HTML remains inert text.
function remarkTableBreaks() {
  return (tree: MarkdownNode) => {
    function visit(node: MarkdownNode, inCell = false) {
      if (node.type === "text" && node.value) node.value = formatHousingWording(node.value);
      const cell = inCell || node.type === "tableCell";
      node.children = node.children?.map(child => {
        if (cell && child.type === "html" && /^<br\s*\/?\s*>$/i.test(child.value ?? "")) return { type: "break" };
        visit(child, cell);
        return child;
      });
    }
    visit(tree);
  };
}

function TableImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return <span className="relative block h-16 w-24 overflow-hidden rounded-md border border-border bg-muted sm:h-20 sm:w-28">
    {failed
      ? <span className="flex h-full flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground" role="img" aria-label={alt}>
          <ImageOff className="size-4 opacity-60" aria-hidden="true" />Chưa tải được ảnh
        </span>
      : <Image src={src} alt={alt} fill sizes="112px" unoptimized loading="lazy" referrerPolicy="no-referrer"
          className="object-cover transition-transform duration-200 hover:scale-105" onError={() => setFailed(true)} />}
  </span>;
}

interface AiMarkdownMessageProps {
  content: string;
  className?: string;
  /** In mini floating chat: render tables as a compact link list + "Bảng so sánh" modal trigger. */
  compactTables?: boolean;
}

export default function AiMarkdownMessage({
  content,
  className = "",
  compactTables = false,
}: AiMarkdownMessageProps) {
  const segments = useMemo(
    () => (compactTables ? splitMarkdownTables(content) : null),
    [compactTables, content],
  );

  if (compactTables && segments && segments.some((seg) => seg.type === "table")) {
    return (
      <div
        data-listing-preview-scope=""
        className={`ai-markdown-content leading-relaxed text-xs sm:text-sm text-foreground break-words space-y-2 ${className}`}
      >
        {segments.map((seg, idx) =>
          seg.type === "table" ? (
            <CompactTableBlock key={`tbl-${idx}`} markdown={seg.markdown} />
          ) : (
            <AiMarkdownMessage key={`txt-${idx}`} content={seg.content} />
          ),
        )}
      </div>
    );
  }

  return (
    <div
      data-listing-preview-scope=""
      className={`ai-markdown-content leading-relaxed text-xs sm:text-sm text-foreground break-words ${className}`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkTableBreaks]}
        components={{
          p: ({ children }) => (
            <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-foreground">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => (
            <ul className="my-2 ml-4 list-disc space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 ml-4 list-decimal space-y-1">{children}</ol>
          ),
          li: ({ children }) => (
            <li className="leading-relaxed pl-0.5">{children}</li>
          ),
          h1: ({ children }) => (
            <h1 className="text-base font-bold text-foreground mt-3 mb-1.5 border-b pb-1">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm font-bold text-foreground mt-2.5 mb-1">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-xs sm:text-sm font-semibold text-foreground mt-2 mb-1">
              {children}
            </h3>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-primary/50 pl-3 my-2 text-muted-foreground italic bg-muted/20 py-1 rounded-r">
              {children}
            </blockquote>
          ),
          code: ({ className: codeClassName, children, ...props }) => {
            const isInline = !codeClassName;
            if (isInline) {
              return (
                <code
                  className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] sm:text-xs text-primary"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            return (
              <pre className="overflow-x-auto rounded-lg bg-muted/80 p-3 my-2 text-[11px] sm:text-xs font-mono text-foreground border border-border">
                <code {...props}>{children}</code>
              </pre>
            );
          },
          table: ({ children }) => (
            <div className="max-w-full overflow-x-auto my-3 rounded-xl border border-border shadow-2xs" role="region" aria-label="Bảng thông tin" tabIndex={0}>
              <table className="w-full min-w-0 border-separate border-spacing-0 text-xs [&_tr>*:first-child]:sticky [&_tr>*:first-child]:left-0 [&_tr>*:first-child]:z-10 [&_tr>*:first-child]:w-24 sm:[&_tr>*:first-child]:w-28 [&_tr>*:first-child]:border-r [&_tr>*:first-child]:border-border [&_tbody_tr:hover>td]:bg-muted [&_tbody_tr:last-child>td]:border-b-0">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-muted px-2.5 py-2 sm:px-3 sm:py-2.5 text-left align-bottom font-semibold text-foreground border-b border-border whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="min-w-[7.25rem] sm:min-w-[8rem] bg-card px-2.5 py-2 sm:px-3 align-top border-b border-border/50 text-foreground first:min-w-0 first:font-medium first:text-muted-foreground first:whitespace-nowrap">
              {children}
            </td>
          ),
          img: ({ src, alt }) => (
            typeof src === "string" && SAFE_IMAGE.test(src) ? <TableImage src={src} alt={alt || "Ảnh tin đăng"} /> : null
          ),
          a: ({ href, children, title, node }) => {
            const className = "text-primary underline hover:text-primary/80 transition-colors";
            // Listing answers link to published detail pages inside HomeSpace.
            if (href && LISTING_HREF.test(href)) {
              const wrapsImage = node?.children?.some((child) => child.type === "element" && child.tagName === "img");
              if (wrapsImage) {
                return <Link href={href} target="_blank" rel="noopener noreferrer" prefetch={false} title={title || "Mở tin trong tab mới"}
                  className="inline-block rounded-md focus-visible:outline-2 focus-visible:outline-primary">{children}</Link>;
              }
              return <Link href={href} target="_blank" rel="noopener noreferrer" prefetch={false} title={title || "Mở tin trong tab mới"}
                className="group/listing inline-flex items-center gap-1 rounded-md font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">
                {children}
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary/10 transition-colors group-hover/listing:bg-primary group-hover/listing:text-primary-foreground" aria-hidden="true">
                  <ArrowUpRight className="size-3.5" />
                </span>
                <span className="sr-only">(mở tab mới)</span>
              </Link>;
            }
            return <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
          },
          hr: () => <hr className="my-3 border-border" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
