#!/usr/bin/env node
/**
 * Social preview (OG) audit (Allan, 25 Dec 2026): every published article
 * shared on WhatsApp/Facebook/X must open as a big 1200x630 photo card,
 * never a cropped logo thumbnail. Crawlers may probe with HEAD, so HEAD
 * must answer 200 image/jpeg just like GET.
 *
 * Usage:
 *   node scripts/audit-og.mjs [baseUrl]     audit production sitemap + home
 *   node scripts/audit-og.mjs --self-test   prove the audit catches failures
 *
 * Exit 0 = every card is 200 on HEAD and GET, image/jpeg, 1200x630,
 * 5-300 KB, and no article card equals the home/logo card.
 */
import { createHash } from 'node:crypto';

export function jpegSize(buf) {
  if (!buf || buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}

export function judgeCard({ slug, headStatus, headType, getStatus, getType, bytes, size, hash, homeHash }) {
  const problems = [];
  if (headStatus !== 200) problems.push(`HEAD ${headStatus}`);
  if (getStatus !== 200) problems.push(`GET ${getStatus}`);
  if (!/image\/jpeg/.test(headType || '')) problems.push(`HEAD content-type ${headType || '?'}`);
  if (!/image\/jpeg/.test(getType || '')) problems.push(`GET content-type ${getType || '?'}`);
  if (!size || size.width !== 1200 || size.height !== 630) problems.push(`dimensões ${size ? `${size.width}x${size.height}` : 'não-jpeg'}`);
  if (bytes < 5000 || bytes > 300000) problems.push(`peso ${bytes} bytes`);
  if (slug !== 'home' && homeHash && hash === homeHash) problems.push('card igual ao logo/home');
  return problems;
}

async function fetchRetry(url, opts) {
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try { return await fetch(url, opts); } catch (err) { lastErr = err; await new Promise((r) => setTimeout(r, 800 * (attempt + 1))); }
  }
  throw lastErr;
}

async function fetchCard(base, slug) {
  const url = `${base}/og/${slug}.jpg`;
  const headers = { 'User-Agent': 'WhatsApp/2.0 ALB-OG-Audit' };
  const head = await fetchRetry(url, { method: 'HEAD', headers });
  const get = await fetchRetry(url, { headers });
  const buf = Buffer.from(await get.arrayBuffer());
  return {
    slug,
    headStatus: head.status, headType: head.headers.get('content-type'),
    getStatus: get.status, getType: get.headers.get('content-type'),
    bytes: buf.length, size: jpegSize(buf),
    hash: createHash('sha256').update(buf).digest('hex').slice(0, 12),
  };
}

async function main() {
  const arg = process.argv[2] || 'https://alemdobilhao.com';
  if (arg === '--self-test') {
    const good = { slug: 'materia', headStatus: 200, headType: 'image/jpeg', getStatus: 200, getType: 'image/jpeg', bytes: 120000, size: { width: 1200, height: 630 }, hash: 'aaa', homeHash: 'bbb' };
    const badHead = judgeCard({ ...good, headStatus: 404 });
    const badLogo = judgeCard({ ...good, hash: 'bbb' });
    const badSize = judgeCard({ ...good, size: { width: 499, height: 322 } });
    if (judgeCard(good).length || !badHead.length || !badLogo.length || !badSize.length) {
      console.error('SELF-TEST FALHOU');
      process.exit(1);
    }
    console.log('SELF-TEST OK: auditoria acusa HEAD 404, card-logo e dimensão errada; card bom passa.');
    return;
  }
  const base = arg.replace(/\/$/, '');
  const sitemap = await (await fetchRetry(`${base}/sitemap.xml`, { headers: { 'User-Agent': 'ALB-OG-Audit' } })).text();
  const slugs = [...sitemap.matchAll(/\/article\/([^<]+)<\/loc>/g)].map((m) => m[1]);
  const cards = [];
  for (const slug of [...slugs, 'home']) cards.push(await fetchCard(base, slug));
  const homeHash = cards.find((c) => c.slug === 'home')?.hash;
  let failures = 0;
  for (const card of cards) {
    const problems = judgeCard({ ...card, homeHash });
    if (problems.length) failures += 1;
    console.log(`${problems.length ? 'FALHA' : 'OK   '} ${card.slug} HEAD ${card.headStatus} GET ${card.getStatus} ${card.bytes}B ${card.size ? `${card.size.width}x${card.size.height}` : '?'} ${card.hash}${problems.length ? ` — ${problems.join('; ')}` : ''}`);
  }
  console.log(`\n${cards.length} cards auditados, ${failures} com falha.`);
  if (failures) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => { console.error(err); process.exit(1); });
}
