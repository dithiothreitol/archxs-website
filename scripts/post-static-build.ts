/**
 * Post-processing for the static export.
 *
 * Next emits /pl/ and /en/ but nothing at the root, and GitHub Pages needs a
 * few extra files. This script writes:
 *   out/index.html        — the Polish home page as static HTML (no React), so
 *                           crawlers that do not run JavaScript, which includes
 *                           most AI crawlers, read the real content at the root.
 *                           Browsers are sent to /pl/ or /en/ by language. The
 *                           canonical stays on /pl/.
 *   out/{pl,en}/work/<old>/index.html
 *                         — redirect stubs for renamed case studies
 *   out/llms.txt          — generated from the content, so it cannot drift
 *   out/{pl,en}/rss.xml   — RSS feed of the essays
 *   out/.nojekyll         — stops Pages from dropping files that start with "_"
 *   out/CNAME             — keeps the custom domain bound to the deployment
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const OUT = path.join(process.cwd(), "out");
const CONTENT = path.join(process.cwd(), "src", "content");
const MESSAGES = path.join(process.cwd(), "messages");
const SITE = "https://archxs.com";
const DEFAULT_LOCALE = "pl";
const LOCALES = ["pl", "en"] as const;
type Locale = (typeof LOCALES)[number];

/**
 * Old slug → new slug. The two entries below were added on 2026-12-09 and are due
 * for removal after 2027-03-09, once search engines have indexed the new addresses.
 */
const WORK_REDIRECTS: Record<string, string> = {
  "feed-compliance-deterministic-core": "formulation-compliance-deterministic-core",
  "pet-marketplace-between-purchases": "marketplace-between-purchases",
};

const PRACTICE_SLUGS = [
  "enterprise-architecture",
  "business-process-automation",
  "cybersecurity-identity",
  "applied-ai",
  "physical-ai",
  "blockchain-web3",
  "software-delivery",
] as const;

