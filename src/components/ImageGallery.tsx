"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import type { CardImage } from "@/lib/types";

interface ImageGalleryProps {
  images: CardImage[];
  cardSlug: string;
}

export function ImageGallery({ images, cardSlug }: ImageGalleryProps) {
  const [index, setIndex] = useState(0);
  const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setIndex(0);
    setFailedIndices({});
  }, [cardSlug]);

  const count = images.length;
  const hasMultiple = count > 1;
  const canPrev = index > 0;
  const canNext = index < count - 1;

  const goPrev = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  const goNext = useCallback(() => {
    setIndex((current) => Math.min(count - 1, current + 1));
  }, [count]);

  useEffect(() => {
    if (!hasMultiple) return;

    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === "INPUT" ||
        tagName === "SELECT" ||
        tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasMultiple, goPrev, goNext]);

  const currentImage = images[index] ?? images[0];
  const isFailed = failedIndices[index] === true;

  function handleTouchStart(e: React.TouchEvent) {
    if (!hasMultiple) return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!hasMultiple || touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? null;
    if (endX === null) return;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (delta > 40) goPrev();
    else if (delta < -40) goNext();
  }

  return (
    <div
      role="region"
      aria-label="Image gallery"
      className="relative w-full bg-[var(--surface-muted)] border-b border-[var(--border)] select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="relative flex h-[240px] sm:h-[360px] md:h-[420px] w-full items-center justify-center p-3 sm:p-6">
        {!isFailed && currentImage ? (
          <img
            key={`${cardSlug}-${index}`}
            src={currentImage.src}
            alt={currentImage.alt}
            onError={() =>
              setFailedIndices((prev) => ({
                ...prev,
                [index]: true,
              }))
            }
            className="max-h-full max-w-full object-contain rounded-lg"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 text-[var(--ink-muted)] px-6 text-center">
            <ImageOff className="h-8 w-8 opacity-50" aria-hidden="true" />
            <p className="text-xs font-mono">{currentImage?.alt || "Image unavailable"}</p>
          </div>
        )}

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              disabled={!canPrev}
              aria-label="Previous image"
              className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-xs transition-all hover:border-[var(--border-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={goNext}
              disabled={!canNext}
              aria-label="Next image"
              className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/95 text-[var(--ink)] shadow-xs transition-all hover:border-[var(--border-hover)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <div
              aria-live="polite"
              className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 px-2.5 py-0.5 font-mono text-xs text-[var(--ink-body)]"
            >
              {index + 1} / {count}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
