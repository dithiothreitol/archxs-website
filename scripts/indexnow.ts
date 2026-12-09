/**
 * Notify IndexNow (Bing, Yandex, Seznam, Naver and others) about pages that
 * changed recently. Runs in the deploy workflow after the site is published.
 *
 * "Recently" is read from the sitemap's lastmod, which comes from content
 * frontmatter, so a deploy that changes nothing submits nothing. The key is
 * public by design: it is served at /<key>.txt to prove domain ownership.
 *
 * Usage: tsx scripts/indexnow.ts [days=14]
 */
import fs from "node:fs";
import path from "node:path";

const HOST = "archxs.com";
const KEY = "07d01b2b6394e68fb6937f08a0f171b0";
const ENDPOINT = "https://api.indexnow.org/indexnow";

const days = Number(process.argv[2] ?? 14);
const sitemap = fs.readFileSync(path.join(process.cwd(), "out", "sitemap.xml"), "utf8");
const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

const urls = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map((m) => ({
    loc: m[1].match(/<loc>(.*?)<\/loc>/)?.[1],
    lastmod: m[1].match(/<lastmod>(.*?)<\/lastmod>/)?.[1],
  }))
  .filter((u): u is { loc: string; lastmod: string } => Boolean(u.loc && u.lastmod))
  .filter((u) => Date.parse(u.lastmod) >= cutoff)
  .map((u) => u.loc);

async function main() {
  if (urls.length === 0) {
    console.log(`indexnow: no pages changed in the last ${days} days`);
    return;
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key: KEY,
      keyLocation: `https://${HOST}/${KEY}.txt`,
      urlList: urls.slice(0, 10000),
    }),
  });

  console.log(`indexnow: submitted ${urls.length} URLs, HTTP ${res.status}`);
  // 200 and 202 are success; anything else is reported, the deploy is not affected.
  if (res.status !== 200 && res.status !== 202) {
    console.log(await res.text());
  }
}

void main();
