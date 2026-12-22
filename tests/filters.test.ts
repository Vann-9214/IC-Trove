import { describe, expect, it } from "vitest";
import {
  buildCountsLine,
  filterAndSortCards,
  getLatestAdditions,
  getSortedTags,
  normalizeQuery,
  pickRandomCard,
} from "../src/lib/filters";
import type { CardItem } from "../src/lib/types";

const sampleCards: CardItem[] = [
  {
    slug: "zeta-tool",
    name: "Zeta Tool",
    url: "https://example.com/zeta",
    description: "Fast CLI for static sites.",
    fullDescription: "Full write-up for Zeta.",
    tags: ["rust", "cli"],
    images: [{ src: "/images/z.svg", alt: "Zeta" }],
    dateAdded: "2026-04-01",
  },
  {
    slug: "alpha-ui",
    name: "Alpha UI",
    url: "https://example.com/alpha",
    description: "Minimal design tokens for React.",
    fullDescription: "Full write-up for Alpha.",
    tags: ["typescript", "ui"],
    images: [{ src: "/images/a.svg", alt: "Alpha" }],
    dateAdded: "2026-05-15",
  },
  {
    slug: "beta-notes",
    name: "Beta Notes",
    url: "https://example.com/beta",
    description: "Markdown knowledge vault.",
    fullDescription: "Full write-up for Beta.",
    tags: ["typescript", "cli"],
    images: [{ src: "/images/b.svg", alt: "Beta" }],
    dateAdded: "2026-03-10",
  },
];

describe("normalizeQuery", () => {
  it("trims whitespace, lowercases, and defaults undefined to empty string", () => {
    expect(normalizeQuery()).toBe("");
    expect(normalizeQuery("")).toBe("");
    expect(normalizeQuery("   \t\n  ")).toBe("");
    expect(normalizeQuery("  HeLLo WoRLd  ")).toBe("hello world");
  });
});

describe("filterAndSortCards", () => {
  it("defaults to newest first without mutating the source array", () => {
    const snapshot = [...sampleCards];
    const result = filterAndSortCards(sampleCards);
    expect(result.map((c) => c.slug)).toEqual(["alpha-ui", "zeta-tool", "beta-notes"]);
    expect(sampleCards).toEqual(snapshot);
  });

  it("supports oldest and A to Z sorting", () => {
    expect(filterAndSortCards(sampleCards, { sort: "oldest" }).map((c) => c.slug)).toEqual([
      "beta-notes",
      "zeta-tool",
      "alpha-ui",
    ]);
    expect(filterAndSortCards(sampleCards, { sort: "az" }).map((c) => c.slug)).toEqual([
      "alpha-ui",
      "beta-notes",
      "zeta-tool",
    ]);
  });

  it("matches query case-insensitively across name, description, and tags", () => {
    expect(filterAndSortCards(sampleCards, { query: "ALPHA" }).map((c) => c.slug)).toEqual([
      "alpha-ui",
    ]);
    expect(filterAndSortCards(sampleCards, { query: "markdown" }).map((c) => c.slug)).toEqual([
      "beta-notes",
    ]);
    expect(filterAndSortCards(sampleCards, { query: "RUST" }).map((c) => c.slug)).toEqual([
      "zeta-tool",
    ]);
  });

  it("treats whitespace-only search queries as empty", () => {
    const result = filterAndSortCards(sampleCards, { query: "    \t  " });
    expect(result).toHaveLength(3);
  });

  it("combines search, tag filter, and sort together", () => {
    const result = filterAndSortCards(sampleCards, {
      query: "cli",
      tag: "typescript",
      sort: "az",
    });
    expect(result.map((c) => c.slug)).toEqual(["beta-notes"]);
  });

  it("returns empty array when nothing matches", () => {
    expect(filterAndSortCards(sampleCards, { query: "nonexistent-xyz" })).toEqual([]);
  });

  it("breaks ties on identical dateAdded alphabetically by name for newest and oldest", () => {
    const tied: CardItem[] = [
      { ...sampleCards[0], slug: "charlie", name: "Charlie", dateAdded: "2026-05-01" },
      { ...sampleCards[0], slug: "alpha", name: "alpha", dateAdded: "2026-05-01" },
      { ...sampleCards[0], slug: "bravo", name: "Bravo", dateAdded: "2026-05-01" },
    ];
    expect(filterAndSortCards(tied, { sort: "newest" }).map((c) => c.slug)).toEqual([
      "alpha",
      "bravo",
      "charlie",
    ]);
    expect(filterAndSortCards(tied, { sort: "oldest" }).map((c) => c.slug)).toEqual([
      "alpha",
      "bravo",
      "charlie",
    ]);
  });

  it("trims whitespace and ignores case on the tag filter", () => {
    expect(filterAndSortCards(sampleCards, { tag: "  TypeScript  " }).map((c) => c.slug)).toEqual([
      "alpha-ui",
      "beta-notes",
    ]);
    expect(filterAndSortCards(sampleCards, { tag: "   " })).toHaveLength(3);
  });
});

