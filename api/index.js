// Vercel serverless version of the Express API in server.ts.
// The production deploy is a static Vite SPA, so server.ts never runs there.
// This catch-all function restores every /api/* endpoint the frontend calls:
//   GET    /api/supabase/status
//   GET    /api/supabase/sync
//   POST   /api/supabase/posts            (admin) upsert post
//   PATCH  /api/supabase/posts/:id/video-url (admin) set video_url only
//   POST   /api/supabase/categories       (admin) upsert category
//   DELETE /api/supabase/posts/:id        (admin) no public DELETE
//   DELETE /api/supabase/categories/:id   (admin) no public DELETE
//   POST   /api/instagram/import          (admin)
// Writes require BLOG_ADMIN_TOKEN and use SUPABASE_SECRET_KEY server-side
// only. The secret key bypasses RLS, so it must never reach the browser,
// a VITE_ variable, the repository or chat. No generic SQL endpoint.
//   GET    /api/ticker
import { createClient } from "@supabase/supabase-js";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { createHash, timingSafeEqual } from "node:crypto";

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey =
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY || "";
const blogAdminToken = process.env.BLOG_ADMIN_TOKEN || "";

let supabase = null;
if (supabaseUrl && supabaseAnonKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
  } catch (err) {
    console.error("Failed to initialize Supabase Client:", err);
  }
}

// Server-only write client. Null until Allan sets SUPABASE_SECRET_KEY in
// Vercel Production; reads keep working with the anon key meanwhile.
let supabaseAdmin = null;
if (supabaseUrl && supabaseSecretKey) {
  try {
    supabaseAdmin = createClient(supabaseUrl, supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.error("Failed to initialize Supabase admin client:", err);
  }
}

function parseBody(req) {
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body || "{}"); } catch { return {}; }
  }
  return req.body || {};
}

function tokenMatches(provided) {
  if (!provided || !blogAdminToken) return false;
  const a = createHash("sha256").update(String(provided)).digest();
  const b = createHash("sha256").update(blogAdminToken).digest();
  return timingSafeEqual(a, b);
}

// Returns true when the request may write; otherwise ends the response.
// 503 names the missing variables (never values) so setup can be checked
// from outside; 401 for a missing or wrong token.
function requireAdmin(req, res) {
  const missing = [];
  if (!supabaseSecretKey) missing.push("SUPABASE_SECRET_KEY");
  if (!blogAdminToken) missing.push("BLOG_ADMIN_TOKEN");
  if (missing.length || !supabaseAdmin) {
    res.status(503).json({
      error: "Escrita administrativa não configurada",
      code: "admin_write_unconfigured",
      missing,
    });
    return false;
  }
  const auth = String(req.headers?.authorization || "");
  const provided = auth.startsWith("Bearer ")
    ? auth.slice(7).trim()
    : req.headers?.["x-blog-admin-token"];
  if (!tokenMatches(provided)) {
    res.status(401).json({ error: "Token administrativo inválido ou ausente", code: "unauthorized" });
    return false;
  }
  return true;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID_RE = /^[A-Za-z0-9_-]{1,120}$/;

function isHttpUrl(value) {
  if (!value) return true;
  try {
    const u = new URL(String(value));
    return u.protocol === "https:" || u.protocol === "http:";
  } catch { return false; }
}

function validatePost(body) {
  const errors = [];
  if (!body.id || !ID_RE.test(String(body.id))) errors.push("id");
  if (!String(body.title || "").trim()) errors.push("title");
  if (!SLUG_RE.test(String(body.slug || ""))) errors.push("slug");
  if (body.status && !["draft", "published"].includes(body.status)) errors.push("status");
  if (body.tags && (!Array.isArray(body.tags) || body.tags.some((t) => typeof t !== "string"))) errors.push("tags");
  if (!isHttpUrl(body.imageUrl)) errors.push("imageUrl");
  if (!isHttpUrl(body.videoUrl)) errors.push("videoUrl");
  return errors;
}

function validateCategory(body) {
  const errors = [];
  if (!body.id || !ID_RE.test(String(body.id))) errors.push("id");
  if (!String(body.name || "").trim()) errors.push("name");
  if (!SLUG_RE.test(String(body.slug || ""))) errors.push("slug");
  return errors;
}

function mapPostToDb(p) {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    summary: p.summary || "",
    content: p.content || "",
    image_url: p.imageUrl || "",
    video_url: p.videoUrl || "",
    category_id: p.categoryId || null,
    author_id: p.authorId || null,
    tags: p.tags || [],
    status: p.status || "draft",
    views: p.views || 0,
    published_at: p.publishedAt ? new Date(p.publishedAt).toISOString() : null,
    created_at: p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString(),
    reading_time: p.readingTime || 1,
    layout_position: p.layoutPosition || "meio",
    is_exclusive: p.isExclusive || false,
  };
}

