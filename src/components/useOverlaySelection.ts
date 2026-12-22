"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { CardItem } from "@/lib/types";

function readItemParamFromWindow(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("item");
  return raw && raw.trim().length > 0 ? raw.trim() : null;
}

interface OverlayHistoryState {
  overlaySlug?: string;
  overlayDepth?: number;
}

function readOverlayDepthFromHistory(): number {
  if (typeof window === "undefined") return 0;
  const state = window.history.state as OverlayHistoryState | null;
  return typeof state?.overlayDepth === "number" && state.overlayDepth > 0
    ? state.overlayDepth
    : 0;
}

export function useOverlaySelection<T extends CardItem>(cards: readonly T[]) {
  const searchParams = useSearchParams();
  const initialSlug = searchParams.get("item")?.trim() || null;

  const [activeSlug, setActiveSlug] = useState<string | null>(initialSlug);
  const [dismissedNotFoundSlug, setDismissedNotFoundSlug] = useState<string | null>(null);

  const triggerElRef = useRef<HTMLElement | null>(null);

  const cardBySlug = useMemo(() => {
    const map = new Map<string, T>();
    for (const card of cards) {
      map.set(card.slug, card);
    }
    return map;
  }, [cards]);

  // Sync if Next searchParams changes on initial hydration or link nav
  useEffect(() => {
    const param = searchParams.get("item")?.trim() || null;
    setActiveSlug(param);
    if (param) setDismissedNotFoundSlug(null);
  }, [searchParams]);

  // Listen to browser Back / Forward
  useEffect(() => {
    function handlePopState() {
      const slug = readItemParamFromWindow();
      setActiveSlug(slug);
      if (!slug && triggerElRef.current) {
        const el = triggerElRef.current;
        triggerElRef.current = null;
        requestAnimationFrame(() => el.focus());
      }
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openCard = useCallback((card: T, triggerEl: HTMLElement | null = null) => {
    if (triggerEl) {
      triggerElRef.current = triggerEl;
    }
    setDismissedNotFoundSlug(null);
    setActiveSlug(card.slug);

    const nextDepth = readOverlayDepthFromHistory() + 1;
    const url = new URL(window.location.href);
    url.searchParams.set("item", card.slug);
    window.history.pushState(
      { overlaySlug: card.slug, overlayDepth: nextDepth } satisfies OverlayHistoryState,
      "",
      url.toString(),
    );
  }, []);

  const closeCard = useCallback(() => {
    const depth = readOverlayDepthFromHistory();
    if (depth > 0) {
      window.history.go(-depth);
      return;
    }

    setActiveSlug(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("item");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);

    if (triggerElRef.current) {
      const el = triggerElRef.current;
      triggerElRef.current = null;
      requestAnimationFrame(() => el.focus());
    }
  }, []);

  const dismissNotFound = useCallback(() => {
    setDismissedNotFoundSlug(activeSlug);
    setActiveSlug(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("item");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [activeSlug]);

  const activeCard = activeSlug ? cardBySlug.get(activeSlug) ?? null : null;
  const notFound = Boolean(activeSlug && !activeCard && dismissedNotFoundSlug !== activeSlug);

  return {
    activeCard,
    activeSlug,
    notFound,
    openCard,
    closeCard,
    dismissNotFound,
  };
}
