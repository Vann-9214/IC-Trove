"use client";

import { Suspense, useMemo, useState } from "react";
import { AlertCircle, FolderOpen, X } from "lucide-react";
import { filterAndSortCards, getSortedTags, type SortOption } from "@/lib/filters";
import type { CardItem, GiscusConfig } from "@/lib/types";
import { Card } from "./Card";
import { DetailOverlay } from "./DetailOverlay";
import { FilterToolbar } from "./FilterToolbar";
import { useOverlaySelection } from "./useOverlaySelection";
import { usePublicRatings } from "./usePublicRatings";

interface CollectionViewProps {
  title: string;
  subtitle: string;
  tabLabel: string;
  emptyMessage: string;
  cards: CardItem[];
  giscus?: GiscusConfig;
}

function CollectionViewInner({
  title,
  subtitle,
  tabLabel,
  emptyMessage,
  cards,
  giscus,
}: CollectionViewProps) {
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sort, setSort] = useState<SortOption>("newest");

  const { activeCard, notFound, openCard, closeCard, dismissNotFound } =
    useOverlaySelection(cards);
  const { ratings, userRatings, submittingSlug, errorBySlug, rateCard, clearRating } =
    usePublicRatings();

  const tags = useMemo(() => getSortedTags(cards), [cards]);
  const filteredCards = useMemo(
    () => filterAndSortCards(cards, { query, tag: selectedTag, sort }),
    [cards, query, selectedTag, sort],
  );

  function clearFilters() {
    setQuery("");
    setSelectedTag(null);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
      <header className="max-w-2xl">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]">
          {title}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[var(--ink-body)]">
          {subtitle}
        </p>
      </header>

      {notFound && (
        <div
          role="status"
          className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink-body)]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
            <span>That entry wasn&apos;t found.</span>
          </div>
          <button
            type="button"
            onClick={dismissNotFound}
            aria-label="Dismiss notice"
            className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {cards.length === 0 ? (
        <div className="mt-14 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-20 text-center">
          <FolderOpen className="h-8 w-8 text-[var(--ink-muted)] opacity-60" aria-hidden="true" />
          <p className="mt-4 text-base font-medium text-[var(--ink)]">Nothing here yet</p>
          <p className="mt-1.5 max-w-md text-sm text-[var(--ink-body)]">{emptyMessage}</p>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          <FilterToolbar
            query={query}
            onQueryChange={setQuery}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
            sort={sort}
            onSortChange={setSort}
            tags={tags}
            totalCount={cards.length}
            filteredCount={filteredCards.length}
          />

          {filteredCards.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
              <p className="text-base font-medium text-[var(--ink)]">No results</p>
              <p className="mt-1.5 text-sm text-[var(--ink-body)]">
                No entries match your current search or tag filter.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:border-[var(--border-hover)] transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCards.map((card) => (
                <Card
                  key={card.slug}
                  card={card}
                  publicRating={ratings[card.slug]}
                  userRating={userRatings[card.slug]}
                  isSubmittingRating={submittingSlug === card.slug}
                  ratingError={errorBySlug[card.slug]}
                  onRate={rateCard}
                  onClearRating={clearRating}
                  onSelect={openCard}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <DetailOverlay card={activeCard} tabLabel={tabLabel} giscus={giscus} onClose={closeCard} />
    </main>
  );
}

export function CollectionView(props: CollectionViewProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="h-10 w-48 rounded-md bg-[var(--surface-muted)]" />
        </main>
      }
    >
      <CollectionViewInner {...props} />
    </Suspense>
  );
}