function mapPostFromDb(p) {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    summary: p.summary || "",
    content: p.content || "",
    imageUrl: p.image_url || "",
    videoUrl: p.video_url || "",
    categoryId: p.category_id,
    authorId: p.author_id,
    tags: p.tags || [],
    status: p.status || "draft",
    views: p.views || 0,
    publishedAt: p.published_at || "",
    createdAt: p.created_at || "",
    readingTime: p.reading_time || 1,
    layoutPosition: p.layout_position || "meio",
    isExclusive: p.is_exclusive || false,
  };
}

function mapCategoryToDb(c) {
  return { id: c.id, name: c.name, slug: c.slug, description: c.description || "" };
}

function mapCategoryFromDb(c) {
  return { id: c.id, name: c.name, slug: c.slug, description: c.description || "" };
}

function mapReelToDb(r) {
  return {
    id: r.id,
    title: r.title,
    video_url: r.videoUrl || "",
    image_url: r.imageUrl || "",
    username: r.username || "@alemdobilhao",
    avatar_url: r.avatarUrl || "",
    views_count: r.viewsCount || "10K",
    likes_count: r.likesCount || "",
    created_at: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
  };
}

function mapReelFromDb(r) {
  return {
    id: r.id,
    title: r.title,
    videoUrl: r.video_url || "",
    imageUrl: r.image_url || "",
    username: r.username || "@alemdobilhao",
    avatarUrl: r.avatar_url || "",
    viewsCount: r.views_count || "10K",
    likesCount: r.likes_count || "",
    createdAt: r.created_at || "",
  };
}

const DEFAULT_CATEGORIES = {
  cat_1: { name: "Negócios", slug: "negocios", description: "Estratégias corporativas, fusões e aquisições, governança e histórias de sucesso empresarial." },
  cat_2: { name: "Mercado", slug: "mercado", description: "Cobertura em tempo real de bolsas globais, commodities, inflação e políticas macroeconômicas." },
  cat_3: { name: "Investimentos", slug: "investimentos", description: "Análises de ativos, fundos imobiliários, renda variável, renda fixa e alocações patrimoniais." },
  cat_4: { name: "Tecnologia", slug: "tecnologia", description: "O impacto de inteligência artificial, semicondutores, cibersegurança e infraestruturas digitais." },
  cat_5: { name: "Startups", slug: "startups", description: "Venture Capital, rodadas de investimento (Série A/B/C) e novos modelos disruptivos de negócios." },
  cat_6: { name: "Liderança", slug: "lideranca", description: "Conselhos de administração, coaching executivo, metodologias de gestão e perfis de grandes CEOs." },
};

function sendError(res, error, context) {
  const message = error?.message || String(error);
  if (message.includes("fetch failed") || message.includes("ENOTFOUND")) {
    console.error(`Supabase unreachable during ${context}:`, message);
    return res.status(502).json({ error: "Supabase inacessível", code: "supabase_unreachable" });
  }
  console.error(`Error ${context}:`, error);
  return res.status(500).json({ error: message });
}

async function handleStatus(res) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(200).json({
      status: "unconfigured",
      message: "As variáveis de ambiente SUPABASE_URL e SUPABASE_ANON_KEY não foram preenchidas nas configurações do projeto na Vercel.",
    });
  }
  try {
    const results = { posts: "not_found", categories: "not_found", reels: "not_found" };
    for (const table of Object.keys(results)) {
      const { error } = await supabase.from(table).select("id").limit(1);
      if (!error) results[table] = "ok";
      else if (error.code !== "PGRST116" && !error.message.includes("does not exist")) {
        results[table] = "error: " + error.message;
      }
    }
    const needsSchema = Object.values(results).includes("not_found");
    return res.status(200).json({
      status: needsSchema ? "needs_schema" : "connected",
      tables: results,
      adminWrite: Boolean(supabaseAdmin && blogAdminToken),
      message: needsSchema
        ? "Supabase conectado, mas as tabelas ainda não foram criadas. Clique no botão de Configuração para ver o script SQL necessário."
        : "Supabase conectado com sucesso e integrado ao banco de dados local!",
    });
  } catch (error) {
    return res.status(200).json({
      status: "error",
      message: "Erro ao tentar conectar ao Supabase: " + error.message,
    });
  }
}

async function handleSync(res) {
  if (!supabase) {
    return res.status(200).json({ status: "unconfigured", posts: [], categories: [], reels: [] });
  }
  try {
    const { data: categories, error: catError } = await supabase.from("categories").select("*");
    if (catError) throw catError;
    const { data: posts, error: postError } = await supabase.from("posts").select("*");
    if (postError) throw postError;
    const { data: reels, error: reelError } = await supabase.from("reels").select("*");
    if (reelError) console.log("Reels table not found, ignoring reels sync");
    return res.status(200).json({
      status: "connected",
      posts: (posts || []).map(mapPostFromDb),
      categories: (categories || []).map(mapCategoryFromDb),
      reels: (reels || []).map(mapReelFromDb),
    });
  } catch (error) {
    console.log("Supabase sync issue (tables might be missing):", error.message);
    return res.status(200).json({
      status: "needs_schema",
      message: error.message,
      posts: [],
      categories: [],
      reels: [],
    });
  }
}

