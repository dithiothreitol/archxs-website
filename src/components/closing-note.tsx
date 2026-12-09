import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { SITE_CONFIG } from "@/lib/constants";

/**
 * One calm paragraph at the end of an essay, a case study or a practice page:
 * what to write about and when a reply comes. Deliberately not a button, not
 * a form and not repeated anywhere else on the page (README: the site does
 * not sell).
 */
export async function ClosingNote() {
  const t = await getTranslations("common");
  return (
    <section className="mt-16 border-t border-border pt-8">
      <p className="sheet-label">{t("contactLabel")}</p>
      <p className="measure mt-4 text-[1.0625rem] leading-[1.75] text-foreground/90">
        {t.rich("closingBody", {
          email: (chunks) => (
            <a
              href={`mailto:${SITE_CONFIG.email}`}
              className="underline decoration-redline/50 decoration-1 underline-offset-4 hover:decoration-redline"
            >
              {chunks}
            </a>
          ),
        })}
      </p>
    </section>
  );
}

/** A short list of related essays or case studies, linked by title. */
export function RelatedLinks({
  label,
  items,
}: {
  label: string;
  items: { href: string; title: string; kicker?: string }[];
}) {
  if (items.length === 0) return null;
  return (
    <nav className="mt-16 border-t border-border pt-8">
      <p className="sheet-label">{label}</p>
      <ul className="mt-5 grid gap-6 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="group block">
              {item.kicker && <p className="sheet-label">{item.kicker}</p>}
              <p className="mt-1.5 leading-snug">
                <span className="redline-mark">{item.title}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Visible dates, and authorship where the README allows the founder's name
 * (article authorship on essays). Case studies show dates only; their author
 * stays in the structured data.
 */
export async function Byline({
  date,
  updated,
  showAuthor = false,
}: {
  date: string;
  updated?: string;
  showAuthor?: boolean;
}) {
  const t = await getTranslations("common");
  return (
    <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
      {showAuthor && (
        <>
          {t("author")}:{" "}
          <Link href="/about" className="redline-mark" rel="author">
            {SITE_CONFIG.founder}
          </Link>
          {" · "}
        </>
      )}
      {t("published")} <time dateTime={date}>{date}</time>
      {updated && updated !== date && (
        <>
          {" · "}
          {t("updated")} <time dateTime={updated}>{updated}</time>
        </>
      )}
    </p>
  );
}
