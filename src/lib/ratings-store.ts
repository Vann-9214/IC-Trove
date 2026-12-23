import fs from "node:fs";
import path from "node:path";
import { getSiteContent } from "./data";
import {
  GIST_ID_PATTERN,
  parseRatingsStoreJson,
  type RatingsStoreData,
} from "./ratings";

const GIST_FILENAME = "ic-trove-ratings.json";
const GIST_TIMEOUT_MS = 10_000;
const DEV_STORE_PATH = path.join(process.cwd(), ".next", "ic-trove-ratings-dev.json");

export type RatingsStorageMode = "gist" | "dev-local";

export class RatingsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RatingsConfigError";
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

export function enqueueRatingsWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function getGistConfig(): { gistId: string; token: string } {
  const site = getSiteContent();
  const rawGistId = (process.env.RATINGS_GIST_ID || site.ratingsGistId || "").trim();
  const gistId = GIST_ID_PATTERN.test(rawGistId) ? rawGistId : "";
  const token = (process.env.GITHUB_GIST_TOKEN || "").trim();
  return { gistId, token };
}

function buildGithubHeaders(token: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "IC-Trove-Ratings/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchGistStore(gistId: string, token: string): Promise<RatingsStoreData> {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    method: "GET",
    headers: buildGithubHeaders(token),
    cache: "no-store",
    signal: AbortSignal.timeout(GIST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`GitHub Gist read failed with HTTP ${res.status}`);
  }

  const payload = (await res.json()) as {
    files?: Record<string, { content?: string; truncated?: boolean; raw_url?: string }>;
  };
  const file = payload.files?.[GIST_FILENAME];
  if (!file) return {};

  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, {
      cache: "no-store",
      signal: AbortSignal.timeout(GIST_TIMEOUT_MS),
    });
    if (!rawRes.ok) {
      throw new Error(`GitHub Gist raw read failed with HTTP ${rawRes.status}`);
    }
    return parseRatingsStoreJson(await rawRes.text());
  }

  return parseRatingsStoreJson(file.content ?? "{}");
}

function readDevLocalStore(): RatingsStoreData | null {
  if (!fs.existsSync(DEV_STORE_PATH)) return null;
  try {
    return parseRatingsStoreJson(fs.readFileSync(DEV_STORE_PATH, "utf8"));
  } catch {
    return null;
  }
}

function writeDevLocalStore(store: RatingsStoreData): void {
  fs.mkdirSync(path.dirname(DEV_STORE_PATH), { recursive: true });
  fs.writeFileSync(DEV_STORE_PATH, JSON.stringify(store, null, 2) + "\n", "utf8");
}

export async function readRatingsStore(): Promise<{
  store: RatingsStoreData;
  storage: RatingsStorageMode;
}> {
  const { gistId, token } = getGistConfig();

  if (gistId && token) {
    const store = await fetchGistStore(gistId, token);
    return { store, storage: "gist" };
  }

  if (process.env.NODE_ENV === "development") {
    const local = readDevLocalStore();
    if (local !== null) {
      return { store: local, storage: "dev-local" };
    }
    if (gistId) {
      try {
        const store = await fetchGistStore(gistId, "");
        return { store, storage: "dev-local" };
      } catch {
        return { store: {}, storage: "dev-local" };
      }
    }
    return { store: {}, storage: "dev-local" };
  }

  if (gistId) {
    const store = await fetchGistStore(gistId, "");
    return { store, storage: "gist" };
  }

  return { store: {}, storage: "gist" };
}

export async function writeRatingsStore(
  store: RatingsStoreData,
): Promise<{ storage: RatingsStorageMode }> {
  const { gistId, token } = getGistConfig();

  if (gistId && token) {
    const res = await fetch(`https://api.github.com/gists/${gistId}`, {
      method: "PATCH",
      headers: {
        ...buildGithubHeaders(token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(store, null, 2) + "\n",
          },
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(GIST_TIMEOUT_MS),
    });

    if (!res.ok) {
      throw new Error(`GitHub Gist write failed with HTTP ${res.status}`);
    }

    return { storage: "gist" };
  }

  if (process.env.NODE_ENV === "development") {
    writeDevLocalStore(store);
    return { storage: "dev-local" };
  }

  throw new RatingsConfigError(
    "Public ratings are read-only until GITHUB_GIST_TOKEN is configured in Vercel environment variables.",
  );
}