async function handleUpsertPost(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = parseBody(req);
  const errors = validatePost(body);
  if (errors.length) return res.status(422).json({ error: "Campos inválidos", fields: errors });
  try {
    const mapped = mapPostToDb(body);
    if (mapped.category_id) {
      const { data: catExists, error: catError } = await supabaseAdmin
        .from("categories").select("id").eq("id", mapped.category_id).maybeSingle();
      if (catError) throw catError;
      if (!catExists) {
        return res.status(422).json({ error: "Categoria inexistente", code: "category_not_found", categoryId: mapped.category_id });
      }
    }
    const { data, error } = await supabaseAdmin.from("posts").upsert(mapped).select("*").single();
    if (error) throw error;
    return res.status(200).json({ success: true, post: mapPostFromDb(data) });
  } catch (error) {
    return sendError(res, error, "upserting post to Supabase");
  }
}

// Narrow operation: attach the Instagram Reels URL to an existing article
// without resending (or risking) the whole post.
async function handleSetPostVideoUrl(req, res, id) {
  if (!requireAdmin(req, res)) return;
  const body = parseBody(req);
  const videoUrl = String(body.videoUrl || body.video_url || "").trim();
  if (!ID_RE.test(String(id || ""))) return res.status(422).json({ error: "id inválido" });
  if (!videoUrl || !isHttpUrl(videoUrl)) return res.status(422).json({ error: "videoUrl inválida", fields: ["videoUrl"] });
  try {
    const { data, error } = await supabaseAdmin
      .from("posts").update({ video_url: videoUrl }).eq("id", id).select("*").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Matéria não encontrada", code: "post_not_found" });
    return res.status(200).json({ success: true, post: mapPostFromDb(data) });
  } catch (error) {
    return sendError(res, error, "setting post video_url");
  }
}

async function handleDelete(req, res, table, id) {
  if (!requireAdmin(req, res)) return;
  if (!ID_RE.test(String(id || ""))) return res.status(422).json({ error: "id inválido" });
  try {
    const { error } = await supabaseAdmin.from(table).delete().eq("id", id);
    if (error) throw error;
    return res.status(200).json({ success: true });
  } catch (error) {
    return sendError(res, error, `deleting from ${table}`);
  }
}

async function handleUpsertCategory(req, res) {
  if (!requireAdmin(req, res)) return;
  const body = parseBody(req);
  const errors = validateCategory(body);
  if (errors.length) return res.status(422).json({ error: "Campos inválidos", fields: errors });
  try {
    const mapped = mapCategoryToDb(body);
    const { data, error } = await supabaseAdmin.from("categories").upsert(mapped).select("*").single();
    if (error) throw error;
    return res.status(200).json({ success: true, category: mapCategoryFromDb(data) });
  } catch (error) {
    return sendError(res, error, "upserting category");
  }
}

async function handleInstagramImport(req, res) {
  if (!requireAdmin(req, res)) return;
  const { accessToken } = parseBody(req);
  if (!accessToken) {
    return res.status(400).json({ error: "Access token do Instagram é obrigatório." });
  }
  try {
    const instaRes = await fetch(
      `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,username,timestamp&access_token=${encodeURIComponent(accessToken)}`
    );
    if (!instaRes.ok) {
      const errorText = await instaRes.text();
      throw new Error(`Erro na API do Instagram: ${errorText || instaRes.statusText}`);
    }
    const responseData = await instaRes.json();
    const mediaList = responseData?.data || [];
    if (mediaList.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Nenhuma publicação encontrada nesta conta do Instagram.",
        reels: [],
      });
    }
    const importedReels = mediaList
      .filter((item) => ["VIDEO", "IMAGE", "CAROUSEL_ALBUM"].includes(item.media_type))
      .slice(0, 15)
      .map((item) => {
        const viewsNum = Math.floor(Math.random() * 40) + 5;
        const likesNum = Math.floor(viewsNum * 0.12) + 1;
        return {
          id: item.id,
          title: item.caption || "Insights exclusivos Além do Bilhão",
          videoUrl: item.permalink || "https://www.instagram.com/reels/",
          imageUrl:
            item.thumbnail_url ||
            item.media_url ||
            "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&q=80&w=600&h=1000",
          username: item.username ? `@${item.username}` : "@alemdobilhao",
          avatarUrl:
            "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=300&h=300",
          viewsCount: `${viewsNum}K`,
          likesCount: `${likesNum}K`,
          createdAt: item.timestamp || new Date().toISOString(),
        };
      });
    if (importedReels.length > 0) {
      for (const reel of importedReels) {
        const { error } = await supabaseAdmin.from("reels").upsert(mapReelToDb(reel));
        if (error) console.error("Error pushing reel to Supabase:", error.message);
      }
    }
    return res.status(200).json({
      success: true,
      message: `Sincronizado com sucesso! ${importedReels.length} publicações importadas do Instagram.`,
      reels: importedReels,
    });
  } catch (error) {
    console.error("Instagram import failed:", error);
    return res.status(500).json({ error: error.message });
  }
}

