"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Calendar, Check, Link2, X } from "lucide-react";
import type { CardItem } from "@/lib/types";
import { ImageGallery } from "./ImageGallery";

interface DetailOverlayProps {
  card: CardItem | null;
  tabLabel?: string;
  onClose: () => void;
}

function formatDate(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function DetailOverlay({ card, tabLabel, onClose }: DetailOverlayProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!card) return;
    if (copyTimeoutRef.current !== null) {
      clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = null;
    }
    setCopied(false);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus close button on open
    requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !panelRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      if (copyTimeoutRef.current !== null) {
        clearTimeout(copyTimeoutRef.current);
        copyTimeoutRef.current = null;
      }
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [card, onClose]);

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      if (copyTimeoutRef.current !== null) {
        clearTimeout(copyTimeoutRef.current);
      }
      setCopied(true);
      copyTimeoutRef.current = setTimeout(() => {
        copyTimeoutRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      // Clipboard API may be unavailable in non-secure contexts
    }
  }, []);

  if (!card) return null;

  const paragraphs = card.fullDescription
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-overlay-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 sm:p-6 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl"
      >
        {/* Top bar inside overlay */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 sm:px-6 py-3">
          <div className="flex items-center gap-2 min-w-0">
            {tabLabel && (
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--ink-body)] shrink-0">
                {tabLabel}
              </span>
            )}
            <span className="font-mono text-xs text-[var(--ink-muted)] truncate">
              ?item={card.slug}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="sr-only" aria-live="polite">
              {copied ? "Link copied to clipboard" : ""}
            </span>
            <button
              type="button"
              onClick={handleCopyLink}
              aria-label={copied ? "Link copied" : "Copy link"}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-body)] hover:border-[var(--border-hover)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Copy link</span>
                </>
              )}
            </button>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink-body)] hover:border-[var(--border-hover)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          <ImageGallery images={card.images} cardSlug={card.slug} />

          <div className="p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="detail-overlay-title"
                  className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink)] break-words"
                >
                  {card.name}
                </h2>
                <div className="mt-2 flex items-center gap-1.5 font-mono text-xs text-[var(--ink-muted)]">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Added {formatDate(card.dateAdded)}</span>
                </div>
              </div>

              <a
                href={card.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors shrink-0"
              >
                <span>Open Link</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            {card.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-1.5">
                {card.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 font-mono text-xs text-[var(--ink-body)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-6 space-y-5 text-[15px] leading-relaxed text-[var(--ink-body)]">
              {paragraphs.map((paragraph, idx) => {
                const lines = paragraph
                  .split("\n")
                  .map((l) => l.trim())
                  .filter(Boolean);

                // Repository snapshot metadata card
                if (lines[0]?.startsWith("Repository: ") && lines.every((l) => l.includes(": "))) {
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5"
                    >
                      <h3 className="font-mono text-[11px] uppercase tracking-wider text-[var(--ink-muted)] mb-3">
                        Repository Details
                      </h3>
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
                        {lines.map((line, lineIdx) => {
                          const colonIdx = line.indexOf(":");
                          const label = line.slice(0, colonIdx).trim();
                          const value = line.slice(colonIdx + 1).trim();
                          const isUrl = /^https:\/\//i.test(value);
                          return (
                            <div key={`${label}-${lineIdx}`} className="flex flex-col">
                              <dt className="font-mono text-[11px] text-[var(--ink-muted)]">{label}</dt>
                              <dd className="text-[var(--ink)] break-all">
                                {isUrl ? (
                                  <a
                                    href={value}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline underline-offset-4 hover:opacity-75 transition-opacity"
                                  >
                                    {value}
                                  </a>
                                ) : (
                                  value
                                )}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    </div>
                  );
                }

                // Quick Start code snippet block
                if (lines[0] === "Quick Start:" && lines.length > 1) {
                  return (
                    <div key={idx} className="space-y-2">
                      <h3 className="text-sm font-semibold tracking-tight text-[var(--ink)]">
                        Quick Start
                      </h3>
                      <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 font-mono text-xs sm:text-[13px] leading-relaxed text-[var(--ink)]">
                        <code>{lines.slice(1).join("\n")}</code>
                      </pre>
                    </div>
                  );
                }

                // Heading + bullet list block (e.g. Key Features, Notable Benchmarks & Stats)
                if (lines.length > 1 && lines[0].endsWith(":") && lines.slice(1).every((l) => l.startsWith("• "))) {
                  return (
                    <div key={idx} className="space-y-2.5">
                      <h3 className="text-sm font-semibold tracking-tight text-[var(--ink)]">
                        {lines[0].slice(0, -1)}
                      </h3>
                      <ul className="space-y-2 pl-5 list-disc marker:text-[var(--ink-muted)] text-[14.5px] leading-relaxed">
                        {lines.slice(1).map((item, itemIdx) => (
                          <li key={itemIdx} className="break-words">
                            {item.slice(2)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                }

                return (
                  <p key={idx} className="whitespace-pre-line break-words">
                    {paragraph}
                  </p>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
