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
    expect(isValidUrl("mailto:owner@example.com", true)).toBe(true);
    expect(isValidUrl("mailto:owner@example.com", false)).toBe(false);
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
});
