// Auditoria SEO de produção: node scripts/seo-audit.mjs [base]
const base = process.argv[2] || "https://alemdobilhao.com";
const paths = ["/","/ultimas-noticias","/sobre","/contato","/politica-editorial","/category/economia","/category/geopolitica","/category/luxo","/sitemap.xml","/news-sitemap.xml","/feed.xml","/robots.txt","/llms.txt"];
let fail = 0;
for (const path of paths) {
  const r = await fetch(base + path, { headers: { "User-Agent": "ALB-SEO-Audit" } });
  const t = await r.text();
  const checks = [];
  if (r.status !== 200) checks.push(`status ${r.status}`);
  if (path === "/" && !t.includes("NewsMediaOrganization")) checks.push("sem NewsMediaOrganization");
  if (path === "/" && !t.includes('href="/ultimas-noticias"')) checks.push("sem link ultimas");
  if (path.endsWith(".xml") && !t.includes("<urlset") && !t.includes("<rss")) checks.push("xml invalido");
  if (path.startsWith("/category") && !t.includes('rel="canonical"')) checks.push("sem canonical");
  console.log(`${checks.length ? "FAIL" : "OK  "} ${path} ${r.status} ${t.length}b ${checks.join("; ")}`);
  if (checks.length) fail++;
}
process.exit(fail ? 1 : 0);