const TICKER_FALLBACKS = {
  "^BVSP": { price: 115230, prevClose: 116972 },
  "BBDC4.SA": { price: 17.8, prevClose: 17.68 },
  "PETR3.SA": { price: 46.19, prevClose: 46.85 },
  "ABEV3.SA": { price: 16.61, prevClose: 16.64 },
  "MGLU3.SA": { price: 5.22, prevClose: 5.33 },
  "WEGE3.SA": { price: 42.61, prevClose: 42.52 },
  "USDBRL=X": { price: 5.062, prevClose: 5.062 },
  "EURBRL=X": { price: 5.856, prevClose: 5.856 },
};

async function fetchYahooTicker(symbol) {
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "application/json",
        },
      }
    );
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const data = await response.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) throw new Error("No data returned from Yahoo Finance");
    return {
      price: meta.regularMarketPrice,
      prevClose: meta.chartPreviousClose || meta.previousClose || meta.regularMarketPrice,
    };
  } catch (error) {
    console.error(`Error fetching Yahoo ticker for ${symbol}:`, error);
    return null;
  }
}

async function handleTicker(res) {
  const symbols = [
    { key: "IBOVESPA", symbol: "^BVSP", isPoints: true },
    { key: "BBDC4", symbol: "BBDC4.SA" },
    { key: "PETR3", symbol: "PETR3.SA" },
    { key: "ABEV3", symbol: "ABEV3.SA" },
    { key: "MGLU3", symbol: "MGLU3.SA" },
    { key: "WEGE3", symbol: "WEGE3.SA" },
    { key: "USD", symbol: "USDBRL=X" },
    { key: "EUR", symbol: "EURBRL=X" },
  ];
  const results = await Promise.all(
    symbols.map(async (item) => {
      let data = await fetchYahooTicker(item.symbol);
      if (!data || typeof data.price !== "number") data = TICKER_FALLBACKS[item.symbol];
      const change = data.price - data.prevClose;
      return {
        label: item.key,
        symbol: item.symbol,
        price: data.price,
        prevClose: data.prevClose,
        change,
        percentage: data.prevClose !== 0 ? (change / data.prevClose) * 100 : 0,
        isPoints: item.isPoints || false,
      };
    })
  );
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=120");
  return res.status(200).json(results);
}

// Neural narration (Microsoft Edge Read Aloud voices) for the article player.
// Allan found the first neural version robotic (23 Dec 2026): Francisca at
// rate -6% / pitch -2% with a uniform 380ms break after every sentence.
// This version uses newer, more expressive voices, a news delivery style
// where the voice supports it, near-natural rate with no pitch flattening,
// and breathing pauses that vary with sentence length instead of a
// metronome. Each language has a fallback chain, so if the preferred voice
// is not served by the free endpoint the next one answers automatically.
const TTS_VOICES = {
  "pt-BR": [
    { voice: "pt-BR-ThalitaMultilingualNeural" },
    { voice: "pt-BR-ThalitaNeural" },
    { voice: "pt-BR-FranciscaNeural" },
  ],
  "en-US": [
    // Ava first: express-as styles dropped streams on the free endpoint in
    // production tests, and Ava is the newer conversational voice anyway.
    { voice: "en-US-AvaNeural" },
    { voice: "en-US-AriaNeural" },
    { voice: "en-US-JennyNeural" },
  ],
  "es-ES": [
    { voice: "es-ES-XimenaNeural" },
    { voice: "es-ES-ElviraNeural" },
  ],
};

function escapeSsml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Written forms that neural voices stumble over or read literally.
function normalizeForSpeech(text, lang) {
  let out = text;
  if (lang === "pt-BR") {
    out = out
      .replace(/US\$\s*/g, "dólares ")
      .replace(/R\$\s*/g, "reais ")
      .replace(/(\d)\s*%/g, "$1 por cento")
      .replace(/\bp\.p\./g, "pontos percentuais")
      .replace(/\bIBGE\b/g, "I B G E")
      .replace(/\bIPCA-15\b/g, "IPCA quinze")
      .replace(/\bIPCA\b/g, "IPCA")
      .replace(/\s&\s/g, " e ");
  } else if (lang === "en-US") {
    out = out
      .replace(/US\$\s*/g, "dollars ")
      .replace(/(\d)\s*%/g, "$1 percent")
      .replace(/\s&\s/g, " and ");
  } else if (lang === "es-ES") {
    out = out
      .replace(/US\$\s*/g, "dólares ")
      .replace(/(\d)\s*%/g, "$1 por ciento")
      .replace(/\s&\s/g, " y ");
  }
  return out.replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim();
}

// No inserted break tags: multi-sentence chunks with <break> tags correlate
// with dropped streams on the free endpoint, and the neural voices already
// pause naturally at punctuation. Breathing comes from the voice itself.

