import type { GiscusConfig } from "./types";

export const GISCUS_REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function isGiscusConfigured(
  config?: GiscusConfig | null,
): config is GiscusConfig {
  if (!config) return false;
  return (
    GISCUS_REPO_PATTERN.test(config.repo.trim()) &&
    config.repoId.trim().length > 0 &&
    config.category.trim().length > 0 &&
    config.categoryId.trim().length > 0
  );
}

export function buildGiscusScriptAttributes(
  config: GiscusConfig,
  cardSlug: string,
): Record<string, string> {
  return {
    "data-repo": config.repo.trim(),
    "data-repo-id": config.repoId.trim(),
    "data-category": config.category.trim(),
    "data-category-id": config.categoryId.trim(),
    "data-mapping": "specific",
    "data-term": cardSlug,
    "data-strict": "1",
    "data-reactions-enabled": config.reactionsEnabled === true ? "1" : "0",
    "data-emit-metadata": "0",
    "data-input-position": config.inputPosition === "bottom" ? "bottom" : "top",
    "data-theme": "light",
    "data-lang": config.lang?.trim() || "en",
    "data-loading": "lazy",
  };
}
