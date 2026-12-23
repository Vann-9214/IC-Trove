import { describe, expect, it } from "vitest";
import {
  applyVote,
  extractUserRatings,
  isValidStarRating,
  parseRatingsStoreJson,
  removeVote,
  summarizeAllRatings,
  summarizeCardVotes,
} from "@/lib/ratings";

describe("ratings helpers", () => {
  it("validates integer 1-5 star ratings", () => {
    expect(isValidStarRating(1)).toBe(true);
    expect(isValidStarRating(5)).toBe(true);
    expect(isValidStarRating(0)).toBe(false);
    expect(isValidStarRating(6)).toBe(false);
    expect(isValidStarRating(3.5)).toBe(false);
    expect(isValidStarRating("5")).toBe(false);
    expect(isValidStarRating(null)).toBe(false);
  });

  it("summarizes votes and rounds averages to 1 decimal", () => {
    expect(summarizeCardVotes(undefined)).toEqual({ average: 0, count: 0 });
    expect(summarizeCardVotes({})).toEqual({ average: 0, count: 0 });
    expect(summarizeCardVotes({ a: 5, b: 4, c: 4 })).toEqual({
      average: 4.3,
      count: 3,
    });
  });

  it("updates a voter's existing vote without duplicating count", () => {
    const initial = {};
    const first = applyVote(initial, "card-a", "voter1", 5);
    expect(first.summary).toEqual({ average: 5, count: 1 });

    const second = applyVote(first.nextStore, "card-a", "voter2", 3);
    expect(second.summary).toEqual({ average: 4, count: 2 });

    // voter1 changes mind from 5 to 4
    const updated = applyVote(second.nextStore, "card-a", "voter1", 4);
    expect(updated.summary).toEqual({ average: 3.5, count: 2 });

    expect(extractUserRatings(updated.nextStore, "voter1")).toEqual({ "card-a": 4 });
    expect(summarizeAllRatings(updated.nextStore)).toEqual({
      "card-a": { average: 3.5, count: 2 },
    });
  });

  it("removes a voter's rating and cleans up empty slugs", () => {
    const step1 = applyVote({}, "card-a", "voter1", 5);
    const step2 = applyVote(step1.nextStore, "card-a", "voter2", 3);

    const afterRemove1 = removeVote(step2.nextStore, "card-a", "voter1");
    expect(afterRemove1.summary).toEqual({ average: 3, count: 1 });
    expect(extractUserRatings(afterRemove1.nextStore, "voter1")).toEqual({});

    const afterRemove2 = removeVote(afterRemove1.nextStore, "card-a", "voter2");
    expect(afterRemove2.summary).toEqual({ average: 0, count: 0 });
    expect(afterRemove2.nextStore).toEqual({});

    // Removing a non-existent vote is a no-op
    const noop = removeVote(afterRemove2.nextStore, "card-a", "voter2");
    expect(noop.nextStore).toBe(afterRemove2.nextStore);
    expect(noop.summary).toEqual({ average: 0, count: 0 });
  });

  it("parses valid store JSON and ignores corrupted entries", () => {
    expect(parseRatingsStoreJson("not-json")).toEqual({});
    expect(parseRatingsStoreJson("[]")).toEqual({});

    const parsed = parseRatingsStoreJson(
      JSON.stringify({
        "good-card": { votes: { v1: 5, v2: 99, v3: 3 } },
        "bad-card": "nope",
      }),
    );
    expect(parsed).toEqual({
      "good-card": { votes: { v1: 5, v3: 3 } },
    });
  });
});