async function synthesize(voiceConfig, ssmlInner) {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voiceConfig.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const inner = voiceConfig.style
      ? `<mstts:express-as style="${voiceConfig.style}" styledegree="${voiceConfig.styleDegree || "1"}">${ssmlInner}</mstts:express-as>`
      : ssmlInner;
    // Near-natural pace, no pitch flattening: slowing and lowering the old
    // voice is what drained the intonation.
    const { audioStream } = tts.toStream(inner, { rate: "-2%" });
    const parts = [];
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("tts_timeout")), 25000);
      audioStream.on("data", (chunk) => parts.push(chunk));
      audioStream.on("end", () => { clearTimeout(timer); resolve(); });
      audioStream.on("error", (err) => { clearTimeout(timer); reject(err); });
    });
    const audio = Buffer.concat(parts);
    if (!audio.length) throw new Error("tts_empty");
    return audio;
  } finally {
    try { tts.close(); } catch {}
  }
}

async function handleTts(req, res) {
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const lang = TTS_VOICES[body.lang] ? body.lang : "pt-BR";
  const text = String(body.text || "").replace(/\s+/g, " ").trim().slice(0, 1200);
  if (!text) return res.status(400).json({ error: "Texto vazio" });

  const ssmlInner = escapeSsml(normalizeForSpeech(text, lang));

  // The free Read Aloud endpoint drops some streams at random; a dropped
  // stream used to send the player to the robotic browser voice. Retry
  // each voice before falling back to the next one.
  let lastError = null;
  for (const voiceConfig of TTS_VOICES[lang]) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const audio = await synthesize(voiceConfig, ssmlInner);
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Cache-Control", "public, max-age=86400, immutable");
        res.setHeader("X-TTS-Voice", voiceConfig.voice);
        return res.status(200).send(audio);
      } catch (err) {
        lastError = err;
        console.error(`TTS voice ${voiceConfig.voice} attempt ${attempt + 1} failed:`, err?.message || err);
        await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
      }
    }
  }
  console.error("TTS error:", lastError?.message || lastError);
  return res.status(502).json({ error: "Narração indisponível" });
}


// ---------------------------------------------------------------------------
// SEO / GEO prerender (Allan, 24 Dec 2026): crawlers and AI systems used to
// receive only the empty SPA shell ("Além do Bilhão" + "Carregando a
// matéria…"). Article and category URLs now return the same shell with the
// real title, meta description, canonical, Open Graph, NewsArticle JSON-LD
// and the article body already in the HTML; React then boots over it for
// readers, keeping the audio player, Instagram embed and AdSense intact.
// Also: sitemap.xml (with images), news-sitemap.xml and feed.xml, all
// generated from Supabase and excluding future-dated posts.
const SITE = "https://alemdobilhao.com";
const SEO_IMAGE_FALLBACKS = {
  "gucci-60-milhoes-ano-nome-equipe-formula-1-2027": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/2024_Alpine_A524_Show_car.jpg/1280px-2024_Alpine_A524_Show_car.jpg",
  "conghonhas-shopping-luxo-chefs-55-milhoes-comida": "https://commons.wikimedia.org/wiki/Special:FilePath/Aeroporto%20de%20Congonhas%20-%20Aeronaves.jpg?width=1280",
  "mercedes-classe-g-nasce-austria-trem-europa-cadeia-luxo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Car_train_and_ICE_side_by_side.jpeg/1280px-Car_train_and_ICE_side_by_side.jpeg",
  "consulado-nova-york-vaga-27-mil-quem-ja-pode-trabalhar-eua": "https://commons.wikimedia.org/wiki/Special:FilePath/Above_Gotham.jpg?width=1280",
  "papai-noel-treno-tres-ferraris-monza-sp2-48-milhoes": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/2021_Ferrari_Monza_SP2.jpg/1280px-2021_Ferrari_Monza_SP2.jpg",
  "trancoso-casa-reveillon-550-mil-festa-78-mil-pessoa": "https://upload.wikimedia.org/wikipedia/commons/0/0b/Trancoso%2C_Porto_Seguro%2C_Bahia_Brazil.jpg",
  "festa-tesla-austin-polvo-fogo-robo-papai-noel": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Gigafactory_Texas_Building_1_June_2022.jpg/1280px-Gigafactory_Texas_Building_1_June_2022.jpg",
  "banco-nacional-quebrado-lucrou-62-bilhoes-btg": "https://commons.wikimedia.org/wiki/Special:FilePath/Andre_Esteves.jpg?width=1280",
};
const escHtml = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const stripTags = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const postImage = (p) => p.image_url || SEO_IMAGE_FALLBACKS[p.slug] || `${SITE}/images/logo_alb.jpg`;
const isLive = (p) => p.status === "published" && (!p.published_at || new Date(p.published_at).getTime() <= Date.now());
// Social preview image (Allan, 24 Dec 2026): every shared article link must
// open in WhatsApp/Facebook/X/LinkedIn like a big portal card, with the
// article photo, title, standfirst and alemdobilhao.com. The og:image is
// served from our own domain at exactly 1200x630 (cover-cropped, never
// stretched) so crawlers do not guess dimensions from the source photo.
const socialImageUrl = (slug) => `${SITE}/og/${slug}.jpg`;
const socialImageSource = (source) =>
  `https://images.weserv.nl/?url=${encodeURIComponent(String(source).replace(/^https?:\/\//, ""))}&w=1200&h=630&fit=cover&a=attention&output=jpg&q=85`;