describe("getSortedTags", () => {
  it("counts tags and sorts by frequency descending then alphabetically", () => {
    const tags = getSortedTags(sampleCards);
    expect(tags).toEqual([
      { tag: "cli", count: 2 },
      { tag: "typescript", count: 2 },
      { tag: "rust", count: 1 },
      { tag: "ui", count: 1 },
    ]);
  });

  it("trims whitespace from tags and ignores empty or whitespace-only tags", () => {
    const cardsWithDirtyTags: CardItem[] = [
      { ...sampleCards[0], tags: ["  cli  ", "", "   ", "\t", "rust"] },
      { ...sampleCards[1], tags: ["cli", "  "] },
    ];
    expect(getSortedTags(cardsWithDirtyTags)).toEqual([
      { tag: "cli", count: 2 },
      { tag: "rust", count: 1 },
    ]);
  });
});

describe("collection overview helpers", () => {
  it("hides zero-count tabs and handles singular/plural counts", () => {
    expect(buildCountsLine({ "open-source": 24, websites: 18 })).toBe(
      "24 open source projects · 18 websites",
    );
    expect(buildCountsLine({ "open-source": 1, websites: 0 })).toBe("1 open source project");
    expect(buildCountsLine({ "open-source": 0, websites: 1 })).toBe("1 website");
    expect(buildCountsLine({ "open-source": 0, websites: 0 })).toBe("");
  });

  it("mixes open source and websites by dateAdded newest first", () => {
    const websites: CardItem[] = [
      {
        ...sampleCards[0],
        slug: "minimal-gallery",
        name: "Minimal Gallery",
        dateAdded: "2026-06-01",
      },
    ];
    const latest = getLatestAdditions(sampleCards, websites, 2);
    expect(latest.map((c) => `${c.slug}:${c.tabLabel}`)).toEqual([
      "minimal-gallery:Websites",
      "alpha-ui:Open Source",
    ]);
  });

  it("returns empty array from getLatestAdditions when limit <= 0 or inputs are empty", () => {
    expect(getLatestAdditions(sampleCards, [], 0)).toEqual([]);
    expect(getLatestAdditions(sampleCards, [], -3)).toEqual([]);
    expect(getLatestAdditions([], [], 5)).toEqual([]);
  });

  it("picks a random card and avoids repeating excludeSlug when possible", () => {
    expect(pickRandomCard([])).toBeNull();
    expect(pickRandomCard([sampleCards[0]], sampleCards[0].slug)?.slug).toBe("zeta-tool");
    const picked = pickRandomCard(sampleCards, "zeta-tool", () => 0);
    expect(picked?.slug).toBe("alpha-ui");
    expect(pickRandomCard(sampleCards, "does-not-exist", () => 0)?.slug).toBe("zeta-tool");
    expect(pickRandomCard(sampleCards, null, () => 0.999999)?.slug).toBe("beta-notes");
  });
});
