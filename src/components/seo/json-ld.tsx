import { SITE_CONFIG } from "@/lib/constants";
import { localeUrl } from "@/lib/seo";

function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Build-time constant, no user input — safe to inline.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

const KNOWS_ABOUT = [
  "Enterprise architecture",
  "Architecture on demand",
  "Architecture as a service",
  "Architecture decision records",
  "IT strategy",
  "IT governance",
  "Business process automation",
  "Applied artificial intelligence",
  "Enterprise AI adoption",
  "AI agents",
  "Agentic systems architecture",
  "Model Context Protocol (MCP)",
  "AI security",
  "Identity and authorization for AI agents",
  "LLM evaluation",
  "Agentic software engineering",
  "AI-assisted software development",
  "Human-in-the-loop AI",
  "AI governance",
  "EU AI Act",
  "Large language models",
  "On-premise AI platforms",
  "Manufacturing operations management",
  "Advanced planning and scheduling",
  "ISA-95",
  "Cybersecurity architecture",
  "Identity and access management",
  "Keycloak",
  "OAuth 2.0 and OpenID Connect",
  "Regulatory compliance",
  "Software architecture",
  "Custom software development",
  "Systems integration",
];

const PRACTICE_ID = `${SITE_CONFIG.url}/#practice`;
const FOUNDER_ID = `${SITE_CONFIG.url}/#founder`;

const DESCRIPTIONS = {
  practice: {
    pl: "Praktyka doradczo-inżynierska pracująca metodą architektury na żądanie, obejmująca architekturę korporacyjną, procesy biznesowe, cyberbezpieczeństwo, wdrożenia AI i wytwarzanie oprogramowania z udziałem agentów AI.",
    en: "An advisory and engineering practice built on an architecture-on-demand method, covering enterprise architecture, business processes, cybersecurity, AI adoption and software delivery with AI agents.",
  },
  founder: {
    pl: "Architekt korporacyjny i praktyk wytwarzania oprogramowania, który organizuje rozwój systemów z udziałem agentów AI i doradza w zakresie architektury, bezpieczeństwa oraz wdrożeń AI w przedsiębiorstwach.",
    en: "Enterprise architect and software delivery practitioner who organises system development with AI agents and advises on architecture, security and AI adoption in enterprises.",
  },
} as const;

/**
 * Site-wide graph, injected once per page in the root layout: the practice and
 * its founder as two nodes of one graph. The Person node is defined here, on
 * every page, because every Article and Service node points at it by @id; a
 * reference that only resolves on /about is a dangling reference everywhere
 * else. It stays in the data layer, the visual layer remains about the
 * practice (README, "minimal personal exposure").
 */
export function OrganizationJsonLd({ locale }: { locale: string }) {
  const lang = locale === "pl" ? "pl" : "en";
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "ProfessionalService",
            "@id": PRACTICE_ID,
            name: SITE_CONFIG.name,
            url: localeUrl(locale),
            email: SITE_CONFIG.email,
            logo: `${SITE_CONFIG.url}/icon.svg`,
            description: DESCRIPTIONS.practice[lang],
            knowsAbout: KNOWS_ABOUT,
            knowsLanguage: ["pl", "en"],
            areaServed: [
              { "@type": "Country", name: "Poland" },
              { "@type": "Place", name: "European Union" },
            ],
            founder: { "@id": FOUNDER_ID },
            sameAs: [SITE_CONFIG.linkedin, SITE_CONFIG.github],
          },
          {
            "@type": "Person",
            "@id": FOUNDER_ID,
            name: SITE_CONFIG.founder,
            url: localeUrl(locale, "/about"),
            jobTitle: SITE_CONFIG.founderRole[lang],
            description: DESCRIPTIONS.founder[lang],
            worksFor: { "@id": PRACTICE_ID },
            knowsAbout: KNOWS_ABOUT,
            knowsLanguage: ["pl", "en"],
            hasCredential: SITE_CONFIG.credentials.map((c) => ({
              "@type": "EducationalOccupationalCredential",
              name: c,
            })),
            sameAs: [SITE_CONFIG.linkedin, SITE_CONFIG.github],
          },
        ],
      }}
    />
  );
}

export function ServiceJsonLd({
  locale,
  name,
  description,
  path,
}: {
  locale: string;
  name: string;
  description: string;
  path: string;
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Service",
        name,
        description,
        url: localeUrl(locale, path),
        provider: { "@id": PRACTICE_ID },
        areaServed: [
          { "@type": "Country", name: "Poland" },
          { "@type": "Place", name: "European Union" },
        ],
      }}
    />
  );
}

/**
 * Article node for essays and case studies. The author carries name and URL
 * inline as well as the @id, so a consumer that does not resolve the graph
 * still gets an attributable author.
 */
export function ArticleJsonLd({
  locale,
  title,
  description,
  path,
  datePublished,
  dateModified,
  image,
  keywords,
}: {
  locale: string;
  title: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified?: string;
  image?: string;
  keywords?: string[];
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: title,
        description,
        url: localeUrl(locale, path),
        mainEntityOfPage: { "@type": "WebPage", "@id": localeUrl(locale, path) },
        datePublished,
        dateModified: dateModified ?? datePublished,
        inLanguage: locale,
        author: {
          "@type": "Person",
          "@id": FOUNDER_ID,
          name: SITE_CONFIG.founder,
          url: localeUrl(locale, "/about"),
        },
        publisher: { "@id": PRACTICE_ID },
        ...(image && { image: [`${SITE_CONFIG.url}${image}`] }),
        ...(keywords?.length && { keywords: keywords.join(", ") }),
      }}
    />
  );
}

/**
 * FAQPage — MUST stay in sync with the rendered accordion. Google (and the
 * AI engines reading the same markup) only honour FAQ structured data whose
 * questions and answers are visible on the page.
 */
export function FaqJsonLd({
  items,
}: {
  items: { question: string; answer: string }[];
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((i) => ({
          "@type": "Question",
          name: i.question,
          acceptedAnswer: { "@type": "Answer", text: i.answer },
        })),
      }}
    />
  );
}

export function BreadcrumbJsonLd({
  locale,
  items,
}: {
  locale: string;
  items: { name: string; path: string }[];
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: item.name,
          item: localeUrl(locale, item.path),
        })),
      }}
    />
  );
}
