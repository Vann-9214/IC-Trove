"use client";

import { useState } from "react";
import { ImageOff, Star, X } from "lucide-react";
import type { CardItem, PublicRatingSummary } from "@/lib/types";

interface CardProps<T extends CardItem> {
  card: T;
  tabHint?: string;
  publicRating?: PublicRatingSummary;
  userRating?: number;
  isSubmittingRating?: boolean;
  ratingError?: string;
  onRate?: (slug: string, rating: number) => void;
  onClearRating?: (slug: string) => void;
  onSelect: (card: T, triggerEl: HTMLElement | null) => void;
}

const MAX_VISIBLE_TAGS = 3;
const STARS = [1, 2, 3, 4, 5] as const;

export function Card<T extends CardItem>({
  card,
  tabHint,
  publicRating,
  userRating,
  isSubmittingRating = false,
  ratingError,
  onRate,
  onClearRating,
  onSelect,
}: CardProps<T>) {
  const [imgFailed, setImgFailed] = useState(false);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const firstImage = card.images[0];
  const visibleTags = card.tags.slice(0, MAX_VISIBLE_TAGS);
  const overflowCount = Math.max(0, card.tags.length - MAX_VISIBLE_TAGS);

  const activePublicStars =
    hoverRating ??
    userRating ??
    (publicRating && publicRating.count > 0 ? Math.round(publicRating.average) : 0);

  return (
    <article className="group flex flex-col w-full text-left rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden transition-all duration-200 hover:border-[var(--border-hover)] hover:-translate-y-0.5">
      <button
        type="button"
        onClick={(e) => onSelect(card, e.currentTarget)}
        className="flex flex-1 flex-col w-full text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ink)] cursor-pointer"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-muted)] flex items-center justify-center">
          {!imgFailed && firstImage ? (
            <img
              src={firstImage.src}
              alt={firstImage.alt}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[var(--ink-muted)] px-4 text-center">
              <ImageOff className="h-6 w-6 opacity-50" aria-hidden="true" />
              <span className="font-mono text-xs truncate max-w-full">{card.name}</span>
            </div>
          )}

          {tabHint && (
            <span className="absolute top-2.5 right-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ink-body)] backdrop-blur-sm">
              {tabHint}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col w-full p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15px] font-medium tracking-tight text-[var(--ink)] line-clamp-1 group-hover:text-black">
              {card.name}
            </h3>
          </div>

          <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-body)] flex-1">
            {card.description}
          </p>

          {visibleTags.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {visibleTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-body)]"
                >
                  {tag}
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="font-mono text-[11px] text-[var(--ink-muted)] px-1">
                  +{overflowCount}
                </span>
              )}
            </div>
          )}
        </div>
      </button>

      {/* Outer 1-5 Star Rating Footer */}
      <div className="border-t border-[var(--border)] bg-[var(--bg)]/70 px-4 py-2.5 sm:px-5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
            Rating
          </span>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={`Rate ${card.name} from 1 to 5 stars`}
              className="inline-flex items-center gap-0.5"
              onMouseLeave={() => setHoverRating(null)}
            >
              {STARS.map((star) => {
                const filled = star <= activePublicStars;
                const isSelected = userRating === star;
                return (
                  <button
                    key={star}
                    type="button"
                    disabled={isSubmittingRating || !onRate}
                    aria-label={
                      isSelected
                        ? `Remove your ${star} out of 5 star rating`
                        : `Rate ${star} out of 5 stars`
                    }
                    aria-pressed={isSelected}
                    title={
                      isSelected
                        ? "Click again to cancel your rating"
                        : userRating
                          ? `Your rating: ${userRating}/5 — click to change to ${star}/5`
                          : `Rate ${star} out of 5 stars`
                    }
                    onMouseEnter={() => setHoverRating(star)}
                    onFocus={() => setHoverRating(star)}
                    onBlur={() => setHoverRating(null)}
                    onClick={() => onRate?.(card.slug, star)}
                    className="p-0.5 rounded transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] disabled:opacity-50 cursor-pointer"
                  >
                    <Star
                      className={
                        filled
                          ? "h-3.5 w-3.5 fill-current text-[var(--ink)]"
                          : "h-3.5 w-3.5 text-[var(--border-hover)]"
                      }
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {userRating !== undefined && onClearRating && (
              <button
                type="button"
                disabled={isSubmittingRating}
                onClick={() => onClearRating(card.slug)}
                aria-label={`Cancel your rating for ${card.name}`}
                title="Cancel your rating"
                className="inline-flex h-4 w-4 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

            <span
              className="font-mono text-[11px] text-[var(--ink-muted)] min-w-[3.25rem] text-right"
              title={
                userRating
                  ? `Your rating: ${userRating}/5 (click selected star or × to cancel)`
                  : publicRating && publicRating.count > 0
                    ? `${publicRating.average.toFixed(1)} average from ${publicRating.count} rating${publicRating.count === 1 ? "" : "s"}`
                    : "Be the first to rate"
              }
            >
              {hoverRating !== null
                ? hoverRating === userRating
                  ? "Clear"
                  : `${hoverRating}/5`
                : publicRating && publicRating.count > 0
                  ? `${publicRating.average.toFixed(1)} (${publicRating.count})`
                  : "Rate"}
            </span>
          </div>
        </div>

        {ratingError && (
          <p role="alert" className="text-[11px] text-red-600">
            {ratingError}
          </p>
        )}
      </div>
    </article>
  );
}
