export interface CardImage {
  src: string;
  alt: string;
}

export interface CardItem {
  slug: string;
  name: string;
  url: string;
  description: string;
  fullDescription: string;
  tags: string[];
  images: CardImage[];
  dateAdded: string;
  psDescription?: string;
}

export interface GiscusConfig {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  reactionsEnabled?: boolean;
  inputPosition?: "top" | "bottom";
  lang?: string;
}

export interface ContactLink {
  label: string;
  url: string;
  icon?: "mail" | "github" | "linkedin" | "globe" | "link";
}

export interface SiteContent {
  heroHeadline: string;
  heroTagline: string;
  aboutParagraphs: string[];
  avatar: string;
  suggestNote: string;
  contactLinks: ContactLink[];
  web3formsAccessKey: string;
  ratingsGistId?: string;
  giscus?: GiscusConfig;
}

export interface PublicRatingSummary {
  average: number;
  count: number;
}

export type PublicRatingsMap = Record<string, PublicRatingSummary>;

export type CollectionTabId = "open-source" | "websites";

export interface TabConfig {
  id: "home" | CollectionTabId;
  label: string;
  href: string;
  dataFile?: string;
  singularLabel?: string;
  pluralLabel?: string;
}

export interface CardWithSource extends CardItem {
  tabId: CollectionTabId;
  tabLabel: string;
}