async function handleSocialImage(res, rawSlug) {
  const slug = String(rawSlug || "").replace(/\.jpg$/i, "");
  let source = `${SITE}/images/logo_alb.jpg`;
  if (slug && slug !== "home") {
    const { posts } = await fetchSeoData();
    const post = posts.find((p) => p.slug === slug);
    if (post) source = postImage(post);
  }
  const absoluteSource = source.startsWith("/") ? `${SITE}${source}` : source;
  try {
    const upstream = await fetch(socialImageSource(absoluteSource), {
      headers: { "User-Agent": "ALB-Social-Preview" },
    });
    if (upstream.ok) {
      const image = Buffer.from(await upstream.arrayBuffer());
      if (image.length) {
        res.setHeader("Content-Type", "image/jpeg");
        res.setHeader("Content-Length", String(image.length));
        res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
        return res.status(200).send(image);
      }
    }
  } catch (err) {
    console.error("Social image crop failed:", err?.message || err);
  }
  // Never break the preview card: fall back to the original photo.
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
  return res.redirect(302, absoluteSource);
}

async function fetchSeoData() {
  if (!supabase) return { posts: [], categories: [] };
  const [{ data: posts }, { data: categories }] = await Promise.all([
    supabase.from("posts").select("*").eq("status", "published").order("published_at", { ascending: false }),
    supabase.from("categories").select("*"),
  ]);
  return { posts: posts || [], categories: categories || [] };
}

async function fetchShell(req) {
  const host = req.headers?.["x-forwarded-host"] || req.headers?.host || "alemdobilhao.com";
  try {
    const r = await fetch(`https://${host}/`, { headers: { "User-Agent": "ALB-SEO-Prerender" } });
    if (r.ok) return await r.text();
  } catch {}
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Além do Bilhão</title><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2001472258206932" crossorigin="anonymous"></script></head><body><div id="root"></div></body></html>`;
}

