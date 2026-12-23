import { describe, expect, it } from "vitest";
import { buildGiscusScriptAttributes, isGiscusConfigured } from "@/lib/giscus";

describe("giscus helpers", () => {
  const validConfig = {
    repo: "Vann-9214/IC-Trove",
    repoId: "R_kgDOExample",
    category: "General",
    categoryId: "DIC_kwDOExample",
    reactionsEnabled: true,
    inputPosition: "top" as const,
    lang: "en",
  };

  it("detects when giscus is fully configured vs incomplete", () => {
    expect(isGiscusConfigured(validConfig)).toBe(true);
    expect(isGiscusConfigured(undefined)).toBe(false);
    expect(isGiscusConfigured(null)).toBe(false);
    expect(isGiscusConfigured({ ...validConfig, repoId: "" })).toBe(false);
    expect(isGiscusConfigured({ ...validConfig, categoryId: "   " })).toBe(false);
    expect(isGiscusConfigured({ ...validConfig, repo: "invalid-repo" })).toBe(false);
    expect(isGiscusConfigured({ ...validConfig, category: "" })).toBe(false);
  });

  it("builds strict slug-mapped script attributes with light theme and lazy loading", () => {
    const attrs = buildGiscusScriptAttributes(validConfig, "gelenmedya-rustyfiles");
    expect(attrs).toEqual({
      "data-repo": "Vann-9214/IC-Trove",
      "data-repo-id": "R_kgDOExample",
      "data-category": "General",
      "data-category-id": "DIC_kwDOExample",
      "data-mapping": "specific",
      "data-term": "gelenmedya-rustyfiles",
      "data-strict": "1",
      "data-reactions-enabled": "1",
      "data-emit-metadata": "0",
      "data-input-position": "top",
      "data-theme": "light",
      "data-lang": "en",
      "data-loading": "lazy",
    });
  });

  it("defaults reactionsEnabled to 0 and respects explicit true/false", () => {
    const defaultAttrs = buildGiscusScriptAttributes(
      {
        repo: "Vann-9214/IC-Trove",
        repoId: "R_kgDOExample",
        category: "General",
        categoryId: "DIC_kwDOExample",
      },
      "my-card",
    );
    expect(defaultAttrs["data-reactions-enabled"]).toBe("0");

    const attrs = buildGiscusScriptAttributes(
      {
        ...validConfig,
        reactionsEnabled: false,
        inputPosition: "bottom",
        lang: "ja",
      },
      "my-card",
    );
    expect(attrs["data-reactions-enabled"]).toBe("0");
    expect(attrs["data-input-position"]).toBe("bottom");
    expect(attrs["data-lang"]).toBe("ja");
  });
});
