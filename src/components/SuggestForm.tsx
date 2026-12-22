"use client";

import { useState } from "react";
import { CheckCircle2, Github, Globe, Link2, Linkedin, Mail, Send } from "lucide-react";
import type { ContactLink, SiteContent } from "@/lib/types";

interface SuggestFormProps {
  site: SiteContent;
}

interface FormErrors {
  projectName?: string;
  link?: string;
  listType?: string;
}

function ContactIcon({ icon }: { icon?: ContactLink["icon"] }) {
  switch (icon) {
    case "mail":
      return <Mail className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />;
    case "github":
      return <Github className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />;
    case "linkedin":
      return <Linkedin className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />;
    case "globe":
      return <Globe className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />;
    default:
      return <Link2 className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />;
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function SuggestForm({ site }: SuggestFormProps) {
  const [sender, setSender] = useState("");
  const [projectName, setProjectName] = useState("");
  const [link, setLink] = useState("");
  const [listType, setListType] = useState<"Open Source" | "Websites" | "">("Open Source");
  const [reason, setReason] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitFailed, setSubmitFailed] = useState(false);

  const mailtoLink = site.contactLinks.find((c) => c.url.toLowerCase().startsWith("mailto:"));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    // Bot honeypot: silently show success without sending anything
    if (honeypot.trim().length > 0) {
      setSubmitted(true);
      setSubmitFailed(false);
      return;
    }

    const nextErrors: FormErrors = {};
    if (projectName.trim().length === 0) {
      nextErrors.projectName = "Please enter the project or website name.";
    } else if (projectName.trim().length > 120) {
      nextErrors.projectName = "Project or website name must be 120 characters or fewer.";
    }
    if (link.trim().length === 0) {
      nextErrors.link = "Please enter a link.";
    } else if (link.trim().length > 500 || !isValidHttpUrl(link)) {
      nextErrors.link = "Please enter a valid link starting with https:// or http://.";
    }
    if (!listType) {
      nextErrors.listType = "Please choose Open Source or Websites.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitFailed(false);
    setSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: site.web3formsAccessKey,
          botcheck: "",
          subject: `[IC Trove Suggestion] ${projectName.trim().slice(0, 120)} (${listType})`,
          from_name: sender.trim().slice(0, 120) || "IC Trove Visitor",
          sender: sender.trim().slice(0, 120) || "(not provided)",
          project_name: projectName.trim().slice(0, 120),
          link: link.trim().slice(0, 500),
          list: listType,
          reason: reason.trim().slice(0, 2000) || "(none)",
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as { success?: boolean } | null;
      if (!response.ok || !payload?.success) {
        setSubmitFailed(true);
      } else {
        setSubmitted(true);
      }
    } catch {
      setSubmitFailed(true);
    } finally {
      window.clearTimeout(timeoutId);
      setSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="suggest-heading" className="mx-auto max-w-4xl px-4 sm:px-6">
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] grid grid-cols-1 md:grid-cols-12">
        {/* Left panel: owner info */}
        <div className="md:col-span-5 bg-[var(--surface-muted)] p-6 sm:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[var(--border)]">
          <div>
            <img
              src={site.avatar}
              alt="Site owner avatar"
              className="h-16 w-16 rounded-full border border-[var(--border)] object-cover bg-[var(--surface)]"
            />
            <p className="mt-5 text-sm leading-relaxed text-[var(--ink-body)]">
              {site.suggestNote}
            </p>
          </div>

          <ul className="mt-8 space-y-2.5">
            {site.contactLinks.map((contact) => {
              const isExternal = !contact.url.toLowerCase().startsWith("mailto:");
              return (
                <li key={`${contact.label}-${contact.url}`}>
                  <a
                    href={contact.url}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noopener noreferrer" : undefined}
                    className="inline-flex items-center gap-2.5 text-sm text-[var(--ink-body)] hover:text-[var(--ink)] transition-colors"
                  >
                    <ContactIcon icon={contact.icon} />
                    <span>{contact.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right panel: suggestion form */}
        <div className="md:col-span-7 p-6 sm:p-8 bg-[var(--surface)]">
          <h2
            id="suggest-heading"
            className="text-lg sm:text-xl font-semibold tracking-tight text-[var(--ink)]"
          >
            Suggest a Find
          </h2>

          {submitted ? (
            <div className="mt-8 flex flex-col items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
              <p className="text-base font-medium text-[var(--ink)]">Thanks, got it!</p>
              <p className="text-sm text-[var(--ink-body)]">
                Your suggestion has been sent for review.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setSender("");
                  setProjectName("");
                  setLink("");
                  setReason("");
                  setListType("Open Source");
                }}
                className="mt-2 text-xs font-mono text-[var(--ink-body)] underline underline-offset-4 hover:text-[var(--ink)] cursor-pointer"
              >
                Send another suggestion
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Hidden honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="botcheck">Leave this empty</label>
                <input
                  id="botcheck"
                  name="botcheck"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="suggest-sender" className="block text-xs font-medium text-[var(--ink-body)]">
                  Your name or email <span className="text-[var(--ink-muted)] font-normal">(optional)</span>
                </label>
                <input
                  id="suggest-sender"
                  type="text"
                  maxLength={120}
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  placeholder="So I can reply or credit you"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] transition-colors"
                />
              </div>

              <div>
                <label htmlFor="suggest-name" className="block text-xs font-medium text-[var(--ink-body)]">
                  Project or website name <span className="text-red-600">*</span>
                </label>
                <input
                  id="suggest-name"
                  type="text"
                  required
                  maxLength={120}
                  aria-invalid={Boolean(errors.projectName)}
                  aria-describedby={errors.projectName ? "suggest-name-error" : undefined}
                  value={projectName}
                  onChange={(e) => {
                    setProjectName(e.target.value);
                    if (errors.projectName) setErrors((prev) => ({ ...prev, projectName: undefined }));
                  }}
                  placeholder="e.g. Penpot"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] transition-colors"
                />
                {errors.projectName && (
                  <p id="suggest-name-error" role="alert" className="mt-1 text-xs text-red-600">
                    {errors.projectName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="suggest-link" className="block text-xs font-medium text-[var(--ink-body)]">
                  Link <span className="text-red-600">*</span>
                </label>
                <input
                  id="suggest-link"
                  type="url"
                  required
                  maxLength={500}
                  aria-invalid={Boolean(errors.link)}
                  aria-describedby={errors.link ? "suggest-link-error" : undefined}
                  value={link}
                  onChange={(e) => {
                    setLink(e.target.value);
                    if (errors.link) setErrors((prev) => ({ ...prev, link: undefined }));
                  }}
                  placeholder="https://..."
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] transition-colors"
                />
                {errors.link && (
                  <p id="suggest-link-error" role="alert" className="mt-1 text-xs text-red-600">
                    {errors.link}
                  </p>
                )}
              </div>

              <fieldset
                aria-invalid={Boolean(errors.listType)}
                aria-describedby={errors.listType ? "suggest-list-type-error" : undefined}
              >
                <legend className="block text-xs font-medium text-[var(--ink-body)]">
                  Which list? <span className="text-red-600">*</span>
                </legend>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(["Open Source", "Websites"] as const).map((option) => {
                    const checked = listType === option;
                    return (
                      <label
                        key={option}
                        className={`flex items-center justify-center rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ink)] ${
                          checked
                            ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--ink-body)] hover:border-[var(--border-hover)]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="listType"
                          value={option}
                          checked={checked}
                          onChange={() => {
                            setListType(option);
                            if (errors.listType) setErrors((prev) => ({ ...prev, listType: undefined }));
                          }}
                          className="sr-only"
                        />
                        {option}
                      </label>
                    );
                  })}
                </div>
                {errors.listType && (
                  <p id="suggest-list-type-error" role="alert" className="mt-1 text-xs text-red-600">
                    {errors.listType}
                  </p>
                )}
              </fieldset>

              <div>
                <label htmlFor="suggest-reason" className="block text-xs font-medium text-[var(--ink-body)]">
                  Why it&apos;s worth adding <span className="text-[var(--ink-muted)] font-normal">(optional)</span>
                </label>
                <textarea
                  id="suggest-reason"
                  rows={3}
                  maxLength={2000}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="A quick note on what makes it useful..."
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:bg-[var(--surface)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)] transition-colors resize-y"
                />
              </div>

              {submitFailed && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  Couldn&apos;t send, please try again, or{" "}
                  {mailtoLink ? (
                    <a href={mailtoLink.url} className="underline font-medium">
                      email me directly
                    </a>
                  ) : (
                    "email me directly"
                  )}
                  .
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{submitting ? "Sending..." : "Send"}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
