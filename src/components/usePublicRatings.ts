"use client";

import { useCallback, useEffect, useState } from "react";
import type { PublicRatingsMap, PublicRatingSummary } from "@/lib/types";

interface RatingsGetPayload {
  ratings?: PublicRatingsMap;
  userRatings?: Record<string, number>;
}

interface RatingsMutationPayload {
  slug?: string;
  summary?: PublicRatingSummary;
  userRating?: number | null;
  error?: string;
}

export function usePublicRatings() {
  const [ratings, setRatings] = useState<PublicRatingsMap>({});
  const [userRatings, setUserRatings] = useState<Record<string, number>>({});
  const [submittingSlug, setSubmittingSlug] = useState<string | null>(null);
  const [errorBySlug, setErrorBySlug] = useState<Record<string, string>>({});

  useEffect(() => {
    const controller = new AbortController();

    async function loadRatings() {
      try {
        const res = await fetch("/api/ratings", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as RatingsGetPayload;
        if (data.ratings) setRatings(data.ratings);
        if (data.userRatings) setUserRatings(data.userRatings);
      } catch {
        // Ignore abort or transient offline read error; cards stay interactive
      }
    }

    loadRatings();
    return () => controller.abort();
  }, []);

  const clearRating = useCallback(
    async (slug: string) => {
      const prevUserRating = userRatings[slug];
      if (prevUserRating === undefined) return;

      setSubmittingSlug(slug);
      setErrorBySlug((prev) => {
        if (!prev[slug]) return prev;
        const next = { ...prev };
        delete next[slug];
        return next;
      });
      setUserRatings((prev) => {
        const next = { ...prev };
        delete next[slug];
        return next;
      });

      try {
        const res = await fetch("/api/ratings", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug }),
        });

        const data = (await res.json().catch(() => ({}))) as RatingsMutationPayload;
        if (!res.ok || !data.summary) {
          throw new Error(data.error || "Could not remove rating.");
        }

        setRatings((prev) => {
          const next = { ...prev };
          if (data.summary!.count > 0) {
            next[slug] = data.summary!;
          } else {
            delete next[slug];
          }
          return next;
        });
      } catch (err) {
        setUserRatings((prev) => ({ ...prev, [slug]: prevUserRating }));
        const message = err instanceof Error ? err.message : "Could not remove rating.";
        setErrorBySlug((prev) => ({ ...prev, [slug]: message }));
      } finally {
        setSubmittingSlug((current) => (current === slug ? null : current));
      }
    },
    [userRatings],
  );

  const rateCard = useCallback(
    async (slug: string, rating: number) => {
      const prevUserRating = userRatings[slug];
      if (prevUserRating === rating) {
        await clearRating(slug);
        return;
      }

      setSubmittingSlug(slug);
      setErrorBySlug((prev) => {
        if (!prev[slug]) return prev;
        const next = { ...prev };
        delete next[slug];
        return next;
      });
      setUserRatings((prev) => ({ ...prev, [slug]: rating }));

      try {
        const res = await fetch("/api/ratings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, rating }),
        });

        const data = (await res.json().catch(() => ({}))) as RatingsMutationPayload;
        if (!res.ok || !data.summary) {
          throw new Error(data.error || "Could not save rating.");
        }

        setRatings((prev) => ({ ...prev, [slug]: data.summary! }));
        setUserRatings((prev) => ({ ...prev, [slug]: data.userRating ?? rating }));
      } catch (err) {
        setUserRatings((prev) => {
          const next = { ...prev };
          if (prevUserRating === undefined) {
            delete next[slug];
          } else {
            next[slug] = prevUserRating;
          }
          return next;
        });
        const message = err instanceof Error ? err.message : "Could not save rating.";
        setErrorBySlug((prev) => ({ ...prev, [slug]: message }));
      } finally {
        setSubmittingSlug((current) => (current === slug ? null : current));
      }
    },
    [clearRating, userRatings],
  );

  return {
    ratings,
    userRatings,
    submittingSlug,
    errorBySlug,
    rateCard,
    clearRating,
  };
}
