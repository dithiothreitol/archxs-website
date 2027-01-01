import { SITE_CONFIG } from "./constants";
import { routing } from "@/i18n/routing";

export const LOCALES = routing.locales;

/**
 * Mirrors src/i18n/routing.ts + next.config.ts. Every locale is prefixed in
 * every mode; only the trailing slash differs, because the static export sets
 * trailingSlash: true. Deriving the URL shape from the same source as the
 * router keeps canonical/hreflang/sitemap URLs identical to the routes
 * actually served — a canonical pointing at a URL that then redirects is
 * exactly what triggers Search Console's "page with redirect" warning.
 */
const STATIC_EXPORT = process.env.STATIC_EXPORT === "true";

/** Absolute URL for a locale + path, honoring the active localePrefix. */
export function localeUrl(locale: string, path = ""): string {
  const url = `${SITE_CONFIG.url}/${locale}${path}`;
  return STATIC_EXPORT && !url.endsWith("/") ? `${url}/` : url;
}

/**
 * Metadata `alternates`: a self-referencing canonical (each localized page is
 * canonical to itself, NOT to the default locale) plus the full hreflang
 * cluster. x-default points at EN: visitors whose language matches neither
 * locale are better served in English.
 */
export function buildAlternates(locale: string, path = "") {
  const languages: Record<string, string> = {};
  for (const l of LOCALES) languages[l] = localeUrl(l, path);
  languages["x-default"] = localeUrl("en", path);
  return { canonical: localeUrl(locale, path), languages, types: feedType(locale) };
}

/**
 * RSS feed of the essays, one per locale, written by scripts/post-static-build.ts.
 * Next merges `alternates` shallowly, so every page-level alternates object
 * has to carry it, not only the layout.
 */
export function feedUrl(locale: string): string {
  return `${SITE_CONFIG.url}${feedPath(locale)}`;
}

/** Root-relative feed address for visible links. Exists in the export only, not in dev. */
export function feedPath(locale: string): string {
  return `/${locale}/rss.xml`;
}

function feedType(locale: string) {
  return { "application/rss+xml": feedUrl(locale) };
}

/**
 * Meta description from a longer lead: whole sentences up to `max`
 * characters, else whole words with an ellipsis. Never cuts a word in half.
 */
export function snippet(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const sentences = clean.match(/[^.!?]+[.!?]+/g) ?? [];
  let out = "";
  for (const s of sentences) {
    if ((out + s).trim().length > max) break;
    out += s;
  }
  if (out.trim().length >= 80) return out.trim();
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

/**
 * Same as buildAlternates, but limited to the locales in which the item
 * actually exists. Pointing hreflang at a translation that has not been
 * written yet advertises a 404 to every engine that follows it.
 */
export function buildAlternatesFor(
  locale: string,
  path: string,
  availableLocales: readonly string[],
) {
  const languages: Record<string, string> = {};
  for (const l of availableLocales) languages[l] = localeUrl(l, path);
  if (availableLocales.includes("en")) {
    languages["x-default"] = localeUrl("en", path);
  }
  return { canonical: localeUrl(locale, path), languages, types: feedType(locale) };
}

const OG_LOCALE: Record<string, string> = { pl: "pl_PL", en: "en_US" };

/** Shared OpenGraph/Twitter block so every page ships the same social shape. */
export function buildOpenGraph(opts: {
  locale: string;
  path?: string;
  title: string;
  description: string;
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
}) {
  const image = opts.image ?? "/img/og/og-default.png";
  return {
    openGraph: {
      type: opts.type ?? ("website" as const),
      url: localeUrl(opts.locale, opts.path ?? ""),
      siteName: SITE_CONFIG.name,
      title: opts.title,
      description: opts.description,
      locale: OG_LOCALE[opts.locale] ?? "pl_PL",
      alternateLocale: LOCALES.filter((l) => l !== opts.locale).map(
        (l) => OG_LOCALE[l],
      ),
      images: [{ url: image, width: 1200, height: 630, alt: opts.title }],
      ...(opts.publishedTime && { publishedTime: opts.publishedTime }),
      ...(opts.modifiedTime && { modifiedTime: opts.modifiedTime }),
    },
    twitter: {
      card: "summary_large_image" as const,
      title: opts.title,
      description: opts.description,
      images: [image],
    },
  };
}
