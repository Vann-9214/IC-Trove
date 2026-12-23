import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  isValidCalendarDate,
  isValidUrl,
  validateProjectData,
} from "../scripts/validate-data";

const tempDirs: string[] = [];

function createFixture(options?: {
  site?: Record<string, unknown>;
  openSource?: unknown[];
  websites?: unknown[];
  images?: Record<string, string | Buffer>;
}): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ic-trove-val-"));
  tempDirs.push(dir);
  fs.mkdirSync(path.join(dir, "data"), { recursive: true });
  fs.mkdirSync(path.join(dir, "public", "images"), { recursive: true });

  const defaultSite = {
    heroHeadline: "IC Trove",
    heroTagline: "Curated finds.",
    aboutParagraphs: ["About paragraph."],
    avatar: "/images/avatar.svg",
    suggestNote: "Send suggestions.",
    contactLinks: [{ label: "Email", url: "mailto:owner@example.com" }],
    web3formsAccessKey: "test-key",
  };

  fs.writeFileSync(
    path.join(dir, "data", "site.json"),
    JSON.stringify(options?.site ?? defaultSite, null, 2),
  );
  fs.writeFileSync(
    path.join(dir, "data", "open-source.json"),
    JSON.stringify(options?.openSource ?? [], null, 2),
  );
  fs.writeFileSync(
    path.join(dir, "data", "websites.json"),
    JSON.stringify(options?.websites ?? [], null, 2),
  );

  const images = options?.images ?? {
    "images/avatar.svg": "<svg></svg>",
    "images/sample.svg": "<svg></svg>",
  };
  for (const [relPath, content] of Object.entries(images)) {
    const full = path.join(dir, "public", relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }

  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

const validCard = {
  slug: "sample-project",
  name: "Sample Project",
  url: "https://github.com/example/sample",
  description: "Short description.",
  fullDescription: "Long description.",
  tags: ["typescript"],
  images: [{ src: "/images/sample.svg", alt: "Sample preview" }],
  dateAdded: "2026-05-10",
};

describe("validator helpers", () => {
  it("validates real calendar YYYY-MM-DD dates", () => {
    expect(isValidCalendarDate("2026-05-10")).toBe(true);
    expect(isValidCalendarDate("2024-02-29")).toBe(true);
    expect(isValidCalendarDate("2026-02-29")).toBe(false);
    expect(isValidCalendarDate("2026-13-01")).toBe(false);
    expect(isValidCalendarDate("05-10-2026")).toBe(false);
  });

  it("validates http(s) and optional mailto URLs", () => {
    expect(isValidUrl("https://github.com/Vann-9214")).toBe(true);
    expect(isValidUrl("http://example.com")).toBe(true);
    expect(isValidUrl("mailto:owner@example.com", true)).toBe(true);
    expect(isValidUrl("mailto:owner@example.com", false)).toBe(false);
    expect(isValidUrl("mailto:", true)).toBe(false);
    expect(isValidUrl("mailto:   ", true)).toBe(false);
    expect(isValidUrl("javascript:alert(1)", true)).toBe(false);
    expect(isValidUrl("data:text/html,<script>alert(1)</script>", true)).toBe(false);
    expect(isValidUrl("ftp://example.com/file.txt", true)).toBe(false);
    expect(isValidUrl("not-a-url", true)).toBe(false);
  });
});

describe("validateProjectData", () => {
  it("passes on valid fixture data", () => {
    const dir = createFixture({ openSource: [validCard] });
    const result = validateProjectData(dir);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("fails on duplicate slug across both files and names both cards", () => {
    const dir = createFixture({
      openSource: [{ ...validCard, name: "OS Entry" }],
      websites: [{ ...validCard, name: "Site Entry" }],
    });
    const result = validateProjectData(dir);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0]).toContain("sample-project");
    expect(result.errors[0]).toContain("OS Entry");
    expect(result.errors[0]).toContain("Site Entry");
  });

  it("fails on missing image file, bad date, and empty images list", () => {
    const dir = createFixture({
      openSource: [
        {
          ...validCard,
          dateAdded: "2026-02-30",
          images: [{ src: "/images/missing.png", alt: "Missing" }],
        },
        {
          ...validCard,
          slug: "no-images",
          name: "No Images Card",
          images: [],
        },
      ],
    });
    const result = validateProjectData(dir);
    expect(result.errors.some((e) => e.includes("dateAdded"))).toBe(true);
    expect(result.errors.some((e) => e.includes("missing.png"))).toBe(true);
    expect(result.errors.some((e) => e.includes("No Images Card"))).toBe(true);
  });

  it("warns without failing when an image exceeds 1 MB", () => {
    const bigBuffer = Buffer.alloc(1024 * 1024 + 50);
    const dir = createFixture({
      openSource: [
        {
          ...validCard,
          images: [{ src: "/images/big.png", alt: "Big image" }],
        },
      ],
      images: {
        "images/avatar.svg": "<svg></svg>",
        "images/big.png": bigBuffer,
      },
    });
    const result = validateProjectData(dir);
    expect(result.errors).toEqual([]);
    expect(result.warnings.length).toBe(1);
    expect(result.warnings[0]).toContain("big.png");
  });

  it("rejects path traversal, non-leading-slash, and directory image paths", () => {
    const dir = createFixture({
      openSource: [
        {
          ...validCard,
          slug: "traversal-card",
          name: "Traversal Card",
          images: [{ src: "/../../package.json", alt: "Escapes public" }],
        },
        {
          ...validCard,
          slug: "relative-src",
          name: "Relative Src Card",
          images: [{ src: "images/sample.svg", alt: "No leading slash" }],
        },
        {
          ...validCard,
          slug: "dir-src",
          name: "Dir Src Card",
          images: [{ src: "/images", alt: "Directory path" }],
        },
      ],
    });
    const outsidePkg = path.join(path.dirname(dir), "package.json");
    const createdOutside = !fs.existsSync(outsidePkg);
    if (createdOutside) {
      fs.writeFileSync(outsidePkg, "{}");
    }
    try {
      const result = validateProjectData(dir);
      expect(result.errors.some((e) => e.includes("escapes public/"))).toBe(true);
      expect(result.errors.some((e) => e.includes('must start with "/"'))).toBe(true);
      expect(result.errors.some((e) => e.includes("is not a file"))).toBe(true);
    } finally {
      if (createdOutside) {
        fs.rmSync(outsidePkg, { force: true });
      }
    }
  });

  it("rejects invalid slug formats and same-file duplicate slugs", () => {
    const dir = createFixture({
      openSource: [
        { ...validCard, slug: "UpperCase", name: "Upper Card" },
        { ...validCard, slug: "bad_slug", name: "Underscore Card" },
        { ...validCard, slug: "-leading", name: "Leading Hyphen" },
        { ...validCard, slug: "trailing-", name: "Trailing Hyphen" },
        { ...validCard, slug: "dup-slug", name: "First Dup" },
        { ...validCard, slug: "dup-slug", name: "Second Dup" },
      ],
    });
    const result = validateProjectData(dir);
    expect(result.errors.some((e) => e.includes('"UpperCase"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"bad_slug"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"-leading"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"trailing-"'))).toBe(true);
    expect(
      result.errors.some(
        (e) =>
          e.includes('Duplicate slug "dup-slug"') &&
          e.includes("First Dup") &&
          e.includes("Second Dup"),
      ),
    ).toBe(true);
  });

  it("reports missing JSON, invalid JSON, and non-array card roots", () => {
    const dir = createFixture();
    fs.unlinkSync(path.join(dir, "data", "websites.json"));
    fs.writeFileSync(path.join(dir, "data", "open-source.json"), "{ invalid json");
    const missingAndInvalid = validateProjectData(dir);
    expect(missingAndInvalid.errors.some((e) => e.includes("data/websites.json: file is missing"))).toBe(
      true,
    );
    expect(missingAndInvalid.errors.some((e) => e.includes("data/open-source.json: invalid JSON"))).toBe(
      true,
    );

    fs.writeFileSync(path.join(dir, "data", "open-source.json"), JSON.stringify({ not: "array" }));
    fs.writeFileSync(path.join(dir, "data", "websites.json"), "[]");
    const nonArray = validateProjectData(dir);
    expect(
      nonArray.errors.some((e) => e.includes("data/open-source.json: root value must be a JSON array")),
    ).toBe(true);
  });

  it("reports site.json required-field failures", () => {
    const dir = createFixture({
      site: {
        heroHeadline: "   ",
        heroTagline: "",
        aboutParagraphs: [],
        avatar: "",
        suggestNote: "",
        web3formsAccessKey: "",
        contactLinks: [{ label: "", url: "javascript:alert(1)" }],
      },
    });
    const result = validateProjectData(dir);
    expect(result.errors.some((e) => e.includes('"heroHeadline"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"heroTagline"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"aboutParagraphs"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"avatar"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"suggestNote"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('"web3formsAccessKey"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('missing or empty "label"'))).toBe(true);
    expect(result.errors.some((e) => e.includes('invalid "url"'))).toBe(true);
  });

  it("rejects missing alt text and empty or non-string tags", () => {
    const dir = createFixture({
      openSource: [
        {
          ...validCard,
          slug: "bad-alt-card",
          name: "Bad Alt Card",
          images: [{ src: "/images/sample.svg", alt: "   " }],
        },
        {
          ...validCard,
          slug: "empty-tag-card",
          name: "Empty Tag Card",
          tags: ["valid", ""],
        },
        {
          ...validCard,
          slug: "non-string-tag-card",
          name: "Non String Tag Card",
          tags: ["valid", 42],
        },
      ],
    });
    const result = validateProjectData(dir);
    expect(result.errors.some((e) => e.includes('Bad Alt Card') && e.includes('"alt"'))).toBe(true);
    expect(result.errors.some((e) => e.includes("Empty Tag Card") && e.includes('"tags"'))).toBe(true);
    expect(
      result.errors.some((e) => e.includes("Non String Tag Card") && e.includes('"tags"')),
    ).toBe(true);
  });

  it("accepts valid optional psDescription", () => {
    const dir = createFixture({
      openSource: [
        {
          ...validCard,
          psDescription: "Daily driver for quick file navigation.",
        },
      ],
    });
    const result = validateProjectData(dir);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it("rejects empty or non-string psDescription", () => {
    const dir = createFixture({
      openSource: [
        { ...validCard, slug: "empty-ps", name: "Empty PS", psDescription: "   " },
        { ...validCard, slug: "num-ps", name: "Num PS", psDescription: 123 },
      ],
    });
    const result = validateProjectData(dir);
    expect(result.errors.some((e) => e.includes("Empty PS") && e.includes('"psDescription"'))).toBe(true);
    expect(result.errors.some((e) => e.includes("Num PS") && e.includes('"psDescription"'))).toBe(true);
  });

  it("validates optional giscus config in site.json", () => {
    const configuredDir = createFixture({
      site: {
        heroHeadline: "IC Trove",
        heroTagline: "Curated finds.",
        aboutParagraphs: ["About paragraph."],
        avatar: "/images/avatar.svg",
        suggestNote: "Send suggestions.",
        contactLinks: [{ label: "Email", url: "mailto:owner@example.com" }],
        web3formsAccessKey: "test-key",
        giscus: {
          repo: "Vann-9214/IC-Trove",
          repoId: "R_kgDOExample",
          category: "General",
          categoryId: "DIC_kwDOExample",
          reactionsEnabled: true,
          inputPosition: "top",
          lang: "en",
        },
      },
    });
    expect(validateProjectData(configuredDir)).toEqual({ errors: [], warnings: [] });

    const unconfiguredDir = createFixture({
      site: {
        heroHeadline: "IC Trove",
        heroTagline: "Curated finds.",
        aboutParagraphs: ["About paragraph."],
        avatar: "/images/avatar.svg",
        suggestNote: "Send suggestions.",
        contactLinks: [{ label: "Email", url: "mailto:owner@example.com" }],
        web3formsAccessKey: "test-key",
        giscus: {
          repo: "Vann-9214/IC-Trove",
          repoId: "",
          category: "General",
          categoryId: "",
        },
      },
    });
    const unconfiguredResult = validateProjectData(unconfiguredDir);
    expect(unconfiguredResult.errors).toEqual([]);
    expect(unconfiguredResult.warnings.length).toBe(1);
    expect(unconfiguredResult.warnings[0]).toContain("giscus");

    const invalidDir = createFixture({
      site: {
        heroHeadline: "IC Trove",
        heroTagline: "Curated finds.",
        aboutParagraphs: ["About paragraph."],
        avatar: "/images/avatar.svg",
        suggestNote: "Send suggestions.",
        contactLinks: [{ label: "Email", url: "mailto:owner@example.com" }],
        web3formsAccessKey: "test-key",
        giscus: {
          repo: "not-a-repo",
          repoId: "R_only",
          category: "",
          categoryId: "",
          reactionsEnabled: "yes",
          inputPosition: "middle",
          lang: "",
        },
      },
    });
    const invalidResult = validateProjectData(invalidDir);
    expect(invalidResult.errors.some((e) => e.includes('invalid "repo"'))).toBe(true);
    expect(invalidResult.errors.some((e) => e.includes('missing or empty "category"'))).toBe(true);
    expect(invalidResult.errors.some((e) => e.includes('both "repoId" and "categoryId"'))).toBe(true);
    expect(invalidResult.errors.some((e) => e.includes('"reactionsEnabled"'))).toBe(true);
    expect(invalidResult.errors.some((e) => e.includes('"inputPosition"'))).toBe(true);
    expect(invalidResult.errors.some((e) => e.includes('"lang"'))).toBe(true);
  });
});
