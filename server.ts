import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

// Initialize Supabase Client securely on the server-side
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";

let supabase: any = null;
if (supabaseUrl && supabaseAnonKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log("Supabase Client initialized successfully on Server.");
  } catch (err) {
    console.error("Failed to initialize Supabase Client:", err);
  }
} else {
  console.log("Supabase is unconfigured. Running in Local Storage Fallback mode.");
}

// Relational DB field converters (snake_case database columns to camelCase typescript fields)
function mapPostToDb(p: any) {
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
    is_exclusive: p.isExclusive || false
  };
}

function mapPostFromDb(p: any) {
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
    isExclusive: p.is_exclusive || false
  };
}

function mapCategoryToDb(c: any) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description || ""
  };
}

function mapCategoryFromDb(c: any) {
  return {
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description || ""
  };
}

function mapReelToDb(r: any) {
  return {
    id: r.id,
    title: r.title,
    video_url: r.videoUrl || "",
    image_url: r.imageUrl || "",
    username: r.username || "@alemdobilhao",
    avatar_url: r.avatarUrl || "",
    views_count: r.viewsCount || "10K",
    likes_count: r.likesCount || "",
    created_at: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString()
  };
}

function mapReelFromDb(r: any) {
  return {
    id: r.id,
    title: r.title,
    videoUrl: r.video_url || "",
    imageUrl: r.image_url || "",
    username: r.username || "@alemdobilhao",
    avatarUrl: r.avatar_url || "",
    viewsCount: r.views_count || "10K",
    likesCount: r.likes_count || "",
    createdAt: r.created_at || ""
  };
}

