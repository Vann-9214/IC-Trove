"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { CardItem } from "@/lib/types";

interface CardProps<T extends CardItem> {
  card: T;
  tabHint?: string;
  onSelect: (card: T, triggerEl: HTMLElement | null) => void;
}

const MAX_VISIBLE_TAGS = 3;

export function Card<T extends CardItem>({ card, tabHint, onSelect }: CardProps<T>) {
  const [imgFailed, setImgFailed] = useState(false);
  const firstImage = card.images[0];
  const visibleTags = card.tags.slice(0, MAX_VISIBLE_TAGS);
  const overflowCount = Math.max(0, card.tags.length - MAX_VISIBLE_TAGS);

  return (
    <button
      type="button"
      onClick={(e) => onSelect(card, e.currentTarget)}
      className="group flex flex-col w-full text-left rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden transition-all duration-200 hover:border-[var(--border-hover)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] cursor-pointer"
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

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-medium tracking-tight text-[var(--ink)] line-clamp-1 group-hover:text-black">
            {card.name}
          </h3>
        </div>

        <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-body)] line-clamp-2 flex-1">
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
  );
}
