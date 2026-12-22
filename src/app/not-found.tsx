import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-[var(--ink-muted)]">404</p>
      <h1 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
        Page not found
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-body)]">
        The page you are looking for does not exist or may have moved.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Home</span>
      </Link>
    </main>
  );
}
