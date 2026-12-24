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

// Brand logo (Allan, 24 Dec 2026): black "Além do bilhão" on white, replacing
// the yellow logo on the black strip. Served as a real JPEG from
// /images/logo_alb_preto.jpg (rewrite in vercel.json) so the header, footer,
// admin, favicon, article fallback and social preview all use the same file.
const LOGO_JPEG_BASE64 =
  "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";
const LOGO_JPEG = Buffer.from(LOGO_JPEG_BASE64, "base64");
function handleLogo(res) {
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Content-Length", String(LOGO_JPEG.length));
  res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400");
  return res.status(200).send(LOGO_JPEG);
}

const escHtml = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const stripTags = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const postImage = (p) => p.image_url || SEO_IMAGE_FALLBACKS[p.slug] || `${SITE}/images/logo_alb_preto.jpg`;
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
  let source = `${SITE}/images/logo_alb_preto.jpg`;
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
  logo: { "@type": "ImageObject", url: `${SITE}/images/logo_alb_preto.jpg` },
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

  if (method === "GET" && route === "images/logo_alb_preto.jpg") return handleLogo(res);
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
