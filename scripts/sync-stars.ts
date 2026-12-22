import fs from "node:fs";
import path from "node:path";
import type { CardItem } from "../src/lib/types";

const DEFAULT_USERNAME = "Vann-9214";
const USERNAME = process.env.GITHUB_STARS_USER || DEFAULT_USERNAME;
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";

const ROOT_DIR = process.cwd();
const OPEN_SOURCE_PATH = path.join(ROOT_DIR, "data", "open-source.json");
const IMAGES_DIR = path.join(ROOT_DIR, "public", "images", "repos");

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

  while (true) {
    const endpoint =
      process.env.USE_AUTH_STARRED === "true" && TOKEN
        ? `https://api.github.com/user/starred?per_page=${perPage}&page=${page}`
        : `https://api.github.com/users/${encodeURIComponent(USERNAME)}/starred?per_page=${perPage}&page=${page}`;

    const res = await fetch(endpoint, { headers: buildHeaders() });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`GitHub API ${res.status} on page ${page}: ${body.slice(0, 200)}`);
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
  if (repo.forks_count) {
    metaLines.push(`Forks: ${Number(repo.forks_count).toLocaleString("en-US")}`);
  }
  if (repo.homepage && repo.homepage.trim()) {
    metaLines.push(`Homepage: ${repo.homepage.trim()}`);
  }
  metaLines.push(`Starred on: ${dateAdded}`);
  const metaBlock = metaLines.join("\n");

  const parts = fullDescription.split(/\n\n+/);
  const existingMetaIdx = parts.findIndex((p) => p.trim().startsWith("Repository: "));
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
  { tag: "testing", pattern: /\b(test|testing|qa|emulator|automation|playwright|devtools)\b/i },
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

async function downloadRepoOgImage(repoFullName: string, slug: string): Promise<string | null> {
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  const ogUrl = `https://opengraph.githubassets.com/1/${repoFullName}`;
  try {
    const res = await fetch(ogUrl, {
      redirect: "follow",
      headers: { "User-Agent": "IC-Trove-Sync/1.0" },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 4000 || buf.length > 1024 * 1024) return null;

    const ext = contentType.includes("jpeg") ? "jpg" : contentType.includes("webp") ? "webp" : "png";
    const fileName = `${slug}-1.${ext}`;
    fs.writeFileSync(path.join(IMAGES_DIR, fileName), buf);
    return `/images/repos/${fileName}`;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  console.log(`Syncing GitHub starred repos for "${USERNAME}"...`);
  const existingCards = JSON.parse(fs.readFileSync(OPEN_SOURCE_PATH, "utf8")) as CardItem[];
  const existingBySlug = new Map(existingCards.map((c) => [c.slug, c]));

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

    const existing = existingBySlug.get(slug);
    if (existing) {
      const nextFull = updateMetadataBlock(existing.fullDescription, repo, existing.dateAdded);

      const changed =
        nextFull !== existing.fullDescription ||
        repo.html_url !== existing.url;

      if (changed) {
        existing.url = repo.html_url;
        existing.fullDescription = nextFull;
        updatedCount += 1;
      }
      continue;
    }

    // Newly starred repo: download GitHub OG preview PNG and append card
    const imageSrc = await downloadRepoOgImage(repo.full_name, slug);
    if (!imageSrc) {
      console.warn(`Skipped image download for new repo "${repo.full_name}" — add an image before committing.`);
      continue;
    }

    const description =
      repo.description?.trim() ||
      `Open source ${repo.language ? `${repo.language} ` : ""}repository.`;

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

    existingCards.push(newCard);
    existingBySlug.set(slug, newCard);
    addedCount += 1;
  }

  // Keep newest first ordering
  existingCards.sort(
    (a, b) =>
      b.dateAdded.localeCompare(a.dateAdded) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );

  fs.writeFileSync(OPEN_SOURCE_PATH, JSON.stringify(existingCards, null, 2) + "\n", "utf8");
  console.log(`Sync complete: ${addedCount} added, ${updatedCount} updated, ${existingCards.length} total.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
