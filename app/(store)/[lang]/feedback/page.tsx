import type { Metadata } from "next";

import { FeedbackForm } from "@/components/feedback-form";
import { QuoteIcon } from "@/components/icons";
import { t } from "@/lib/i18n";
import { langOf } from "@/lib/lang";

export async function generateMetadata({ params }: PageProps<"/[lang]/feedback">): Promise<Metadata> {
  return { title: t(langOf((await params).lang)).shareFeedback, robots: { index: false } };
}

/**
 * Feedback from anyone the store sends the link to (Admin › Feedback has it to copy), and the footer: written or a
 * short video. It reaches the home page's carousel only once the admin approves it.
 */
export default async function FeedbackPage({ params }: PageProps<"/[lang]/feedback">) {
  const lang = langOf((await params).lang);
  const d = t(lang);
  return (
    <div className="container-page pt-8 sm:pt-12">
      <div className="mx-auto max-w-xl">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-sage-soft text-fg-sage">
            <QuoteIcon className="size-7" />
          </span>
          <h1 className="text-h2 text-balance sm:text-h1">{d.fbTitle}</h1>
          <p className="max-w-md text-body-md text-pretty text-fg-secondary">{d.fbLead}</p>
        </div>
        <section className="card p-6 sm:p-8">
          <FeedbackForm lang={lang} />
        </section>
      </div>
    </div>
  );
}
