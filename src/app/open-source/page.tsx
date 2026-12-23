import type { Metadata } from "next";
import { CollectionView } from "@/components/CollectionView";
import { getOpenSourceCards, getSiteContent } from "@/lib/data";

export const metadata: Metadata = {
  title: "Open Source",
  description: "Curated open source projects and GitHub repositories from IC Trove.",
};

export default function OpenSourcePage() {
  const cards = getOpenSourceCards();
  const site = getSiteContent();

  return (
    <CollectionView
      title="Open Source"
      subtitle="Curated repositories starred on GitHub — tools, libraries, agent skills, and frameworks worth keeping."
      tabLabel="Open Source"
      emptyMessage="Open source projects added to data/open-source.json will appear here."
      cards={cards}
      giscus={site.giscus}
    />
  );
}
