// Vercel serverless version of the Express API in server.ts.
// The production deploy is a static Vite SPA, so server.ts never runs there.
// This catch-all function restores every /api/* endpoint the frontend calls:
//   GET    /api/supabase/status
//   GET    /api/supabase/sync
//   POST   /api/supabase/posts            DELETE /api/supabase/posts/:id
//   POST   /api/supabase/categories       DELETE /api/supabase/categories/:id
//   POST   /api/supabase/reels            DELETE /api/supabase/reels/:id
//   POST   /api/instagram/import
//   GET    /api/ticker
import { createClient } from "@supabase/supabase-js";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey =
  process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

let supabase = null;
if (supabaseUrl && supabaseAnonKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
  } catch (err) {
    console.error("Failed to initialize Supabase Client:", err);
  }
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
    console.log(`Supabase offline during ${context}. Operating in local storage mode.`);
    return res.status(200).json({ success: true, offline: true, message: "Supabase offline, saved to local storage" });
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
  if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
  try {
    const mapped = mapPostToDb(req.body || {});
    if (mapped.category_id) {
      const { data: catExists } = await supabase
        .from("categories")
        .select("id")
        .eq("id", mapped.category_id)
        .maybeSingle();
      if (!catExists) {
        const info = DEFAULT_CATEGORIES[mapped.category_id] || {
          name: "Geral",
          slug: "geral",
          description: "Categoria geral",
        };
        await supabase.from("categories").upsert({ id: mapped.category_id, ...info });
      }
    }
    const { error } = await supabase.from("posts").upsert(mapped);
    if (error) throw error;
    return res.status(200).json({ success: true, post: mapPostFromDb(mapped) });
  } catch (error) {
    return sendError(res, error, "upserting post to Supabase");
  }
}

async function handleDelete(res, table, id) {
  if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
  try {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) throw error;
    return res.status(200).json({ success: true });
  } catch (error) {
    return sendError(res, error, `deleting from ${table}`);
  }
}

async function handleUpsertSimple(req, res, table, mapToDb, mapFromDb, key) {
  if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
  try {
    const mapped = mapToDb(req.body || {});
    const { error } = await supabase.from(table).upsert(mapped);
    if (error) throw error;
    return res.status(200).json({ success: true, [key]: mapFromDb(mapped) });
  } catch (error) {
    return sendError(res, error, `upserting into ${table}`);
  }
}

async function handleInstagramImport(req, res) {
  const { accessToken } = req.body || {};
  if (!accessToken) {
    return res.status(400).json({ error: "Access token do Instagram é obrigatório." });
  }
  try {
    const instaRes = await fetch(
      `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,username,timestamp&access_token=${accessToken}`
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
    if (supabase && importedReels.length > 0) {
      for (const reel of importedReels) {
        const { error } = await supabase.from("reels").upsert(mapReelToDb(reel));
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
    { voice: "en-US-AriaNeural", style: "newscast-casual", styleDegree: "0.85" },
    { voice: "en-US-JennyNeural", style: "newscast", styleDegree: "0.8" },
    { voice: "en-US-AvaNeural" },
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

// Breathing pauses: longer after long sentences and questions, short after
// semicolons and colons. Uniform breaks are what made it sound robotic.
function addBreathingPauses(escaped) {
  return escaped
    .replace(/([;])\s+/g, '$1 <break time="170ms"/> ')
    .replace(/([:])\s+(?=[A-ZÀ-Ú0-9"“])/g, '$1 <break time="190ms"/> ')
    .replace(/([^.!?…]{90,})([.!?…])\s+/g, '$1$2 <break time="430ms"/> ')
    .replace(/([.!…])\s+/g, '$1 <break time="300ms"/> ')
    .replace(/([?])\s+/g, '$1 <break time="380ms"/> ');
}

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

  const ssmlInner = addBreathingPauses(escapeSsml(normalizeForSpeech(text, lang)));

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

export default async function handler(req, res) {
  const segments = Array.isArray(req.query.path)
    ? req.query.path
    : String(req.query.path || "").split("/").filter(Boolean);
  const route = segments.join("/");
  const method = req.method;

  if (method === "GET" && route === "supabase/status") return handleStatus(res);
  if (method === "GET" && route === "supabase/sync") return handleSync(res);
  if (method === "POST" && route === "supabase/posts") return handleUpsertPost(req, res);
  if (method === "DELETE" && segments[0] === "supabase" && segments[1] === "posts" && segments[2])
    return handleDelete(res, "posts", segments[2]);
  if (method === "POST" && route === "supabase/categories")
    return handleUpsertSimple(req, res, "categories", mapCategoryToDb, mapCategoryFromDb, "category");
  if (method === "DELETE" && segments[0] === "supabase" && segments[1] === "categories" && segments[2])
    return handleDelete(res, "categories", segments[2]);
  if (method === "POST" && route === "supabase/reels")
    return handleUpsertSimple(req, res, "reels", mapReelToDb, mapReelFromDb, "reel");
  if (method === "DELETE" && segments[0] === "supabase" && segments[1] === "reels" && segments[2])
    return handleDelete(res, "reels", segments[2]);
  if (method === "POST" && route === "instagram/import") return handleInstagramImport(req, res);
  if (method === "GET" && route === "ticker") return handleTicker(res);
  if (method === "POST" && route === "tts") return handleTts(req, res);

  return res.status(404).json({ error: `Rota não encontrada: ${method} /api/${route}` });
}
