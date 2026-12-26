// Auditoria P1 em produção: derivadas, hubs, VideoObject, headers, newsletter.
// Uso: node scripts/audit-p1.mjs [base]
const base = process.argv[2] || "https://alemdobilhao.com";
const checks = [];
const check = (name, ok, detail = "") => checks.push({ name, ok: Boolean(ok), detail });
const get = async (path, opts = {}) => {
  const r = await fetch(`${base}${path}`, { headers: { "User-Agent": "ALB-P1-Audit" }, ...opts });
  return { status: r.status, headers: r.headers, text: opts.method === "HEAD" ? "" : await r.text() };
};

const home = await get("/");
check("home 200", home.status === 200);
check("home srcset webp", home.text.includes('type="image/webp"') && home.text.includes("/img/"));
check("home hub links", home.text.includes('href="/hub/reveillon-dos-bilionarios"'));
check("security nosniff", home.headers.get("x-content-type-options") === "nosniff");
check("csp report-only", (home.headers.get("content-security-policy-report-only") || "").includes("default-src 'self'"));
check("referrer policy", Boolean(home.headers.get("referrer-policy")));

for (const hub of ["reveillon-dos-bilionarios", "quanto-custa-pertencer", "bilionarios-brasileiros-e-ativos", "geopolitica-do-capital", "gastronomia-de-elite"]) {
  const h = await get(`/hub/${hub}`);
  check(`hub ${hub}`, h.status === 200 && h.text.includes("/article/") && h.text.includes("CollectionPage"));
}
const hubs = await get("/hubs");
check("hubs index", hubs.status === 200 && hubs.text.includes("/hub/geopolitica-do-capital"));

const sitemap = await get("/sitemap.xml");
check("sitemap hubs+newsletter", sitemap.text.includes("/hub/reveillon-dos-bilionarios") && sitemap.text.includes("/newsletter"));
check("sitemap image derivative", sitemap.text.includes("/img/") && sitemap.text.includes("1200x675"));

const articleUrls = [...sitemap.text.matchAll(/<loc>([^<]*\/article\/[^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
let videoObjects = 0, srcsetArticles = 0;
for (const path of articleUrls.slice(0, 40)) {
  const a = await get(path);
  if (a.text.includes('"VideoObject"')) videoObjects += 1;
  if (a.text.includes('type="image/webp"')) srcsetArticles += 1;
}
check("articles srcset", srcsetArticles > 0, `${srcsetArticles}/${Math.min(articleUrls.length, 40)}`);
check("videoobject present", videoObjects > 0, `${videoObjects} matérias com VideoObject`);

// Amostra 5 capas: a Wikimedia limita o resizer por arquivo (429), então
// uma capa pode cair no redirect da foto original sem quebrar a leitura.
let webpOk = 0, jpgOk = 0;
for (const path of articleUrls.slice(0, 5)) {
  const slug = path.split("/article/")[1];
  const img = await fetch(`${base}/img/${slug}/800x450.webp`, { method: "HEAD", redirect: "manual" });
  if (img.status === 200 && (img.headers.get("content-type") || "").startsWith("image/")) webpOk += 1;
  const big = await fetch(`${base}/img/${slug}/1200x675.jpg`, { method: "HEAD", redirect: "manual" });
  if (big.status === 200 && (big.headers.get("content-type") || "").startsWith("image/")) jpgOk += 1;
}
check("derivative webp (amostra 5)", webpOk >= 4, `${webpOk}/5 derivadas diretas`);
check("derivative 1200x675 jpg (amostra 5)", jpgOk >= 4, `${jpgOk}/5 derivadas diretas`);
const fav = await get("/favicon-192.png", { method: "HEAD" });
check("favicon png", fav.status === 200);
const manifest = await get("/manifest.webmanifest");
check("manifest", manifest.status === 200 && manifest.text.includes("Além do Bilhão"));
const news = await get("/newsletter");
check("newsletter page", news.status === 200 && news.text.includes("Newsletter do Além do Bilhão"));
const signup = await fetch(`${base}/api/newsletter`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "auditoria@example.com", source: "audit" }),
});
const signupBody = await signup.json().catch(() => ({}));
check("newsletter honest state", signup.status === 200 || signupBody.code === "newsletter_not_configured", `status ${signup.status} ${signupBody.code || ""}`);

const failed = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ total: checks.length, failed, checks }, null, 2));
process.exit(failed.length ? 1 : 0);
