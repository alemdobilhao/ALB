# UTM padrão e eventos GA4 — Além do Bilhão

Propriedade GA4 `G-XHXGGKVP0R` (conta oficial contatoalemdobilhao@gmail.com).
Consent Mode v2 desde 28 dez 2026: a tag carrega para todo leitor não-admin
com `analytics_storage` negado por padrão (ping anônimo sem cookie) e só
grava cookie após o aceite no banner. Aparelho admin (`?alb_admin=1`,
usuário logado no painel ou rota `/admin*`) nunca é medido e não vê banner.
Escolha reabrível em "Preferências de cookies" no rodapé.
Implementação: `src/lib/analytics.ts` (app) e `public/alb-ga4.js`
(páginas estáticas: newsletter, privacidade, sobre, índice e institucionais).

## Regras de contagem (anti-duplicação)

- `page_view` é manual e único: config com `send_page_view:false`.
- Mesmo caminho consecutivo nunca conta duas vezes (StrictMode, re-render,
  aceite do banner depois do ping denied da chegada). Voltar ao caminho
  depois de outra página conta de novo.
- `page_location` leva só as UTM de chegada (nunca `alb_admin` nem outra
  query). UTM da sessão fica em `sessionStorage` e acompanha os eventos
  como parâmetros `utm_source/medium/campaign/content/term`.
- DebugView: abrir em perfil limpo (não-admin) com `?ga_debug=1`.

## Enhanced Measurement (configuração no painel, conta oficial)

Desligar para não duplicar o que o código já mede com nome próprio:

- Page views / "page changes based on browser history events": DESLIGADO
  (page_view manual do SPA).
- Scrolls: DESLIGADO (evento próprio `scroll_depth` 25/50/75/90).
- Outbound clicks: DESLIGADO (eventos próprios `outbound_click` e
  `outbound_social_click`, só host, nunca URL completa).
- Form interactions: DESLIGADO (newsletter tem `newsletter_signup`;
  form_start/submit automático duplicaria e pode vazar campo).
- Site search: DESLIGADO (busca interna não tem parâmetro de URL;
  termo de busca nunca vai para o GA4).
- Video engagement: DESLIGADO (sem YouTube embed; Instagram é iframe
  de terceiro e não é medido).
- File downloads: DESLIGADO (evento próprio `file_download`, ex.: CSV
  do Índice do Réveillon).

Se algum estiver ligado hoje, desligar e salvar na conta oficial; a
medição do código não depende dele.

## UTM padrão (story, Threads, bio, Facebook)

Regras: tudo minúsculo, sem acento nem espaço; `utm_campaign` é o slug da
matéria (ou tema fixo: `perfil`, `newsletter`, `hub-<nome>`). Nunca usar UTM
em link interno, canonical ou sitemap — só em link que sai do site e volta.

| Origem | Modelo (trocar `<slug>` pelo slug da matéria) |
|---|---|
| Story do Instagram | `https://alemdobilhao.com/article/<slug>?utm_source=instagram&utm_medium=story&utm_campaign=<slug>` |
| Post no Threads | `https://alemdobilhao.com/article/<slug>?utm_source=threads&utm_medium=social&utm_campaign=<slug>` |
| Comentário no Facebook | `https://alemdobilhao.com/article/<slug>?utm_source=facebook&utm_medium=comment&utm_campaign=<slug>` |
| Bio do Instagram | `https://alemdobilhao.com/?utm_source=instagram&utm_medium=bio&utm_campaign=perfil` |
| Bio do Threads | `https://alemdobilhao.com/?utm_source=threads&utm_medium=bio&utm_campaign=perfil` |
| Story/Threads para a newsletter | `https://alemdobilhao.com/newsletter?utm_source=instagram&utm_medium=story&utm_campaign=newsletter` (Threads: `utm_source=threads&utm_medium=social`) |
| Story/Threads para hub | `https://alemdobilhao.com/hub/<hub>?utm_source=instagram&utm_medium=story&utm_campaign=hub-<hub>` |

Links de compartilhamento gerados no site (`src/lib/share.ts`) já voltam
com UTM, sem tocar na canonical. Helper: `withUtm()` em `src/lib/analytics.ts`.

## Eventos GA4

Todos levam `page_path` e as UTM da sessão (quando houver). Nenhum e-mail
ou dado pessoal vai nos parâmetros.

| Evento | Quando dispara | Parâmetros |
|---|---|---|
| `page_view` | Chegada e navegação SPA, deduplicado | `page_path`, `page_location` (só UTM), `page_title`, `content_type`, `item_id` em matéria |
| `consent_choice` | Aceitar/recusar no banner | `choice` (`granted`/`denied`) |
| `scroll_depth` | 25/50/75/90% da página, 1x por limiar/página | `percent_scrolled`, `page_path` |
| `article_click` | Clique em link interno de matéria | `item_id`, `link_url` (caminho) |
| `share` | Compartilhar matéria (só sucesso/abertura) | `method`, `content_type=article`, `item_id` |
| `audio_play` | Play inicial e retomada do "Ouvir a matéria" | `language`, `page_path`, `resumed` |
| `newsletter_signup` | Submit Reach (rodapé, `/newsletter`) ou mailto do Resumo | `method` (`reach`/`mailto`), `form_location` |
| `outbound_social_click` | Clique para Instagram/Threads | `destination` (host) |
| `outbound_click` | Outro site externo, `mailto:` ou `tel:` | `destination` (host/protocolo) |
| `file_download` | Download csv/pdf/zip/etc. do próprio domínio | `file_name`, `file_extension`, `link_url` |

Observações:

- `newsletter_signup` marca o **submit**; a entrada na lista depende da
  confirmação em duas etapas do Reach. `mailto` é intenção, não confirmação.
- Para virar conversão, marcar `newsletter_signup` como evento principal
  no painel do GA4 (configuração da propriedade, não do código). Se quiser
  recorte por parâmetro (`item_id`, `percent_scrolled`, `choice`, UTM),
  registrar como dimensões personalizadas no painel.
- Contador próprio (`alb_pageviews`) e GA4 são réguas diferentes: o
  próprio conta 1x por caminho/sessão sem consentimento e sem admin;
  o GA4 mede origem/comportamento com consentimento. Não somar os dois.

## Teste em perfil limpo (pai, navegador oficial)

1. Janela anônima/perfil sem marca admin, abrir
   `https://alemdobilhao.com/article/<slug>?utm_source=instagram&utm_medium=story&utm_campaign=<slug>&ga_debug=1`
2. Banner aparece; antes de aceitar, DebugView mostra 1 `page_view` denied.
3. Aceitar: `consent_choice` granted e NENHUM segundo `page_view` da mesma página.
4. Rolar até o fim: `scroll_depth` 25/50/75/90, um de cada.
5. Compartilhar, ouvir áudio, clicar Instagram: `share`, `audio_play`,
   `outbound_social_click` com UTM da sessão.
6. Abrir `/newsletter?utm_source=instagram&utm_medium=story&utm_campaign=newsletter&ga_debug=1`:
   1 `page_view`; enviar formulário: `newsletter_signup` reach.
7. Recusar em outro perfil limpo: só ping denied, sem cookie `_ga`.
8. Conferir Enhanced Measurement conforme a tabela acima e Tempo Real
   com origem instagram/story na sessão de teste.