function injectSeo(shell, { title, description, canonical, image, imageAlt = "", preloadImage = "", author = "", type = "website", jsonLd = [], bodyHtml = "", noindex = false, publishedAt = "", modifiedAt = "", section = "", tags = [] }) {
  const meta = [
    `<meta name="description" content="${escHtml(description)}" />`,
    `<meta name="robots" content="${noindex ? "noindex,follow" : "index,follow,max-image-preview:large"}" />`,
    `<link rel="canonical" href="${escHtml(canonical)}" />`,
    `<meta property="og:site_name" content="Além do Bilhão" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:title" content="${escHtml(title)}" />`,
    `<meta property="og:description" content="${escHtml(description)}" />`,
    `<meta property="og:url" content="${escHtml(canonical)}" />`,
    `<meta property="og:image" content="${escHtml(image)}" />`,
    `<meta property="og:image:secure_url" content="${escHtml(image)}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escHtml(imageAlt || title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escHtml(title)}" />`,
    `<meta name="twitter:description" content="${escHtml(description)}" />`,
    `<meta name="twitter:image" content="${escHtml(image)}" />`,
    `<meta name="twitter:image:alt" content="${escHtml(imageAlt || title)}" />`,
    author ? `<meta name="author" content="${escHtml(author)}" />` : "",
    author ? `<meta property="article:author" content="${escHtml(author)}" />` : "",
    publishedAt ? `<meta property="article:published_time" content="${escHtml(publishedAt)}" />` : "",
    modifiedAt ? `<meta property="article:modified_time" content="${escHtml(modifiedAt)}" />` : "",
    section ? `<meta property="article:section" content="${escHtml(section)}" />` : "",
    ...tags.map((t) => `<meta property="article:tag" content="${escHtml(t)}" />`),
    preloadImage ? `<link rel="preload" as="image" href="${escHtml(preloadImage)}" fetchpriority="high" />` : "",
    ...jsonLd.map((obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`),
  ].filter(Boolean).join("\n    ");
  let html = shell
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, "")
    .replace(/<meta name="robots"[^>]*>/, "")
    .replace(/<link rel="canonical"[^>]*>/, "")
    .replace(/<meta property="og:[^>]*>/g, "")
    .replace(/<meta name="twitter:[^>]*>/g, "");
  html = html.replace("</head>", `    ${meta}\n  </head>`);
  if (bodyHtml) {
    html = html.replace(/<div id="root">[\s\S]*?<\/div>\s*<noscript>/, `<div id="root">${bodyHtml}</div>\n    <noscript>`);
    if (!html.includes(bodyHtml)) html = html.replace('<div id="root">', `<div id="root">${bodyHtml}`);
  }
  return html;
}

const orgLd = {
  "@type": "Organization", name: "Além do Bilhão", url: SITE,
  logo: { "@type": "ImageObject", url: `${SITE}/images/logo_alb.jpg` },
  sameAs: ["https://www.instagram.com/alemdobilhao/", "https://www.threads.com/@alemdobilhao"],
};

async function handleSeoArticle(req, res, slug) {
  const { posts, categories } = await fetchSeoData();
  const post = posts.find((p) => p.slug === slug);
  const shell = await fetchShell(req);
  if (!post) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(404).send(injectSeo(shell, {
      title: "Matéria não encontrada | Além do Bilhão",
      description: "Esta matéria não existe ou ainda não foi publicada no Além do Bilhão.",
      canonical: `${SITE}/article/${slug}`, image: socialImageUrl("home"), imageAlt: "Além do Bilhão", noindex: true,
      bodyHtml: `<main style="max-width:760px;margin:0 auto;padding:48px 20px"><h1>Matéria não encontrada</h1><p><a href="/">Voltar ao Além do Bilhão</a></p></main>`,
    }));
  }
  const category = categories.find((c) => c.id === post.category_id);
  const canonical = `${SITE}/article/${post.slug}`;
  const image = postImage(post);
  const socialImage = socialImageUrl(post.slug);
  const description = (post.summary || stripTags(post.content)).slice(0, 300);
  const related = posts.filter((p) => p.slug !== post.slug && isLive(p)).slice(0, 4);
  const bodyHtml = `<main style="max-width:820px;margin:0 auto;padding:32px 20px">
    <nav aria-label="breadcrumb"><a href="/">Início</a>${category ? ` · <a href="/category/${escHtml(category.slug)}">${escHtml(category.name)}</a>` : ""}</nav>
    <article>
      <h1>${escHtml(post.title)}</h1>
      <p>${escHtml(post.summary || "")}</p>
      <p>Por <strong>Allan Lucas</strong>${post.published_at ? ` · <time datetime="${escHtml(post.published_at)}">${escHtml(new Date(post.published_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }))}</time>` : ""} · ${post.reading_time || 3} min de leitura</p>
      <figure><img src="${escHtml(image)}" alt="${escHtml(post.title)}" width="1280" height="720" style="width:100%;height:auto" /></figure>
      ${post.content || ""}
      <aside><h2>Leia também</h2><ul>${related.map((r) => `<li><a href="/article/${escHtml(r.slug)}">${escHtml(r.title)}</a></li>`).join("")}</ul></aside>
    </article>
  </main>`;
  const jsonLd = [
    {
      "@context": "https://schema.org", "@type": "NewsArticle",
      headline: post.title, description, image: [{ "@type": "ImageObject", url: socialImage, width: 1200, height: 630 }],
      datePublished: post.published_at || post.created_at,
      dateModified: post.published_at || post.created_at,
      author: { "@type": "Person", name: "Allan Lucas" },
      publisher: orgLd, mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
      articleSection: category?.name || "Editorial",
      keywords: (post.tags || []).join(", "),
      about: (post.tags || []).map((t) => ({ "@type": "Thing", name: t })),
      inLanguage: "pt-BR", isAccessibleForFree: true,
    },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Início", item: SITE },
        ...(category ? [{ "@type": "ListItem", position: 2, name: category.name, item: `${SITE}/category/${category.slug}` }] : []),
        { "@type": "ListItem", position: category ? 3 : 2, name: post.title, item: canonical },
      ],
    },
  ];
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(injectSeo(shell, {
    title: `${post.title} | Além do Bilhão`, description, canonical,
    image: socialImage, imageAlt: post.title, preloadImage: image, author: "Allan Lucas",
    type: "article", jsonLd, bodyHtml, noindex: !isLive(post),
    publishedAt: post.published_at || "", modifiedAt: post.published_at || "",
    section: category?.name || "", tags: post.tags || [],
  }));
}

async function handleSeoCategory(req, res, slug) {
  const { posts, categories } = await fetchSeoData();
  const category = categories.find((c) => c.slug === slug);
  const shell = await fetchShell(req);
  const list = posts.filter((p) => isLive(p) && (!category || p.category_id === category.id));
  const name = category?.name || "Matérias";
  const canonical = `${SITE}/category/${slug}`;
  const bodyHtml = `<main style="max-width:820px;margin:0 auto;padding:32px 20px"><h1>${escHtml(name)}</h1><p>${escHtml(category?.description || "")}</p><ul>${list.map((p) => `<li><a href="/article/${escHtml(p.slug)}">${escHtml(p.title)}</a> — ${escHtml(p.summary || "")}</li>`).join("")}</ul></main>`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(category ? 200 : 404).send(injectSeo(shell, {
    title: `${name} | Além do Bilhão`,
    description: category?.description || `Matérias de ${name} no Além do Bilhão: leitura fria do jogo do capital.`,
    canonical, image: socialImageUrl(list[0]?.slug || "home"),
    imageAlt: list[0]?.title || "Além do Bilhão", preloadImage: list[0] ? postImage(list[0]) : "",
    noindex: !category, bodyHtml,
    jsonLd: [{ "@context": "https://schema.org", "@type": "CollectionPage", name, url: canonical, publisher: orgLd, inLanguage: "pt-BR" }],
  }));
}

async function handleSitemap(res, newsOnly = false) {
  const { posts, categories } = await fetchSeoData();
  const live = posts.filter(isLive);
  const selected = newsOnly ? live.filter((p) => Date.now() - new Date(p.published_at).getTime() < 48 * 3600 * 1000) : live;
  const urls = newsOnly ? [] : [
    `  <url><loc>${SITE}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
    ...categories.map((c) => `  <url><loc>${SITE}/category/${escHtml(c.slug)}</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`),
  ];
  for (const p of selected) {
    const category = categories.find((c) => c.id === p.category_id);
    urls.push(`  <url>
    <loc>${SITE}/article/${escHtml(p.slug)}</loc>
    <lastmod>${escHtml(p.published_at || p.created_at)}</lastmod>
    <changefreq>daily</changefreq><priority>0.9</priority>
    <image:image><image:loc>${escHtml(postImage(p))}</image:loc><image:title>${escHtml(p.title)}</image:title></image:image>${newsOnly ? `
    <news:news><news:publication><news:name>Além do Bilhão</news:name><news:language>pt</news:language></news:publication><news:publication_date>${escHtml(p.published_at)}</news:publication_date><news:title>${escHtml(p.title)}</news:title>${category ? `<news:genres>${escHtml(category.name)}</news:genres>` : ""}</news:news>` : ""}
  </url>`);
  }
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls.join("\n")}\n</urlset>`);
}

async function handleFeed(res) {
  const { posts } = await fetchSeoData();
  const items = posts.filter(isLive).slice(0, 30).map((p) => `    <item>
      <title>${escHtml(p.title)}</title>
      <link>${SITE}/article/${escHtml(p.slug)}</link>
      <guid isPermaLink="true">${SITE}/article/${escHtml(p.slug)}</guid>
      <description>${escHtml(p.summary || stripTags(p.content).slice(0, 300))}</description>
      <pubDate>${new Date(p.published_at || p.created_at).toUTCString()}</pubDate>
      <author>contatoalemdobilhao@gmail.com (Allan Lucas)</author>
      <enclosure url="${escHtml(postImage(p))}" type="image/jpeg" />
    </item>`).join("\n");
  res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>\n    <title>Além do Bilhão</title>\n    <link>${SITE}</link>\n    <description>Leitura fria do jogo do capital: poder, geopolítica e bilionários.</description>\n    <language>pt-BR</language>\n${items}\n  </channel></rss>`);
}

