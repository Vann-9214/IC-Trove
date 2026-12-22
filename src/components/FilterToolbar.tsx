"use client";

import { useState } from "react";
import { ArrowUpDown, Search, X } from "lucide-react";
import type { SortOption, TagCount } from "@/lib/filters";

interface FilterToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  tags: TagCount[];
  totalCount: number;
  filteredCount: number;
}

const DEFAULT_VISIBLE_TAGS = 20;

export function FilterToolbar({
  query,
  onQueryChange,
  selectedTag,
  onSelectTag,
  sort,
  onSortChange,
  tags,
  totalCount,
  filteredCount,
}: FilterToolbarProps) {
  const [showAllTags, setShowAllTags] = useState(false);

  const visibleTags = showAllTags ? tags : tags.slice(0, DEFAULT_VISIBLE_TAGS);
  const selectedOutsideVisible =
    selectedTag && !visibleTags.some((t) => t.tag.toLowerCase() === selectedTag.toLowerCase())
      ? tags.find((t) => t.tag.toLowerCase() === selectedTag.toLowerCase())
      : null;

  const displayTags = selectedOutsideVisible ? [selectedOutsideVisible, ...visibleTags] : visibleTags;
  const hiddenCount = Math.max(0, tags.length - DEFAULT_VISIBLE_TAGS);

  return (
    <section aria-label="Filter and sort collection" className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Search box */}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by name, description, or tag..."
            aria-label="Search collection"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-10 pr-9 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] transition-colors"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Sort dropdown */}
        <div className="relative shrink-0">
          <ArrowUpDown
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]"
            aria-hidden="true"
          />
          <select
            aria-label="Sort collection"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            className="w-full sm:w-auto appearance-none rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-8 pr-8 py-2.5 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] transition-colors cursor-pointer"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="az">A to Z</option>
          </select>
        </div>
      </div>

      {/* Tag chips + result count */}
      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {displayTags.map(({ tag }) => {
            const isSelected = selectedTag?.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectTag(isSelected ? null : tag)}
                className={`rounded-full border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-body)] hover:border-[var(--border-hover)] hover:text-[var(--ink)]"
                }`}
              >
                {tag}
              </button>
            );
          })}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAllTags((v) => !v)}
              className="rounded-full border border-dashed border-[var(--border)] px-2.5 py-1 font-mono text-xs text-[var(--ink-muted)] hover:border-[var(--border-hover)] hover:text-[var(--ink)] transition-colors cursor-pointer"
            >
              {showAllTags ? "Show fewer" : `+${hiddenCount} more`}
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-xs font-mono text-[var(--ink-muted)]">
        <span>
          {filteredCount === totalCount
            ? `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`
            : `Showing ${filteredCount} of ${totalCount}`}
        </span>
        {(query.trim().length > 0 || selectedTag) && (
          <button
            type="button"
            onClick={() => {
              onQueryChange("");
              onSelectTag(null);
            }}
            className="text-[var(--ink-body)] underline underline-offset-4 hover:text-[var(--ink)] cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
