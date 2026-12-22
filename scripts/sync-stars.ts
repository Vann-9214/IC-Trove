import fs from "node:fs";
import path from "node:path";
import type { CardItem } from "../src/lib/types";

const DEFAULT_USERNAME = "Vann-9214";
const USERNAME = process.env.GITHUB_STARS_USER || DEFAULT_USERNAME;
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

const ROOT_DIR = process.cwd();
const OPEN_SOURCE_PATH = path.join(ROOT_DIR, "data", "open-source.json");
const IMAGES_DIR = path.join(ROOT_DIR, "public", "images", "repos");
const FETCH_TIMEOUT_MS = 15_000;
const MAX_PAGES = 50;
const MAX_RATE_LIMIT_RETRIES = 2;

const IMAGE_MIME_TO_EXT = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/jpg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);

const REPO_FULL_NAME_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const MAX_OG_BYTES = 1024 * 1024;

function matchesImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (ext === "png") {
    return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === "jpg") {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === "webp") {
    return (
      buf.length >= 12 &&
      buf.toString("ascii", 0, 4) === "RIFF" &&
      buf.toString("ascii", 8, 12) === "WEBP"
    );
  }
  if (ext === "gif") {
    if (buf.length < 6) return false;
    const hdr = buf.toString("ascii", 0, 6);
    return hdr === "GIF89a" || hdr === "GIF87a";
  }
  return false;
}

async function readBodyWithLimit(res: Response, maxBytes: number): Promise<Buffer | null> {
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

function normalizeSingleLine(value: string): string {
  return value.replace(/\r?\n+/g, " ").replace(/\s+/g, " ").trim();
}

function getRetryDelayMs(res: Response, body: string): number | null {
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get("retry-after"));
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter, 60) * 1000;
    }
    return 5_000;
  }
  if (res.status === 403) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    const isSecondary = /secondary rate limit/i.test(body);
    if (remaining === "0" || isSecondary) {
      const retryAfter = Number(res.headers.get("retry-after"));
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        return Math.min(retryAfter, 60) * 1000;
      }
      return 5_000;
    }
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface StarredRepoPayload {
  starred_at?: string;
  repo: {
    full_name: string;
    name: string;
    html_url: string;
    description: string | null;
    homepage: string | null;
    stargazers_count: number;
    forks_count: number;
    language: string | null;
    license?: { spdx_id?: string | null; name?: string | null } | null;
    topics?: string[];
    pushed_at?: string | null;
    owner?: { login?: string };
  };
}

function slugify(fullName: string): string {
  return fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.star+json",
    "User-Agent": "IC-Trove-Sync/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (TOKEN) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  return headers;
}

async function fetchAllStarredRepos(): Promise<StarredRepoPayload[]> {
  const all: StarredRepoPayload[] = [];
  let page = 1;
  const perPage = 100;

  while (page <= MAX_PAGES) {
    const endpoint =
      process.env.USE_AUTH_STARRED === "true" && TOKEN
        ? `https://api.github.com/user/starred?per_page=${perPage}&page=${page}`
        : `https://api.github.com/users/${encodeURIComponent(USERNAME)}/starred?per_page=${perPage}&page=${page}`;

    let res: Response | null = null;
    for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
      const response = await fetch(endpoint, {
        headers: buildHeaders(),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (response.ok) {
        res = response;
        break;
      }
      const body = await response.text().catch(() => "");
      const delayMs = getRetryDelayMs(response, body);
      if (delayMs !== null && attempt < MAX_RATE_LIMIT_RETRIES) {
        console.warn(
          `GitHub API rate limit (${response.status}) on page ${page}; retrying in ${Math.round(delayMs / 1000)}s...`,
        );
        await sleep(delayMs);
        continue;
      }
      throw new Error(`GitHub API ${response.status} on page ${page}: ${body.slice(0, 200)}`);
    }

    if (!res) {
      throw new Error(`GitHub API failed on page ${page} after retries.`);
    }

    const batch = (await res.json()) as (StarredRepoPayload | StarredRepoPayload["repo"])[];
    if (!Array.isArray(batch) || batch.length === 0) break;

    for (const item of batch) {
      if ("repo" in item && item.repo) {
        all.push(item);
      } else {
        all.push({ repo: item as StarredRepoPayload["repo"] });
      }
    }

    if (batch.length < perPage) break;
    page += 1;
  }

  if (page > MAX_PAGES) {
    console.warn(`Reached max page guard (${MAX_PAGES}); stopping pagination.`);
  }

  return all;
}

function updateMetadataBlock(fullDescription: string, repo: StarredRepoPayload["repo"], dateAdded: string): string {
  const metaLines = [
    `Repository: ${repo.full_name}`,
    `GitHub stars: ${Number(repo.stargazers_count || 0).toLocaleString("en-US")}`,
  ];
  if (repo.language) metaLines.push(`Primary language: ${repo.language}`);
  if (repo.license?.spdx_id && repo.license.spdx_id !== "NOASSERTION") {
    metaLines.push(`License: ${repo.license.spdx_id}`);
  } else if (repo.license?.name) {
    metaLines.push(`License: ${repo.license.name}`);
  }
  if (typeof repo.forks_count === "number") {
    metaLines.push(`Forks: ${Number(repo.forks_count).toLocaleString("en-US")}`);
  }
  const homepage = repo.homepage ? normalizeSingleLine(repo.homepage) : "";
  if (homepage) {
    metaLines.push(`Homepage: ${homepage}`);
  }
  metaLines.push(`Starred on: ${dateAdded}`);
  const metaBlock = metaLines.join("\n");

  const parts = fullDescription.split(/\n\n+/);
  let existingMetaIdx = -1;
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (/^Repository:\s+\S+\nGitHub stars:\s+/.test(parts[i].trim())) {
      existingMetaIdx = i;
      break;
    }
  }
  if (existingMetaIdx !== -1) {
    parts[existingMetaIdx] = metaBlock;
    return parts.join("\n\n");
  }
  return [...parts, metaBlock].join("\n\n");
}