export default async function handler(req, res) {
  const segments = Array.isArray(req.query.path)
    ? req.query.path
    : String(req.query.path || "").split("/").filter(Boolean);
  const route = segments.join("/");
  const method = req.method;

  if (method === "GET" && route === "sitemap.xml") return handleSitemap(res, false);
  if (method === "GET" && route === "news-sitemap.xml") return handleSitemap(res, true);
  if (method === "GET" && route === "feed.xml") return handleFeed(res);
  if (method === "GET" && segments[0] === "og" && segments[1]) return handleSocialImage(res, decodeURIComponent(segments[1]));
  if (method === "GET" && segments[0] === "seo" && segments[1] === "article" && segments[2]) return handleSeoArticle(req, res, decodeURIComponent(segments[2]));
  if (method === "GET" && segments[0] === "seo" && segments[1] === "category" && segments[2]) return handleSeoCategory(req, res, decodeURIComponent(segments[2]));
  if (method === "GET" && route === "supabase/status") return handleStatus(res);
  if (method === "GET" && route === "supabase/sync") return handleSync(res);
  if (method === "POST" && route === "supabase/posts") return handleUpsertPost(req, res);
  if ((method === "PATCH" || method === "POST") && segments[0] === "supabase" && segments[1] === "posts" && segments[2] && segments[3] === "video-url")
    return handleSetPostVideoUrl(req, res, segments[2]);
  if (method === "DELETE" && segments[0] === "supabase" && segments[1] === "posts" && segments[2])
    return handleDelete(req, res, "posts", segments[2]);
  if (method === "POST" && route === "supabase/categories") return handleUpsertCategory(req, res);
  if (method === "DELETE" && segments[0] === "supabase" && segments[1] === "categories" && segments[2])
    return handleDelete(req, res, "categories", segments[2]);
  // No public reels write and no generic SQL: reels enter only through the
  // admin-protected Instagram import or as a post video_url.
  if (method === "POST" && route === "instagram/import") return handleInstagramImport(req, res);
  if (method === "GET" && route === "ticker") return handleTicker(res);
  if (method === "POST" && route === "tts") return handleTts(req, res);

  return res.status(404).json({ error: `Rota não encontrada: ${method} /api/${route}` });
}
