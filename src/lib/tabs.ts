import type { CollectionTabId, TabConfig } from "./types";

export const TABS: TabConfig[] = [
  {
    id: "home",
    label: "Home",
    href: "/",
  },
  {
    id: "open-source",
    label: "Open Source",
    href: "/open-source",
    dataFile: "data/open-source.json",
    singularLabel: "open source project",
    pluralLabel: "open source projects",
  },
  {
    id: "websites",
    label: "Websites",
    href: "/websites",
    dataFile: "data/websites.json",
    singularLabel: "website",
    pluralLabel: "websites",
  },
];

export const COLLECTION_TABS: (TabConfig & { id: CollectionTabId; dataFile: string })[] =
  TABS.filter(
    (tab): tab is TabConfig & { id: CollectionTabId; dataFile: string } =>
      tab.id !== "home" && typeof tab.dataFile === "string",
  );
