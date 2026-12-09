import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { getInsights, getWork, lastModified } from "@/lib/content";
import { REVISION } from "@/lib/constants";
import { STATIC_ROUTES } from "@/lib/routes";
import { localeUrl } from "@/lib/seo";

export const dynamic = "force-static";

/**
 * Every URL carries its own hreflang cluster, and content URLs are emitted per
 * locale from the files that actually exist — the sitemap never advertises a
 * translation that has not been written.
 *
 * lastModified comes from the content itself (frontmatter `updated` or
 * `date`), never from the build time: a lastmod that changes on every deploy
 * teaches search engines to ignore it.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  const newest = (dates: string[]) =>
    dates.reduce((a, b) => (a > b ? a : b), REVISION.updated);

  for (const route of STATIC_ROUTES) {
    for (const locale of routing.locales) {
      // Hubs change when an item in them changes.
      const hubDate =
        route.path === "/insights" || route.path === ""
          ? newest(getInsights(locale).map((i) => lastModified(i.frontmatter)))
          : route.path === "/work"
            ? newest(getWork(locale).map((w) => lastModified(w.frontmatter)))
            : REVISION.updated;
      entries.push({
        url: localeUrl(locale, route.path),
        lastModified: hubDate,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
        alternates: {
          languages: Object.fromEntries(
            routing.locales.map((l) => [l, localeUrl(l, route.path)]),
          ),
        },
      });
    }
  }

  const collections = {
    work: (l: string) => getWork(l),
    insights: (l: string) => getInsights(l),
  } as const;

  for (const collection of ["work", "insights"] as const) {
    for (const locale of routing.locales) {
      for (const item of collections[collection](locale)) {
        const path = `/${collection}/${item.slug}`;
        const availableLocales = routing.locales.filter((l) =>
          collections[collection](l).some((i) => i.slug === item.slug),
        );
        entries.push({
          url: localeUrl(locale, path),
          lastModified: lastModified(item.frontmatter),
          changeFrequency: "yearly",
          priority: collection === "insights" ? 0.7 : 0.75,
          alternates: {
            languages: Object.fromEntries(
              availableLocales.map((l) => [l, localeUrl(l, path)]),
            ),
          },
        });
      }
    }
  }

  return entries;
}
