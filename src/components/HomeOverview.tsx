"use client";

import { Suspense, useMemo, useRef } from "react";
import { AlertCircle, Shuffle, X } from "lucide-react";
import { buildCountsLine, getLatestAdditions, pickRandomCard } from "@/lib/filters";
import type { CardItem, CardWithSource, GiscusConfig } from "@/lib/types";
import { Card } from "./Card";
import { DetailOverlay } from "./DetailOverlay";
import { useOverlaySelection } from "./useOverlaySelection";
import { usePublicRatings } from "./usePublicRatings";

interface HomeOverviewProps {
  openSource: CardItem[];
  websites: CardItem[];
  giscus?: GiscusConfig;
}

function HomeOverviewInner({ openSource, websites, giscus }: HomeOverviewProps) {
  const allCards: CardWithSource[] = useMemo(
    () => [
      ...openSource.map((card) => ({
        ...card,
        tabId: "open-source" as const,
        tabLabel: "Open Source",
      })),
      ...websites.map((card) => ({
        ...card,
        tabId: "websites" as const,
        tabLabel: "Websites",
      })),
    ],
    [openSource, websites],
  );

  const { activeCard, notFound, openCard, closeCard, dismissNotFound } =
    useOverlaySelection(allCards);
  const { ratings, userRatings, submittingSlug, errorBySlug, rateCard, clearRating } =
    usePublicRatings();

  const surpriseButtonRef = useRef<HTMLButtonElement | null>(null);
  const lastSurpriseSlugRef = useRef<string | null>(null);

  const countsLine = buildCountsLine({
    "open-source": openSource.length,
    websites: websites.length,
  });

  const latest = getLatestAdditions(openSource, websites, 6);

  function handleSurpriseMe() {
    const picked = pickRandomCard(allCards, lastSurpriseSlugRef.current);
    if (!picked) return;
    lastSurpriseSlugRef.current = picked.slug;
    openCard(picked, surpriseButtonRef.current);
  }

  if (allCards.length === 0) {
    if (!notFound) return null;
    return (
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink-body)]"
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
      </section>
    );
  }

  return (
    <section aria-labelledby="latest-additions-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
      {notFound && (
        <div
          role="status"
          className="mb-8 flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink-body)]"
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

      {countsLine && (
        <p className="font-mono text-xs text-[var(--ink-muted)] mb-2">{countsLine}</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2
          id="latest-additions-heading"
          className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--ink)]"
        >
          Latest Additions
        </h2>

        <button
          ref={surpriseButtonRef}
          type="button"
          onClick={handleSurpriseMe}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs sm:text-sm font-medium text-[var(--ink)] hover:border-[var(--border-hover)] transition-colors cursor-pointer"
        >
          <Shuffle className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>Surprise me</span>
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {latest.map((card, idx) => (
          <div key={card.slug} className={idx >= 3 ? "hidden md:block" : undefined}>
            <Card
              card={card}
              tabHint={card.tabLabel}
              publicRating={ratings[card.slug]}
              userRating={userRatings[card.slug]}
              isSubmittingRating={submittingSlug === card.slug}
              ratingError={errorBySlug[card.slug]}
              onRate={rateCard}
              onClearRating={clearRating}
              onSelect={openCard}
            />
          </div>
        ))}
      </div>

      <DetailOverlay
        card={activeCard}
        tabLabel={activeCard?.tabLabel}
        giscus={giscus}
        onClose={closeCard}
      />
    </section>
  );
}

export function HomeOverview(props: HomeOverviewProps) {
  return (
    <Suspense fallback={null}>
      <HomeOverviewInner {...props} />
    </Suspense>
  );
}
