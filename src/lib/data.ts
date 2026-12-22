import fs from "node:fs";
import path from "node:path";
import type { CardItem, CardWithSource, SiteContent } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");

function readJson<T>(fileName: string): T {
  const filePath = path.join(DATA_DIR, fileName);
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export function getSiteContent(): SiteContent {
  return readJson<SiteContent>("site.json");
}

export function getOpenSourceCards(): CardItem[] {
  return readJson<CardItem[]>("open-source.json");
}

export function getWebsiteCards(): CardItem[] {
  return readJson<CardItem[]>("websites.json");
}

export function getAllCardsWithSource(): CardWithSource[] {
  const openSource = getOpenSourceCards().map((card) => ({
    ...card,
    tabId: "open-source" as const,
    tabLabel: "Open Source",
  }));
  const websites = getWebsiteCards().map((card) => ({
    ...card,
    tabId: "websites" as const,
    tabLabel: "Websites",
  }));
  return [...openSource, ...websites];
}
