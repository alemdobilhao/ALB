# Crawl logs leves, sem IP bruto

Estado em 26 de dezembro de 2026.

## O que ja esta no ar

`api/index.js` registra uma linha JSON no log da funcao da Vercel por visita
de crawler conhecido (Googlebot, Bingbot, GPTBot, ClaudeBot, PerplexityBot,
CCBot, Bytespider, Applebot, DuckDuckBot, Yandexbot, Baiduspider, Meta,
Twitterbot, LinkedInBot, WhatsApp e Telegram):

```json
{"event":"crawl","bot":"googlebot","method":"GET","route":"seo/article/<slug>","status":200,"at":"<iso>"}
```

Sem IP, nem bruto nem com hash. Sem user-agent completo, sem query string,
sem cookie, sem referrer. A rota e a interna da API (`seo/article/...`,
`seo/hub/...`, `sitemap.xml`), suficiente para responder: o crawler esta
chegando em materia, hub, indice e sitemap, e com que status.

Leitura: painel da Vercel, Logs, filtro `event":"crawl`. Nenhum endpoint
publico novo foi criado para isso.

O analytics de leitor (`POST /api/analytics/view`) continua separado e
continua descartando bot; crawler nao vira pageview.

## Passo seguinte, se Allan aprovar: agregado diario

Log de funcao e volatil e nao agrega. Se a pergunta virar serie historica
("o GPTBot passou esta semana?"), o desenho seguro e agregado, nunca linha
por visita:

- Tabela `alb_crawl_daily(day date, bot text, route_kind text, status int,
  hits int, primary key (day, bot, route_kind, status))`, onde `route_kind`
  e so o tipo (`article`, `hub`, `hubs`, `category`, `home`, `sitemap`,
  `indice`, `other`), sem slug e sem IP.
- RPC `log_crawl(p_bot, p_route_kind, p_status)` security-definer, no mesmo
  padrao da `log_pageview`: incrementa o contador do dia, sem abrir escrita
  publica na tabela.
- A funcao chama a RPC so para crawler conhecido, com amostragem se o volume
  crescer; falha da RPC nunca quebra a resposta ao crawler.
- Leitura somente admin: `GET /api/admin/crawl-logs?days=30` atras do mesmo
  `requireAdmin` (token administrativo + chave secreta no servidor), sem
  rota publica e sem dado pessoal para vazar.
- Retencao: apagar agregados com mais de 180 dias.

Nada disso foi criado ainda: exige SQL no Supabase, que e passo do Allan ou
com aprovacao expressa dele. O log leve acima ja responde a pergunta de hoje.
