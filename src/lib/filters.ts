import type { CardItem, CardWithSource, CollectionTabId } from "./types";
import { COLLECTION_TABS } from "./tabs";

export type SortOption = "newest" | "oldest" | "az";

export interface FilterCriteria {
  query?: string;
  tag?: string | null;
  sort?: SortOption;
}

export function normalizeQuery(query?: string): string {
  return (query ?? "").trim().toLowerCase();
}

export function filterAndSortCards<T extends CardItem>(
  cards: readonly T[],
  criteria: FilterCriteria = {},
): T[] {
  const normalizedQuery = normalizeQuery(criteria.query);
  const normalizedTag = criteria.tag ? criteria.tag.trim().toLowerCase() : null;
  const sort: SortOption = criteria.sort ?? "newest";

  const filtered = cards.filter((card) => {
    if (normalizedTag) {
      const hasTag = card.tags.some((t) => t.toLowerCase() === normalizedTag);
      if (!hasTag) return false;
    }

    if (normalizedQuery.length > 0) {
      const inName = card.name.toLowerCase().includes(normalizedQuery);
      const inDesc = card.description.toLowerCase().includes(normalizedQuery);
      const inTags = card.tags.some((t) => t.toLowerCase().includes(normalizedQuery));
      if (!inName && !inDesc && !inTags) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === "oldest") {
      return a.dateAdded.localeCompare(b.dateAdded) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    }
    if (sort === "az") {
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    }
    // Default: newest
    return b.dateAdded.localeCompare(a.dateAdded) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  });
}

export interface TagCount {
  tag: string;
  count: number;
}

export function getSortedTags(cards: readonly CardItem[]): TagCount[] {
  const counts = new Map<string, number>();
  for (const card of cards) {
    for (const rawTag of card.tags) {
      const tag = rawTag.trim();
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, undefined, { sensitivity: "base" }));
}

export function buildCountsLine(countsByTab: Record<CollectionTabId, number>): string {
  const parts: string[] = [];
  for (const tab of COLLECTION_TABS) {
    const count = countsByTab[tab.id] ?? 0;
    if (count <= 0) continue;
    const unit = count === 1 ? tab.singularLabel ?? tab.label : tab.pluralLabel ?? tab.label;
    parts.push(`${count} ${unit}`);
  }
  return parts.join(" · ");
}

export function getLatestAdditions(
  openSource: readonly CardItem[],
  websites: readonly CardItem[],
  limit = 6,
): CardWithSource[] {
  const combined: CardWithSource[] = [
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
  ];

  combined.sort(
    (a, b) =>
      b.dateAdded.localeCompare(a.dateAdded) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );

  return combined.slice(0, Math.max(0, limit));
}

export function pickRandomCard<T extends CardItem>(
  cards: readonly T[],
  excludeSlug?: string | null,
  rng: () => number = Math.random,
): T | null {
  if (cards.length === 0) return null;
  if (cards.length === 1) return cards[0];

  const pool = excludeSlug ? cards.filter((c) => c.slug !== excludeSlug) : cards;
  const effectivePool = pool.length > 0 ? pool : cards;
  const index = Math.floor(rng() * effectivePool.length) % effectivePool.length;
  return effectivePool[index];
}
