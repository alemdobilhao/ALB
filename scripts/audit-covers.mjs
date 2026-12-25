#!/usr/bin/env node
/**
 * Cover guard audit (Allan, 25 Dec 2026): a published article must never
 * fall back to the brand logo as its cover photo.
 *
 * Usage:
 *   node scripts/audit-covers.mjs [baseUrl]     audit production sitemap
 *   node scripts/audit-covers.mjs --self-test   prove the audit catches logo/missing
 *
 * Exit 0 = every published article in the sitemap has a real cover image.
 * Exit 1 = at least one slug has the logo or no image at all (listed).
 */
const LOGO_RE = /logo_alb/i;

export function auditSitemapXml(xml) {
  const problems = [];
  const articles = [];
  const urlBlocks = String(xml).match(/<url>[\s\S]*?<\/url>/g) || [];
  for (const block of urlBlocks) {
    const loc = (block.match(/<loc>([^<]+)<\/loc>/) || [])[1] || '';
    const slugMatch = loc.match(/\/article\/([^<\s]+)/);
    if (!slugMatch) continue;
    const slug = slugMatch[1];
    const image = (block.match(/<image:loc>([^<]+)<\/image:loc>/) || [])[1] || '';
    articles.push({ slug, image });
    if (!image) problems.push({ slug, reason: 'sem imagem no sitemap' });
    else if (LOGO_RE.test(image)) problems.push({ slug, reason: `logo como capa: ${image}` });
  }
  return { articles, problems };
}

const FIXTURE_BAD = `<?xml version="1.0"?><urlset>
<url><loc>https://alemdobilhao.com/article/ok-foto-real</loc><image:image><image:loc>https://upload.wikimedia.org/foto.jpg</image:loc></image:image></url>
<url><loc>https://alemdobilhao.com/article/caiu-no-logo</loc><image:image><image:loc>https://alemdobilhao.com/images/logo_alb_preto.jpg</image:loc></image:image></url>
<url><loc>https://alemdobilhao.com/article/sem-capa</loc></url>
</urlset>`;
const FIXTURE_OK = `<?xml version="1.0"?><urlset>
<url><loc>https://alemdobilhao.com/article/ok-foto-real</loc><image:image><image:loc>https://upload.wikimedia.org/foto.jpg</image:loc></image:image></url>
</urlset>`;

async function main() {
  const arg = process.argv[2] || 'https://alemdobilhao.com';
  if (arg === '--self-test') {
    const bad = auditSitemapXml(FIXTURE_BAD);
    const ok = auditSitemapXml(FIXTURE_OK);
    const caught = bad.problems.map((p) => p.slug).sort().join(',');
    if (caught !== 'caiu-no-logo,sem-capa' || ok.problems.length !== 0) {
      console.error('SELF-TEST FALHOU', JSON.stringify({ bad: bad.problems, ok: ok.problems }));
      process.exit(1);
    }
    console.log('SELF-TEST OK: auditoria acusa logo como capa e matéria sem imagem; fixture limpa passa.');
    return;
  }
  const base = arg.replace(/\/$/, '');
  const res = await fetch(`${base}/sitemap.xml`, { headers: { 'User-Agent': 'ALB-Cover-Audit' } });
  if (!res.ok) {
    console.error(`Sitemap inacessível: HTTP ${res.status} em ${base}/sitemap.xml`);
    process.exit(1);
  }
  const { articles, problems } = auditSitemapXml(await res.text());
  console.log(`Matérias publicadas no sitemap: ${articles.length}`);
  for (const a of articles) console.log(`  ${a.slug} -> ${a.image || '(sem imagem)'}`);
  if (problems.length) {
    console.error(`\nFALHA: ${problems.length} matéria(s) sem capa real:`);
    for (const p of problems) console.error(`  - ${p.slug}: ${p.reason}`);
    process.exit(1);
  }
  console.log('\nOK: nenhuma matéria publicada com logo ou sem capa.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