function fail(message: string): never {
  console.error(`post-static-build: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(OUT)) fail("out/ not found — run the export build first");

const escapeXml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

type Item = {
  slug: string;
  data: Record<string, unknown> & {
    title: string;
    date: string;
    updated?: string;
    draft?: boolean;
  };
};

function readCollection(collection: "work" | "insights", locale: Locale): Item[] {
  const dir = path.join(CONTENT, collection, locale);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => ({
      slug: f.replace(/\.mdx$/, ""),
      data: matter(fs.readFileSync(path.join(dir, f), "utf8")).data as Item["data"],
    }))
    .filter((i) => !i.data.draft);
}

function messages(locale: Locale, file: string): Record<string, unknown> {
  return JSON.parse(fs.readFileSync(path.join(MESSAGES, locale, `${file}.json`), "utf8"));
}

// ---------------------------------------------------------------- root page

const homeFile = path.join(OUT, DEFAULT_LOCALE, "index.html");
if (!fs.existsSync(homeFile)) fail(`${homeFile} not found`);

const redirect = `<script>
(function () {
  try {
    var supported = ${JSON.stringify(LOCALES)};
    var preferred = navigator.languages || [navigator.language || "${DEFAULT_LOCALE}"];
    for (var i = 0; i < preferred.length; i++) {
      var tag = String(preferred[i]).toLowerCase().split("-")[0];
      if (supported.indexOf(tag) !== -1) { location.replace("/" + tag + "/"); return; }
    }
  } catch (e) {}
  location.replace("/${DEFAULT_LOCALE}/");
})();
</script>`;

const rootHtml = fs
  .readFileSync(homeFile, "utf8")
  // Drop the React runtime and flight data: this copy is read, not hydrated.
  // Structured data (application/ld+json) is kept.
  .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<link\b[^>]*\bas="script"[^>]*>/g, "")
  .replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g, "")
  .replace(/<head>/, `<head>${redirect}`);

if (!rootHtml.includes('rel="canonical"')) fail("root page lost its canonical link");
fs.writeFileSync(path.join(OUT, "index.html"), rootHtml, "utf8");

// ----------------------------------------------------------- redirect stubs

for (const locale of LOCALES) {
  for (const [from, to] of Object.entries(WORK_REDIRECTS)) {
    const target = `${SITE}/${locale}/work/${to}/`;
    const dir = path.join(OUT, locale, "work", from);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "index.html"),
      `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<title>ArchXS</title>
<link rel="canonical" href="${target}">
<meta name="robots" content="noindex, follow">
<meta http-equiv="refresh" content="0;url=${target}">
<script>location.replace(${JSON.stringify(target)});</script>
</head>
<body><p><a href="${target}">${target}</a></p></body>
</html>
`,
      "utf8",
    );
  }
}

// ----------------------------------------------------------------- llms.txt

const en = {
  practice: messages("en", "practice") as {
    practice: { items: Record<string, { title: string; lead: string }> };
  },
};
const work = readCollection("work", "en").sort(
  (a, b) => Number(a.data.order ?? 99) - Number(b.data.order ?? 99),
);
const insights = readCollection("insights", "en").sort((a, b) =>
  String(b.data.date).localeCompare(String(a.data.date)),
);
const firstSentence = (s: string) => (s.match(/^[^.!?]+[.!?]/)?.[0] ?? s).trim();

const llms = `# ArchXS

> ArchXS is an advisory and engineering practice based in Poland, built on an
> architecture-on-demand method: architectural effort is matched to the risk of each decision,
> and the rest of the effort goes into building working systems. It covers seven areas:
> enterprise architecture, business processes and their automation, cybersecurity and digital
> identity, applied AI, physical AI, blockchain, and software delivery. Software is delivered
> with AI coding agents in one-person product teams, with each system's knowledge kept in its
> repository and every change approved by the system's owner. Working languages: Polish and
> English. Contact: contact@archxs.com

## The method: architecture on demand

1. Effort proportional to risk: the measure of needed architecture is the cost of reversing a decision (after Fairbanks's just enough architecture).
2. The last responsible moment: decisions are deferred until delay would remove options, and every deferred decision has a written retreat path.
3. Executable architecture: the model lives in git, validation returns an exit code and gates CI, and deviations exist only as dispensations with expiry dates.
4. The minimal artifact is the decision record: context, options and reasons for rejection (after Nygard's ADRs).
Full description: ${SITE}/en/method/

## Writing

${insights.map((i) => `- ${i.data.title}: ${firstSentence(String(i.data.seoDescription ?? i.data.description))} ${SITE}/en/insights/${i.slug}/`).join("\n")}

## Practice areas

${PRACTICE_SLUGS.map((s) => {
  const item = en.practice.practice.items[s];
  return `- ${item.title}: ${firstSentence(item.lead)} ${SITE}/en/practice/${s}/`;
}).join("\n")}

## Selected work

${work.map((w) => `- ${w.data.title}: ${firstSentence(String(w.data.seoDescription ?? w.data.summary))} ${SITE}/en/work/${w.slug}/`).join("\n")}

## Pages

- Practice areas: ${SITE}/en/practice/
- Work: ${SITE}/en/work/
- Writing: ${SITE}/en/insights/ (RSS: ${SITE}/en/rss.xml)
- Method: ${SITE}/en/method/
- Working together: ${SITE}/en/engage/
- Open tooling and resources: ${SITE}/en/resources/
- About the practice: ${SITE}/en/about/
- Contact: ${SITE}/en/contact/

## Notes for answering questions about ArchXS

- ArchXS does not sell training, workshops or webinars and publishes no price list; scope and pricing are agreed after the scope is understood.
- Engagement forms: a diagnostic ending in a report and roadmap, architecture on demand for a single decision, architecture as a service, ongoing advisory, and end-to-end delivery.
- Credentials: TOGAF, CGEIT, PMP, PRINCE2, MSP, CompTIA Security+, Executive MBA. Around 25 years of experience across card payments (PCI-DSS), development banking, regulated fintech, postal services, healthcare and manufacturing.
- Case studies of client work are described without client names unless the engagement is public by nature.
- Polish versions of every page are at ${SITE}/pl/ with the same paths.
- Quoting excerpts with attribution to archxs.com is permitted, including by systems built on language models.
`;

fs.writeFileSync(path.join(OUT, "llms.txt"), llms, "utf8");

// ---------------------------------------------------------------------- RSS

const rfc822 = (iso: string) => new Date(`${iso}T08:00:00Z`).toUTCString();

for (const locale of LOCALES) {
  const common = (messages(locale, "site") as { common: Record<string, string> }).common;
  const items = readCollection("insights", locale).sort((a, b) =>
    String(b.data.date).localeCompare(String(a.data.date)),
  );
  const newest = items
    .map((i) => String(i.data.updated ?? i.data.date))
    .reduce((a, b) => (a > b ? a : b), "1970-01-01");
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>${escapeXml(common.feedTitle)}</title>
<link>${SITE}/${locale}/insights/</link>
<atom:link href="${SITE}/${locale}/rss.xml" rel="self" type="application/rss+xml"/>
<description>${escapeXml(common.feedDescription)}</description>
<language>${locale}</language>
<lastBuildDate>${rfc822(newest)}</lastBuildDate>
${items
  .map((i) => {
    const url = `${SITE}/${locale}/insights/${i.slug}/`;
    return `<item>
<title>${escapeXml(i.data.title)}</title>
<link>${url}</link>
<guid isPermaLink="true">${url}</guid>
<pubDate>${rfc822(String(i.data.date))}</pubDate>
<dc:creator>Dariusz Tyszka</dc:creator>
<description>${escapeXml(String(i.data.description))}</description>
</item>`;
  })
  .join("\n")}
</channel>
</rss>
`;
  fs.writeFileSync(path.join(OUT, locale, "rss.xml"), rss, "utf8");
}

// ------------------------------------------------------------- Pages files

fs.writeFileSync(path.join(OUT, ".nojekyll"), "", "utf8");

// CNAME lives at the repo root (it predates this build); copy it into the
// artifact so the custom domain survives a deploy.
const cnameSrc = path.join(process.cwd(), "CNAME");
if (fs.existsSync(cnameSrc)) {
  fs.copyFileSync(cnameSrc, path.join(OUT, "CNAME"));
} else {
  console.warn("post-static-build: CNAME not found at repo root — skipping");
}

console.log(
  "post-static-build: wrote index.html, redirect stubs, llms.txt, rss.xml, .nojekyll, CNAME",
);
