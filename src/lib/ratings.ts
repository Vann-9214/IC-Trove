import type { PublicRatingSummary, PublicRatingsMap } from "./types";

export interface StoredCardRatings {
  votes: Record<string, number>;
}

export type RatingsStoreData = Record<string, StoredCardRatings>;

export const GIST_ID_PATTERN = /^[a-f0-9]{20,64}$/i;

export function isValidStarRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

export function summarizeCardVotes(
  votes: Record<string, number> | undefined,
): PublicRatingSummary {
  if (!votes || typeof votes !== "object") {
    return { average: 0, count: 0 };
  }

  let sum = 0;
  let count = 0;
  for (const val of Object.values(votes)) {
    if (isValidStarRating(val)) {
      sum += val;
      count += 1;
    }
  }

  if (count === 0) {
    return { average: 0, count: 0 };
  }

  return {
    average: Math.round((sum / count) * 10) / 10,
    count,
  };
}

export function summarizeAllRatings(store: RatingsStoreData): PublicRatingsMap {
  const result: PublicRatingsMap = {};
  for (const [slug, entry] of Object.entries(store)) {
    const summary = summarizeCardVotes(entry?.votes);
    if (summary.count > 0) {
      result[slug] = summary;
    }
  }
  return result;
}

export function extractUserRatings(
  store: RatingsStoreData,
  voterHash: string,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (!voterHash) return result;

  for (const [slug, entry] of Object.entries(store)) {
    const val = entry?.votes?.[voterHash];
    if (isValidStarRating(val)) {
      result[slug] = val;
    }
  }
  return result;
}

export function applyVote(
  store: RatingsStoreData,
  slug: string,
  voterHash: string,
  rating: number,
): { nextStore: RatingsStoreData; summary: PublicRatingSummary } {
  const existingVotes = store[slug]?.votes ?? {};
  const nextVotes: Record<string, number> = {
    ...existingVotes,
    [voterHash]: rating,
  };

  const nextStore: RatingsStoreData = {
    ...store,
    [slug]: { votes: nextVotes },
  };

  return {
    nextStore,
    summary: summarizeCardVotes(nextVotes),
  };
}

export function removeVote(
  store: RatingsStoreData,
  slug: string,
  voterHash: string,
): { nextStore: RatingsStoreData; summary: PublicRatingSummary } {
  const existingVotes = store[slug]?.votes;
  if (!existingVotes || !(voterHash in existingVotes)) {
    return {
      nextStore: store,
      summary: summarizeCardVotes(existingVotes),
    };
  }

  const nextVotes: Record<string, number> = { ...existingVotes };
  delete nextVotes[voterHash];

  const nextStore: RatingsStoreData = { ...store };
  if (Object.keys(nextVotes).length === 0) {
    delete nextStore[slug];
  } else {
    nextStore[slug] = { votes: nextVotes };
  }

  return {
    nextStore,
    summary: summarizeCardVotes(nextVotes),
  };
}

export function parseRatingsStoreJson(raw: string): RatingsStoreData {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const clean: RatingsStoreData = {};
    for (const [slug, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const rawVotes = (entry as Record<string, unknown>).votes;
      if (!rawVotes || typeof rawVotes !== "object" || Array.isArray(rawVotes)) continue;

      const votes: Record<string, number> = {};
      for (const [voter, score] of Object.entries(rawVotes as Record<string, unknown>)) {
        if (voter.length > 0 && voter.length <= 64 && isValidStarRating(score)) {
          votes[voter] = score;
        }
      }
      if (Object.keys(votes).length > 0) {
        clean[slug] = { votes };
      }
    }
    return clean;
  } catch {
    return {};
  }
}
