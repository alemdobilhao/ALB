// Auditoria de links internos: toda materia do sitemap precisa de link
// interno vindo de home, categoria, hub, indice, autor ou outra materia
// (Leia tambem). Alem da orfa (zero inbound), reporta materia fraca
// (inbound de menos de 3 paginas distintas) e materia fora de qualquer hub,
// que sao os casos que somem quando o arquivo cresce.
// Uso: node scripts/audit-orphans.mjs [base]
// Saida 1 apenas se houver orfa; fraca/sem hub e aviso no JSON.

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
const extras = [`${base}/indice-reveillon`, `${base}/colunas/allan-lucas`];

const inbound = new Map(articles.map((u) => [u, new Set()]));
const hubInbound = new Map(articles.map((u) => [u, 0]));

for (const page of [...sections, ...hubs, ...extras, ...articles]) {
  const { text } = await get(page);
  for (const a of articles) {
    if (a === page) continue;
    const path = new URL(a).pathname;
    if (text.includes(`href="${path}"`)) {
      inbound.get(a).add(page);
      if (page.includes("/hub/")) hubInbound.set(a, hubInbound.get(a) + 1);
    }
  }
}

const rows = articles.map((u) => ({
  url: u,
  inboundPages: inbound.get(u).size,
  fromHubs: hubInbound.get(u),
}));
const orphans = rows.filter((r) => r.inboundPages === 0).map((r) => r.url);
const weak = rows.filter((r) => r.inboundPages > 0 && r.inboundPages < 3);
const withoutHub = rows.filter((r) => r.fromHubs === 0).map((r) => r.url);

console.log(JSON.stringify({
  articles: articles.length,
  hubs: hubs.length,
  orphans,
  weak,
  withoutHub,
  minInbound: Math.min(...rows.map((r) => r.inboundPages)),
}, null, 2));

process.exit(orphans.length ? 1 : 0);
