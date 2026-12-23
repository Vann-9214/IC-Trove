import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getOpenSourceCards, getWebsiteCards } from "@/lib/data";
import {
  applyVote,
  extractUserRatings,
  isValidStarRating,
  removeVote,
  summarizeAllRatings,
} from "@/lib/ratings";
import {
  enqueueRatingsWrite,
  RatingsConfigError,
  readRatingsStore,
  writeRatingsStore,
} from "@/lib/ratings-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const VOTER_COOKIE = "ic_trove_vid";
const VOTER_ID_RE = /^[a-f0-9]{32}$/;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 25;

const ipBuckets = new Map<string, { count: number; resetAt: number }>();

let cachedValidSlugs: Set<string> | null = null;

function getValidCardSlugs(): Set<string> {
  if (!cachedValidSlugs) {
    const all = [...getOpenSourceCards(), ...getWebsiteCards()];
    cachedValidSlugs = new Set(all.map((card) => card.slug));
  }
  return cachedValidSlugs;
}

function hashVoterId(voterId: string): string {
  const salt = process.env.RATINGS_HASH_SALT || "ic-trove-ratings-v1";
  return crypto
    .createHash("sha256")
    .update(`${salt}:${voterId}`)
    .digest("hex")
    .slice(0, 16);
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipBuckets.size > 500) {
    for (const [key, bucket] of ipBuckets.entries()) {
      if (bucket.resetAt <= now) ipBuckets.delete(key);
    }
  }

  const current = ipBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  current.count += 1;
  return current.count > RATE_LIMIT_MAX_REQUESTS;
}

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const reqHost = req.headers.get("host");
    return Boolean(reqHost && originHost === reqHost);
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest) {
  try {
    const rawCookie = req.cookies.get(VOTER_COOKIE)?.value ?? "";
    const voterHash = VOTER_ID_RE.test(rawCookie) ? hashVoterId(rawCookie) : "";
    const { store, storage } = await readRatingsStore();

    return NextResponse.json(
      {
        ratings: summarizeAllRatings(store),
        userRatings: extractUserRatings(store, voterHash),
        storage,
      },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (err) {
    console.error("GET /api/ratings failed:", err);
    return NextResponse.json(
      { error: "Unable to load ratings right now." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin rating request rejected." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many rating requests. Please wait a moment and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const { slug, rating } = body as Record<string, unknown>;
  if (typeof slug !== "string" || !getValidCardSlugs().has(slug)) {
    return NextResponse.json({ error: "Unknown card slug." }, { status: 400 });
  }

  if (!isValidStarRating(rating)) {
    return NextResponse.json(
      { error: "Rating must be an integer from 1 to 5." },
      { status: 400 },
    );
  }

  const existingCookie = req.cookies.get(VOTER_COOKIE)?.value ?? "";
  const isNewCookie = !VOTER_ID_RE.test(existingCookie);
  const voterId = isNewCookie ? crypto.randomBytes(16).toString("hex") : existingCookie;
  const voterHash = hashVoterId(voterId);

  try {
    const result = await enqueueRatingsWrite(async () => {
      const { store } = await readRatingsStore();
      const { nextStore, summary } = applyVote(store, slug, voterHash, rating);
      const { storage } = await writeRatingsStore(nextStore);
      return { summary, storage };
    });

    const response = NextResponse.json(
      {
        slug,
        summary: result.summary,
        userRating: rating,
        storage: result.storage,
      },
      { headers: { "Cache-Control": "no-store" } },
    );

    if (isNewCookie) {
      response.cookies.set(VOTER_COOKIE, voterId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }

    return response;
  } catch (err) {
    if (err instanceof RatingsConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("POST /api/ratings failed:", err);
    return NextResponse.json(
      { error: "Could not save rating right now. Please try again." },
      { status: 502 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin rating request rejected." }, { status: 403 });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many rating requests. Please wait a moment and try again." },
      { status: 429 },
    );
  }

  let slug: unknown = req.nextUrl.searchParams.get("slug");
  if (!slug) {
    try {
      const body = (await req.json()) as Record<string, unknown>;
      slug = body?.slug;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
  }

  if (typeof slug !== "string" || !getValidCardSlugs().has(slug)) {
    return NextResponse.json({ error: "Unknown card slug." }, { status: 400 });
  }

  const existingCookie = req.cookies.get(VOTER_COOKIE)?.value ?? "";
  const voterHash = VOTER_ID_RE.test(existingCookie) ? hashVoterId(existingCookie) : "";

  try {
    const result = await enqueueRatingsWrite(async () => {
      const { store, storage } = await readRatingsStore();
      if (!voterHash) {
        return {
          summary: summarizeAllRatings(store)[slug] ?? { average: 0, count: 0 },
          storage,
        };
      }
      const { nextStore, summary } = removeVote(store, slug, voterHash);
      if (nextStore === store) {
        return { summary, storage };
      }
      const written = await writeRatingsStore(nextStore);
      return { summary, storage: written.storage };
    });

    return NextResponse.json(
      {
        slug,
        summary: result.summary,
        userRating: null,
        storage: result.storage,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof RatingsConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    console.error("DELETE /api/ratings failed:", err);
    return NextResponse.json(
      { error: "Could not remove rating right now. Please try again." },
      { status: 502 },
    );
  }
}