function handleSupabaseError(error: any, res: any, context: string) {
  const isFetchFailed = error.message?.includes("fetch failed") || error.message?.includes("ENOTFOUND") || error.code === 'ENOTFOUND';
  if (isFetchFailed) {
    console.log(`Supabase offline during ${context} (fetch failed). Operating in local storage mode.`);
    return res.json({ success: true, offline: true, message: "Supabase offline, saved to local storage" });
  }
  console.error(`Error ${context}:`, error);
  return res.status(500).json({ error: error.message });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Add JSON Body Parser middleware to accept payload requests
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // --- SUPABASE API INTEGRATION ENDPOINTS ---

  // Check Connection status and return schema/connection diagnostics
  app.get("/api/supabase/status", async (req, res) => {
    if (!supabaseUrl || !supabaseAnonKey) {
      return res.json({
        status: "unconfigured",
        message: "As variáveis de ambiente SUPABASE_URL e SUPABASE_ANON_KEY não foram preenchidas nas configurações do AI Studio."
      });
    }

    try {
      // Test queries to check table availability
      const results: Record<string, string> = {
        posts: "not_found",
        categories: "not_found",
        reels: "not_found"
      };

      // Check posts
      const { error: postErr } = await supabase.from('posts').select('id').limit(1);
      if (!postErr) results.posts = "ok";
      else if (postErr.code !== 'PGRST116' && !postErr.message.includes('does not exist')) {
        results.posts = "error: " + postErr.message;
      }

      // Check categories
      const { error: catErr } = await supabase.from('categories').select('id').limit(1);
      if (!catErr) results.categories = "ok";
      else if (catErr.code !== 'PGRST116' && !catErr.message.includes('does not exist')) {
        results.categories = "error: " + catErr.message;
      }

      // Check reels
      const { error: reelErr } = await supabase.from('reels').select('id').limit(1);
      if (!reelErr) results.reels = "ok";
      else if (reelErr.code !== 'PGRST116' && !reelErr.message.includes('does not exist')) {
        results.reels = "error: " + reelErr.message;
      }

      const needsSchema = results.posts === "not_found" || results.categories === "not_found" || results.reels === "not_found";

      return res.json({
        status: needsSchema ? "needs_schema" : "connected",
        url: supabaseUrl,
        tables: results,
        message: needsSchema 
          ? "Supabase conectado, mas as tabelas ainda não foram criadas. Clique no botão de Configuração para ver o script SQL necessário."
          : "Supabase conectado com sucesso e integrado ao banco de dados local!"
      });
    } catch (error: any) {
      return res.json({
        status: "error",
        message: "Erro ao tentar conectar ao Supabase: " + error.message
      });
    }
  });

  // Pull all data from Supabase to sync local storage on application mount
  app.get("/api/supabase/sync", async (req, res) => {
    if (!supabase) {
      return res.json({ status: "unconfigured", posts: [], categories: [], reels: [] });
    }

    try {
      const { data: categories, error: catError } = await supabase.from('categories').select('*');
      if (catError) throw catError;

      const { data: posts, error: postError } = await supabase.from('posts').select('*');
      if (postError) throw postError;

      const { data: reels, error: reelError } = await supabase.from('reels').select('*');
      if (reelError) {
        // Fallback for older databases if reels table is absent
        console.log("Reels table not found, ignoring reels sync");
      }

      res.json({
        status: "connected",
        posts: (posts || []).map(mapPostFromDb),
        categories: (categories || []).map(mapCategoryFromDb),
        reels: (reels || []).map(mapReelFromDb)
      });
    } catch (error: any) {
      const isFetchFailed = error.message?.includes("fetch failed");
      if (isFetchFailed) {
        console.log("Supabase connection unavailable (fetch failed). Operating in local storage mode.");
      } else {
        console.log("Supabase sync issue (tables might be missing):", error.message);
      }
      res.json({
        status: "needs_schema",
        message: error.message,
        posts: [],
        categories: [],
        reels: []
      });
    }
  });

  // Save/Update Post
  app.post("/api/supabase/posts", async (req, res) => {
    if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
    try {
      const post = req.body;
      const mapped = mapPostToDb(post);

      // Auto-upsert category if it is referenced but might be missing from the DB to prevent foreign key errors
      if (mapped.category_id) {
        const catId = mapped.category_id;
        const defaultCats: Record<string, { name: string, slug: string, description: string }> = {
          'cat_1': { name: 'Negócios', slug: 'negocios', description: 'Estratégias corporativas, fusões e aquisições, governança e histórias de sucesso empresarial.' },
          'cat_2': { name: 'Mercado', slug: 'mercado', description: 'Cobertura em tempo real de bolsas globais, commodities, inflação e políticas macroeconômicas.' },
          'cat_3': { name: 'Investimentos', slug: 'investimentos', description: 'Análises de ativos, fundos imobiliários, renda variável, renda fixa e alocações patrimoniais.' },
          'cat_4': { name: 'Tecnologia', slug: 'tecnologia', description: 'O impacto de inteligência artificial, semicondutores, cibersegurança e infraestruturas digitais.' },
          'cat_5': { name: 'Startups', slug: 'startups', description: 'Venture Capital, rodadas de investimento (Série A/B/C) e novos modelos disruptivos de negócios.' },
          'cat_6': { name: 'Liderança', slug: 'lideranca', description: 'Conselhos de administração, coaching executivo, metodologias de gestão e perfis de grandes CEOs.' }
        };

        const { data: catExists } = await supabase.from('categories').select('id').eq('id', catId).maybeSingle();
        if (!catExists) {
          const info = defaultCats[catId] || { name: 'Geral', slug: 'geral', description: 'Categoria geral' };
          await supabase.from('categories').upsert({
            id: catId,
            name: info.name,
            slug: info.slug,
            description: info.description
          });
        }
      }

      const { error } = await supabase.from('posts').upsert(mapped);
      if (error) throw error;
      res.json({ success: true, post: mapPostFromDb(mapped) });
    } catch (error: any) {
      return handleSupabaseError(error, res, "upserting post to Supabase");
    }
  });

  // Delete Post
  app.delete("/api/supabase/posts/:id", async (req, res) => {
    if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
    try {
      const { id } = req.params;
      const { error } = await supabase.from('posts').delete().eq('id', id);
      if (error) throw error;
      res.json({ success: true });
    } catch (error: any) {
      return handleSupabaseError(error, res, "deleting post from Supabase");
    }
  });

  // Save/Update Category
  app.post("/api/supabase/categories", async (req, res) => {
    if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
    try {
      const category = req.body;
      const mapped = mapCategoryToDb(category);
      const { error } = await supabase.from('categories').upsert(mapped);
      if (error) throw error;
      res.json({ success: true, category: mapCategoryFromDb(mapped) });
    } catch (error: any) {
      return handleSupabaseError(error, res, "upserting category to Supabase");
    }
  });

  // Delete Category
  app.delete("/api/supabase/categories/:id", async (req, res) => {
    if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
    try {
      const { id } = req.params;
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;
      res.json({ success: true });
    } catch (error: any) {
      return handleSupabaseError(error, res, "deleting category from Supabase");
    }
  });

  // Save/Update Instagram Reel
  app.post("/api/supabase/reels", async (req, res) => {
    if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
    try {
      const reel = req.body;
      const mapped = mapReelToDb(reel);
      const { error } = await supabase.from('reels').upsert(mapped);
      if (error) throw error;
      res.json({ success: true, reel: mapReelFromDb(mapped) });
    } catch (error: any) {
      return handleSupabaseError(error, res, "upserting reel to Supabase");
    }
  });

  // Delete Instagram Reel
  app.delete("/api/supabase/reels/:id", async (req, res) => {
    if (!supabase) return res.status(400).json({ error: "Supabase unconfigured" });
    try {
      const { id } = req.params;
      const { error } = await supabase.from('reels').delete().eq('id', id);
      if (error) throw error;
      res.json({ success: true });
    } catch (error: any) {
      return handleSupabaseError(error, res, "deleting reel from Supabase");
    }
  });

  // Import Reels directly from Instagram Graph API using an Access Token
  app.post("/api/instagram/import", async (req, res) => {
    const { accessToken } = req.body;
    if (!accessToken) {
      return res.status(400).json({ error: "Access token do Instagram é obrigatório." });
    }

    try {
      console.log("Fetching media from Instagram Graph API...");
      const instaRes = await fetch(
        `https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,username,timestamp&access_token=${accessToken}`
      );

      if (!instaRes.ok) {
        const errorText = await instaRes.text();
        console.error("Instagram API returned an error:", errorText);
        throw new Error(`Erro na API do Instagram: ${errorText || instaRes.statusText}`);
      }

      const responseData = await instaRes.json() as any;
      const mediaList = responseData?.data || [];
      
      if (mediaList.length === 0) {
        return res.json({ success: true, message: "Nenhuma publicação encontrada nesta conta do Instagram.", reels: [] });
      }

      // Convert and map fetched media to our InstagramReel structure
      const importedReels = mediaList
        .filter((item: any) => item.media_type === "VIDEO" || item.media_type === "IMAGE" || item.media_type === "CAROUSEL_ALBUM")
        .slice(0, 15) // limit to top 15 reels
        .map((item: any, index: number) => {
          // Generate simulated stats to match high-quality visuals
          const viewsNum = Math.floor(Math.random() * 40) + 5; // 5k to 45k
          const likesNum = Math.floor(viewsNum * 0.12) + 1; // 12% like ratio
          
          return {
            id: item.id,
            title: item.caption || "Insights exclusivos Além do Bilhão",
            videoUrl: item.permalink || "https://www.instagram.com/reels/",
            imageUrl: item.thumbnail_url || item.media_url || "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&q=80&w=600&h=1000",
            username: item.username ? `@${item.username}` : "@alemdobilhao",
            avatarUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80&w=300&h=300", // Technology/Aesthetic abstract profile image
            viewsCount: `${viewsNum}K`,
            likesCount: `${likesNum}K`,
            createdAt: item.timestamp || new Date().toISOString()
          };
        });

      // If Supabase is active, push these imported reels straight into Supabase database as well!
      if (supabase && importedReels.length > 0) {
        console.log("Upserting imported reels to Supabase cloud...");
        for (const reel of importedReels) {
          try {
            const mapped = mapReelToDb(reel);
            const { error } = await supabase.from('reels').upsert(mapped);
            if (error) console.error("Error pushing reel to Supabase:", error.message);
          } catch (err) {
            console.error("Failed to upsert reel during import sync:", err);
          }
        }
      }

      return res.json({
        success: true,
        message: `Sincronizado com sucesso! ${importedReels.length} publicações importadas do Instagram.`,
        reels: importedReels
      });
    } catch (error: any) {
      console.error("Instagram import failed:", error);
      return res.status(500).json({ error: error.message });
    }
  });

  // HG Fallbacks to match the user's attachment exactly if API is closed/fails

  const fallbacks: Record<string, { price: number, prevClose: number }> = {
    '^BVSP': { price: 115230, prevClose: 116972 }, // -1.49% approx
    'BBDC4.SA': { price: 17.80, prevClose: 17.68 }, // +0.68%
    'PETR3.SA': { price: 46.19, prevClose: 46.85 }, // -1.41%
    'ABEV3.SA': { price: 16.61, prevClose: 16.64 }, // -0.18%
    'MGLU3.SA': { price: 5.22, prevClose: 5.33 }, // -2.06%
    'WEGE3.SA': { price: 42.61, prevClose: 42.52 }, // +0.21%
    'USDBRL=X': { price: 5.062, prevClose: 5.062 }, // 0.00%
    'EURBRL=X': { price: 5.856, prevClose: 5.856 }, // 0.00%
  };

  async function fetchYahooTicker(symbol: string) {
    try {
      const response = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json'
          }
        }
      );
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json() as any;
      const result = data?.chart?.result?.[0];
      if (!result) throw new Error("No data returned from Yahoo Finance");
      
      const meta = result.meta;
      const price = meta.regularMarketPrice;
      const prevClose = meta.chartPreviousClose || meta.previousClose || price;
      
      return {
        price,
        prevClose,
      };
    } catch (error) {
      console.error(`Error fetching Yahoo ticker for ${symbol}:`, error);
      return null;
    }
  }

  let lastFetchTime = 0;
  let cachedData: any = null;
  const CACHE_DURATION_MS = 60 * 1000; // 1 minute Cache

  // Endpoint for tickers
  app.get("/api/ticker", async (req, res) => {
    const now = Date.now();
    if (cachedData && (now - lastFetchTime < CACHE_DURATION_MS)) {
      return res.json(cachedData);
    }

    try {
      const symbols = [
        { key: 'IBOVESPA', symbol: '^BVSP', isPoints: true },
        { key: 'BBDC4', symbol: 'BBDC4.SA' },
        { key: 'PETR3', symbol: 'PETR3.SA' },
        { key: 'ABEV3', symbol: 'ABEV3.SA' },
        { key: 'MGLU3', symbol: 'MGLU3.SA' },
        { key: 'WEGE3', symbol: 'WEGE3.SA' },
        { key: 'USD', symbol: 'USDBRL=X' },
        { key: 'EUR', symbol: 'EURBRL=X' },
      ];

      const results = await Promise.all(
        symbols.map(async (item) => {
          let data = await fetchYahooTicker(item.symbol);
          if (!data || typeof data.price !== 'number') {
            data = fallbacks[item.symbol];
          }
          
          const price = data.price;
          const prevClose = data.prevClose;
          const change = price - prevClose;
          const percentage = prevClose !== 0 ? (change / prevClose) * 100 : 0;

          return {
            label: item.key,
            symbol: item.symbol,
            price,
            prevClose,
            change,
            percentage,
            isPoints: item.isPoints || false,
          };
        })
      );

      cachedData = results;
      lastFetchTime = now;
      res.json(results);
    } catch (error) {
      console.error("Error in ticker API, sending fallbacks:", error);
      // Return beautiful fallbacks formatted nicely
      const results = [
        { label: 'IBOVESPA', price: 115230, percentage: -1.49, isPoints: true },
        { label: 'BBDC4', price: 17.80, percentage: 0.68 },
        { label: 'PETR3', price: 46.19, percentage: -1.41 },
        { label: 'ABEV3', price: 16.61, percentage: -0.18 },
        { label: 'MGLU3', price: 5.22, percentage: -2.06 },
        { label: 'WEGE3', price: 42.61, percentage: 0.21 },
        { label: 'USD', price: 5.062, percentage: 0.00 },
        { label: 'EUR', price: 5.856, percentage: 0.00 },
      ];
      res.json(results);
    }
  });

  // Serve static images directory
  app.use('/images', express.static(path.join(process.cwd(), 'public', 'images')));

  // Route /favicon.ico to the logo
  app.get('/favicon.ico', (req, res) => {
    res.sendFile(path.join(process.cwd(), 'public', 'images', 'logo_alb_preto.jpg'));
  });

  // Serve static assets or mount Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
