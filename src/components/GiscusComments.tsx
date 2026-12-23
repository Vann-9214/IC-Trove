"use client";

import { useEffect, useRef } from "react";
import { buildGiscusScriptAttributes } from "@/lib/giscus";
import type { GiscusConfig } from "@/lib/types";

interface GiscusCommentsProps {
  config: GiscusConfig;
  cardSlug: string;
}

export function GiscusComments({ config, cardSlug }: GiscusCommentsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.replaceChildren();

    const script = document.createElement("script");
    script.src = "https://giscus.app/client.js";
    script.async = true;
    script.crossOrigin = "anonymous";

    const attributes = buildGiscusScriptAttributes(
      { ...config, reactionsEnabled: false },
      cardSlug,
    );
    for (const [key, value] of Object.entries(attributes)) {
      script.setAttribute(key, value);
    }

    container.appendChild(script);

    return () => {
      container.replaceChildren();
    };
  }, [
    config.repo,
    config.repoId,
    config.category,
    config.categoryId,
    config.inputPosition,
    config.lang,
    cardSlug,
  ]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-[var(--ink-muted)]">
        Powered by GitHub Discussions — sign in with GitHub to leave a comment.
      </p>
      <div ref={containerRef} className="giscus min-h-[200px]" />
    </div>
  );
}
