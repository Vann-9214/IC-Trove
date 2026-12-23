import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomeOverview } from "@/components/HomeOverview";
import { SuggestForm } from "@/components/SuggestForm";
import { getOpenSourceCards, getSiteContent, getWebsiteCards } from "@/lib/data";

export default function HomePage() {
  const site = getSiteContent();
  const openSource = getOpenSourceCards();
  const websites = getWebsiteCards();

  return (
    <main className="space-y-24 sm:space-y-28 pb-12">
      {/* Mini-feature 1: Hero */}
      <section className="mx-auto max-w-3xl px-4 sm:px-6 pt-20 sm:pt-28 text-center">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-[var(--ink)] break-words">
          {site.heroHeadline}
        </h1>
        <p className="mt-5 text-base sm:text-lg leading-relaxed text-[var(--ink-body)] max-w-2xl mx-auto">
          {site.heroTagline}
        </p>

        <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <Link
            href="/open-source"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--ink)] px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
          >
            <span>Browse Open Source</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/websites"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--border-hover)] transition-colors"
          >
            <span>Browse Websites</span>
            <ArrowRight className="h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Mini-feature 2: About This Site */}
      <section
        aria-labelledby="about-heading"
        className="mx-auto max-w-2xl px-4 sm:px-6 border-t border-[var(--border)] pt-16 sm:pt-20"
      >
        <h2
          id="about-heading"
          className="font-mono text-xs uppercase tracking-widest text-[var(--ink-muted)]"
        >
          About This Site
        </h2>
        <div className="mt-5 space-y-4 text-base leading-relaxed text-[var(--ink-body)]">
          {site.aboutParagraphs.map((paragraph, idx) => (
            <p key={idx}>{paragraph}</p>
          ))}
        </div>
      </section>

      {/* Mini-feature 3: Collection Overview */}
      <HomeOverview openSource={openSource} websites={websites} giscus={site.giscus} />

      {/* Mini-feature 4: Suggest a Find */}
      <SuggestForm site={site} />
    </main>
  );
}