const TAG_RULES: Array<{ tag: string; pattern: RegExp }> = [
  { tag: "agent-skills", pattern: /\b(skill|skills|claude-code-plugin|claude-code-skill)\b/i },
  { tag: "mcp", pattern: /\b(mcp|model-context-protocol)\b/i },
  { tag: "ai-agents", pattern: /\b(agent|agents|agentic|claude-code|codex|multi-?agent|swarm|langchain|langflow)\b/i },
  { tag: "llm-apis", pattern: /\b(llm|openai|free-?llm|token|fine-?tuning|transformers|inference|openrouter)\b/i },
  { tag: "ui-design", pattern: /\b(ui|ux|design|css|svg|slides|prototyping|tailwind|frontend)\b/i },
  { tag: "video-audio", pattern: /\b(video|audio|voice|tts|subtitle|dubbing|sound|sfx|remotion|animation)\b/i },
  { tag: "gamedev", pattern: /\b(game|gamedev|godot|unity|unreal|sprite|pixel-?art|aseprite)\b/i },
  { tag: "3d-graphics", pattern: /\b(3d|three\.?js|shader|webgl|diffusion|comfyui|isometric|graphics)\b/i },
  { tag: "web-data", pattern: /\b(scrape|crawler|crawl|seo|api-?list|public-?apis|web-?search|analytics)\b/i },
  { tag: "documents", pattern: /\b(pdf|markdown|docx|office|epub|document|converter)\b/i },
  { tag: "security", pattern: /\b(security|audit|redteam|pentest|reverse-?engineer|vulnerability)\b/i },
  { tag: "self-hosted", pattern: /\b(self-?host|docker|paas|local-?first)\b/i },
  { tag: "testing", pattern: /\b(test|testing|qa|emulator|automation|playwright)\b/i },
  { tag: "hardware", pattern: /\b(esp32|arduino|gpio|embedded|hardware|iot)\b/i },
  { tag: "career", pattern: /\b(job-?search|resume|cv|career|interview)\b/i },
  { tag: "desktop", pattern: /\b(desktop|file-?manager|explorer|finder|macos|windows)\b/i },
  { tag: "dev-tools", pattern: /\b(cli|terminal|rust|developer|devtools|toolkit|proxy)\b/i },
];

function buildUnifiedTags(repo: StarredRepoPayload["repo"]): string[] {
  const haystack = [
    repo.full_name,
    repo.description ?? "",
    ...(Array.isArray(repo.topics) ? repo.topics : []),
  ].join(" ");

  const matched: string[] = [];
  for (const rule of TAG_RULES) {
    if (rule.pattern.test(haystack)) {
      matched.push(rule.tag);
      if (matched.length >= 3) break;
    }
  }
  return matched.length > 0 ? matched : ["dev-tools"];
}

interface DownloadedImage {
  buf: Buffer;
  ext: string;
}

