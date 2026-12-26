// Auditoria de órfãs: toda matéria do sitemap precisa de link interno
// vindo de home, categoria, hub ou outra matéria (Leia também).
// Uso: node scripts/audit-orphans.mjs [base]
const base = process.argv[2] || "https://alemdobilhao.com";
const get = async (u) => {
  const r = await fetch(u, { headers: { "User-Agent": "ALB-Orphan-Audit" } });
  return { status: r.status, text: await r.text() };
};
const sitemap = await get(`${base}/sitemap.xml`);
const urls = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const articles = urls.filter((u) => u.includes("/article/"));
const hubs = urls.filter((u) => u.includes("/hub/") || u.endsWith("/hubs"));
const sections = urls.filter((u) => u.includes("/category/") || u.endsWith("/ultimas-noticias") || u === `${base}/`);
const inbound = new Map(articles.map((u) => [u, 0]));
for (const page of [...sections, ...hubs, ...articles]) {
  const { text } = await get(page);
  for (const a of articles) {
    if (a === page) continue;
    const path = new URL(a).pathname;
    if (text.includes(`href="${path}"`)) inbound.set(a, inbound.get(a) + 1);
  }
}
const orphans = [...inbound.entries()].filter(([, n]) => n === 0).map(([u]) => u);
console.log(JSON.stringify({ articles: articles.length, hubs: hubs.length, orphans }, null, 2));
process.exit(orphans.length ? 1 : 0);
