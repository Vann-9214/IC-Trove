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

function buildTags(repo: StarredRepoPayload["repo"]): string[] {
  const tags: string[] = [];
  if (repo.language) tags.push(repo.language.toLowerCase());
  if (Array.isArray(repo.topics)) {
    for (const topic of repo.topics) {
      const normalized = topic.toLowerCase().trim();
      if (normalized && !tags.includes(normalized)) tags.push(normalized);
      if (tags.length >= 6) break;
    }
  }
  if (tags.length === 0) tags.push("open-source");
  return tags;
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
      const nextDesc = repo.description?.trim() || existing.description;
      const nextFull = updateMetadataBlock(existing.fullDescription, repo, existing.dateAdded);
      const nextTags = buildTags(repo);

      const changed =
        nextDesc !== existing.description ||
        nextFull !== existing.fullDescription ||
        JSON.stringify(nextTags) !== JSON.stringify(existing.tags) ||
        repo.html_url !== existing.url;

      if (changed) {
        existing.url = repo.html_url;
        existing.description = nextDesc;
        existing.fullDescription = nextFull;
        existing.tags = nextTags;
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
      tags: buildTags(repo),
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
