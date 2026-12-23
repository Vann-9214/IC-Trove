import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_IMAGE_BYTES = 1024 * 1024; // ~1 MB warning threshold

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidUrl(value: string, allowMailto = false): boolean {
  if (typeof value !== "string" || value.trim().length === 0) return false;
  try {
    const parsed = new URL(value);
    if (allowMailto && parsed.protocol === "mailto:") {
      return parsed.pathname.trim().length > 0;
    }
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const GISCUS_REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const GIST_ID_RE = /^[a-f0-9]{20,64}$/i;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function resolvePublicAssetPath(publicDir: string, src: string): string | null {
  const relative = src.replace(/^\/+/, "");
  const resolvedPublicDir = path.resolve(publicDir);
  const resolvedPath = path.resolve(resolvedPublicDir, relative);
  if (!resolvedPath.startsWith(resolvedPublicDir + path.sep)) {
    return null;
  }
  return resolvedPath;
}

function checkImageAsset(
  publicDir: string,
  src: string,
  contextLabel: string,
  errors: string[],
  warnings: string[],
  checkedWarnings: Set<string>,
): void {
  if (!isNonEmptyString(src) || !src.startsWith("/")) {
    errors.push(`${contextLabel}: image path "${String(src)}" must start with "/".`);
    return;
  }
  const fullPath = resolvePublicAssetPath(publicDir, src);
  if (!fullPath) {
    errors.push(`${contextLabel}: image path "${src}" escapes public/.`);
    return;
  }
  if (!fs.existsSync(fullPath)) {
    errors.push(`${contextLabel}: image file "${src}" does not exist in public/.`);
    return;
  }
  const lstats = fs.lstatSync(fullPath);
  if (lstats.isSymbolicLink()) {
    errors.push(`${contextLabel}: image path "${src}" must not be a symlink.`);
    return;
  }
  const realPublicDir = fs.realpathSync(publicDir);
  const realFilePath = fs.realpathSync(fullPath);
  const cmpPublic = process.platform === "win32" ? realPublicDir.toLowerCase() : realPublicDir;
  const cmpFile = process.platform === "win32" ? realFilePath.toLowerCase() : realFilePath;
  if (!cmpFile.startsWith(cmpPublic + path.sep)) {
    errors.push(`${contextLabel}: image path "${src}" resolves outside public/.`);
    return;
  }
  const stats = fs.statSync(fullPath);
  if (!stats.isFile()) {
    errors.push(`${contextLabel}: image path "${src}" is not a file.`);
    return;
  }
  if (stats.size > MAX_IMAGE_BYTES && !checkedWarnings.has(fullPath)) {
    checkedWarnings.add(fullPath);
    const mb = (stats.size / (1024 * 1024)).toFixed(2);
    warnings.push(
      `Warning: "${src}" is ${mb} MB (over 1 MB). Consider compressing it for faster static loads.`,
    );
  }
}

function parseJsonFile(
  filePath: string,
  fileLabel: string,
  errors: string[],
): { ok: true; data: unknown } | { ok: false } {
  if (!fs.existsSync(filePath)) {
    errors.push(`${fileLabel}: file is missing.`);
    return { ok: false };
  }
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return { ok: true, data: JSON.parse(raw) as unknown };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    errors.push(`${fileLabel}: invalid JSON (${message}).`);
    return { ok: false };
  }
}

export function validateProjectData(rootDir: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const checkedWarnings = new Set<string>();
  const publicDir = path.join(rootDir, "public");

  // 1. Validate data/site.json
  const siteFile = "data/site.json";
  const siteParsed = parseJsonFile(path.join(rootDir, siteFile), siteFile, errors);
  if (siteParsed.ok) {
    const site = siteParsed.data;
    if (!site || typeof site !== "object" || Array.isArray(site)) {
      errors.push(`${siteFile}: root value must be a JSON object.`);
    } else {
      const s = site as Record<string, unknown>;
      if (!isNonEmptyString(s.heroHeadline)) {
        errors.push(`${siteFile}: missing or empty field "heroHeadline".`);
      }
      if (!isNonEmptyString(s.heroTagline)) {
        errors.push(`${siteFile}: missing or empty field "heroTagline".`);
      }
      if (
        !Array.isArray(s.aboutParagraphs) ||
        s.aboutParagraphs.length === 0 ||
        !s.aboutParagraphs.every(isNonEmptyString)
      ) {
        errors.push(`${siteFile}: "aboutParagraphs" must be a non-empty array of strings.`);
      }
      if (!isNonEmptyString(s.avatar)) {
        errors.push(`${siteFile}: missing or empty field "avatar".`);
      } else {
        checkImageAsset(publicDir, s.avatar, `${siteFile} [avatar]`, errors, warnings, checkedWarnings);
      }
      if (!isNonEmptyString(s.suggestNote)) {
        errors.push(`${siteFile}: missing or empty field "suggestNote".`);
      }
      if (!isNonEmptyString(s.web3formsAccessKey)) {
        errors.push(`${siteFile}: missing or empty field "web3formsAccessKey".`);
      }
      if (s.ratingsGistId !== undefined) {
        if (!isNonEmptyString(s.ratingsGistId) || !GIST_ID_RE.test(s.ratingsGistId.trim())) {
          errors.push(
            `${siteFile}: invalid "ratingsGistId" ("${String(s.ratingsGistId)}"). Expected a GitHub Gist hex ID.`,
          );
        }
      }
      if (!Array.isArray(s.contactLinks) || s.contactLinks.length === 0) {
        errors.push(`${siteFile}: "contactLinks" must be a non-empty array.`);
      } else {
        s.contactLinks.forEach((link, idx) => {
          if (!link || typeof link !== "object" || Array.isArray(link)) {
            errors.push(`${siteFile} contactLinks[${idx}]: must be an object.`);
            return;
          }
          const l = link as Record<string, unknown>;
          if (!isNonEmptyString(l.label)) {
            errors.push(`${siteFile} contactLinks[${idx}]: missing or empty "label".`);
          }
          if (!isNonEmptyString(l.url) || !isValidUrl(l.url, true)) {
            errors.push(
              `${siteFile} contactLinks[${idx}] ("${String(l.label ?? "")}"): invalid "url" ("${String(l.url ?? "")}").`,
            );
          }
        });
      }
      if (s.giscus !== undefined) {
        if (!s.giscus || typeof s.giscus !== "object" || Array.isArray(s.giscus)) {
          errors.push(`${siteFile}: "giscus" must be an object.`);
        } else {
          const g = s.giscus as Record<string, unknown>;
          if (!isNonEmptyString(g.repo) || !GISCUS_REPO_RE.test(g.repo.trim())) {
            errors.push(
              `${siteFile} giscus: invalid "repo" ("${String(g.repo ?? "")}"). Expected "owner/repo".`,
            );
          }
          if (!isNonEmptyString(g.category)) {
            errors.push(`${siteFile} giscus: missing or empty "category".`);
          }
          if (typeof g.repoId !== "string") {
            errors.push(`${siteFile} giscus: "repoId" must be a string.`);
          }
          if (typeof g.categoryId !== "string") {
            errors.push(`${siteFile} giscus: "categoryId" must be a string.`);
          }
          if (typeof g.repoId === "string" && typeof g.categoryId === "string") {
            const hasRepoId = g.repoId.trim().length > 0;
            const hasCategoryId = g.categoryId.trim().length > 0;
            if (hasRepoId !== hasCategoryId) {
              errors.push(
                `${siteFile} giscus: both "repoId" and "categoryId" must be set together.`,
              );
            } else if (!hasRepoId && !hasCategoryId) {
              warnings.push(
                `Warning: ${siteFile} giscus is missing "repoId" and "categoryId"; community comments are disabled until configured via https://giscus.app.`,
              );
            }
          }
          if (g.reactionsEnabled !== undefined && typeof g.reactionsEnabled !== "boolean") {
            errors.push(`${siteFile} giscus: "reactionsEnabled" must be a boolean.`);
          }
          if (
            g.inputPosition !== undefined &&
            g.inputPosition !== "top" &&
            g.inputPosition !== "bottom"
          ) {
            errors.push(`${siteFile} giscus: "inputPosition" must be "top" or "bottom".`);
          }
          if (g.lang !== undefined && !isNonEmptyString(g.lang)) {
            errors.push(`${siteFile} giscus: "lang" must be a non-empty string.`);
          }
        }
      }
    }
  }

  // 2. Validate card files and cross-file slug uniqueness
  const cardFiles = ["data/open-source.json", "data/websites.json"];
  const seenSlugs = new Map<string, string>();

  for (const fileLabel of cardFiles) {
    const parsed = parseJsonFile(path.join(rootDir, fileLabel), fileLabel, errors);
    if (!parsed.ok) continue;

    if (!Array.isArray(parsed.data)) {
      errors.push(`${fileLabel}: root value must be a JSON array.`);
      continue;
    }

    parsed.data.forEach((entry, idx) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        errors.push(`${fileLabel}[${idx}]: card entry must be an object.`);
        return;
      }

      const card = entry as Record<string, unknown>;
      const cardName = isNonEmptyString(card.name) ? card.name : `entry #${idx + 1}`;
      const label = `${fileLabel} ("${cardName}")`;

      if (!isNonEmptyString(card.slug)) {
        errors.push(`${label}: missing or empty field "slug".`);
      } else {
        const slug = card.slug.trim();
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
          errors.push(
            `${label}: invalid "slug" ("${slug}"). Use lowercase letters, numbers, and hyphens only.`,
          );
        }
        const existing = seenSlugs.get(slug);
        if (existing) {
          errors.push(
            `Duplicate slug "${slug}" found in ${label} and ${existing}. Every slug must be unique across both files.`,
          );
        } else {
          seenSlugs.set(slug, label);
        }
      }

      if (!isNonEmptyString(card.name)) {
        errors.push(`${label}: missing or empty field "name".`);
      }
      if (!isNonEmptyString(card.url) || !isValidUrl(card.url, false)) {
        errors.push(`${label}: invalid or missing field "url" ("${String(card.url ?? "")}").`);
      }
      if (!isNonEmptyString(card.description)) {
        errors.push(`${label}: missing or empty field "description".`);
      }
      if (!isNonEmptyString(card.fullDescription)) {
        errors.push(`${label}: missing or empty field "fullDescription".`);
      }
      if (!Array.isArray(card.tags) || !card.tags.every(isNonEmptyString)) {
        errors.push(`${label}: "tags" must be an array of non-empty strings.`);
      }
      if (!isNonEmptyString(card.dateAdded) || !isValidCalendarDate(card.dateAdded)) {
        errors.push(
          `${label}: invalid "dateAdded" ("${String(card.dateAdded ?? "")}"). Expected real YYYY-MM-DD date.`,
        );
      }
      if (card.psDescription !== undefined && !isNonEmptyString(card.psDescription)) {
        errors.push(`${label}: "psDescription" must be a non-empty string when provided.`);
      }
      if (!Array.isArray(card.images) || card.images.length === 0) {
        errors.push(`${label}: "images" must be a non-empty array.`);
      } else {
        card.images.forEach((img, imgIdx) => {
          if (!img || typeof img !== "object" || Array.isArray(img)) {
            errors.push(`${label} images[${imgIdx}]: must be an object with "src" and "alt".`);
            return;
          }
          const image = img as Record<string, unknown>;
          if (!isNonEmptyString(image.alt)) {
            errors.push(`${label} images[${imgIdx}]: missing or empty "alt" text.`);
          }
          if (!isNonEmptyString(image.src)) {
            errors.push(`${label} images[${imgIdx}]: missing or empty "src".`);
          } else {
            checkImageAsset(
              publicDir,
              image.src,
              `${label} images[${imgIdx}]`,
              errors,
              warnings,
              checkedWarnings,
            );
          }
        });
      }
    });
  }

  return { errors, warnings };
}

function runCli(): void {
  const rootDir = process.cwd();
  const { errors, warnings } = validateProjectData(rootDir);

  for (const warning of warnings) {
    console.warn(warning);
  }

  if (errors.length > 0) {
    console.error(`\nData validation failed with ${errors.length} error(s):\n`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.log("Data validation passed.");
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  runCli();
}