async function downloadRepoOgImage(repoFullName: string): Promise<DownloadedImage | null> {
  if (!REPO_FULL_NAME_RE.test(repoFullName)) {
    console.warn(`OG image download skipped for invalid repository name "${repoFullName}".`);
    return null;
  }
  const [owner, repo] = repoFullName.split("/");
  const ogUrl = `https://opengraph.githubassets.com/1/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  try {
    const res = await fetch(ogUrl, {
      redirect: "manual",
      headers: { "User-Agent": "IC-Trove-Sync/1.0" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (res.status >= 300 && res.status < 400) {
      console.warn(`OG image download rejected for "${repoFullName}": unexpected redirect (${res.status}).`);
      return null;
    }
    if (!res.ok) {
      console.warn(`OG image download failed for "${repoFullName}": HTTP ${res.status}.`);
      return null;
    }
    const contentLength = Number(res.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_OG_BYTES) {
      console.warn(`OG image download rejected for "${repoFullName}": content-length ${contentLength} exceeds 1 MB.`);
      return null;
    }
    const contentType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const ext = IMAGE_MIME_TO_EXT.get(contentType);
    if (!ext) {
      console.warn(
        `OG image download rejected for "${repoFullName}": unsupported content-type "${contentType || "unknown"}".`,
      );
      return null;
    }
    const buf = await readBodyWithLimit(res, MAX_OG_BYTES);
    if (!buf || buf.length < 4000) {
      console.warn(
        `OG image download rejected for "${repoFullName}": size out of allowed range (4000..${MAX_OG_BYTES}).`,
      );
      return null;
    }
    if (!matchesImageMagicBytes(buf, ext)) {
      console.warn(`OG image download rejected for "${repoFullName}": magic bytes do not match .${ext}.`);
      return null;
    }

    return { buf, ext };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`OG image download error for "${repoFullName}": ${message}`);
    return null;
  }
}

async function main(): Promise<void> {
  console.log(`Syncing GitHub starred repos for "${USERNAME}"...`);
  const existingCards = JSON.parse(fs.readFileSync(OPEN_SOURCE_PATH, "utf8")) as CardItem[];
  const existingBySlug = new Map(existingCards.map((c) => [c.slug, c]));
  const existingByUrl = new Map(existingCards.map((c) => [c.url, c]));
  const writtenImagePaths: string[] = [];

  const starred = await fetchAllStarredRepos();
  console.log(`Fetched ${starred.length} starred repositories from GitHub.`);

  let updatedCount = 0;
  let addedCount = 0;

  for (const entry of starred) {
    const repo = entry.repo;
    const slug = slugify(repo.full_name);
    const starredDate =
      entry.starred_at?.slice(0, 10) ||
      repo.pushed_at?.slice(0, 10) ||
      new Date().toISOString().slice(0, 10);

    const existing = existingBySlug.get(slug) ?? existingByUrl.get(repo.html_url);
    if (existing) {
      const nextFull = updateMetadataBlock(existing.fullDescription, repo, existing.dateAdded);

      const changed =
        nextFull !== existing.fullDescription ||
        repo.html_url !== existing.url;

      if (changed) {
        if (existing.url !== repo.html_url) {
          existingByUrl.delete(existing.url);
          existingByUrl.set(repo.html_url, existing);
        }
        existing.url = repo.html_url;
        existing.fullDescription = nextFull;
        updatedCount += 1;
      }
      continue;
    }

    // Newly starred repo: download GitHub OG preview image and append card
    const imageData = await downloadRepoOgImage(repo.full_name);
    if (!imageData) {
      console.warn(`Skipped adding new repo "${repo.full_name}" — add an image before committing.`);
      continue;
    }

    const description =
      (repo.description ? normalizeSingleLine(repo.description) : "") ||
      `Open source ${repo.language ? `${repo.language} ` : ""}repository.`;

    const fileName = `${slug}-1.${imageData.ext}`;
    const imageSrc = `/images/repos/${fileName}`;
    const imagePath = path.join(IMAGES_DIR, fileName);

    const newCard: CardItem = {
      slug,
      name: repo.full_name,
      url: repo.html_url,
      description,
      fullDescription: updateMetadataBlock(description, repo, starredDate),
      tags: buildUnifiedTags(repo),
      images: [
        {
          src: imageSrc,
          alt: `${repo.full_name} GitHub repository preview`,
        },
      ],
      dateAdded: starredDate,
    };

    fs.mkdirSync(IMAGES_DIR, { recursive: true });
    fs.writeFileSync(imagePath, imageData.buf);
    writtenImagePaths.push(imagePath);

    existingCards.push(newCard);
    existingBySlug.set(slug, newCard);
    existingByUrl.set(newCard.url, newCard);
    addedCount += 1;
  }

  // Keep newest first ordering
  existingCards.sort(
    (a, b) =>
      b.dateAdded.localeCompare(a.dateAdded) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );

  try {
    fs.writeFileSync(OPEN_SOURCE_PATH, JSON.stringify(existingCards, null, 2) + "\n", "utf8");
  } catch (err) {
    for (const filePath of writtenImagePaths) {
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch {
        // Best-effort cleanup of newly written orphan images
      }
    }
    throw err;
  }
  console.log(`Sync complete: ${addedCount} added, ${updatedCount} updated, ${existingCards.length} total.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
