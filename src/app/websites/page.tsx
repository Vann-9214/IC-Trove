import type { Metadata } from "next";
import { CollectionView } from "@/components/CollectionView";
import { getSiteContent, getWebsiteCards } from "@/lib/data";

export const metadata: Metadata = {
  title: "Websites",
  description: "Curated websites and web tools from IC Trove.",
};

export default function WebsitesPage() {
  const cards = getWebsiteCards();
  const site = getSiteContent();

  return (
    <CollectionView
      title="Websites"
      subtitle="Hand-picked websites, references, and web utilities worth revisiting."
      tabLabel="Websites"
      emptyMessage="Websites added to data/websites.json will appear here once you add them."
      cards={cards}
      giscus={site.giscus}
    />
  );
}
