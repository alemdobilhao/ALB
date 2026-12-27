# UTM padrão e eventos GA4 — Além do Bilhão

Propriedade GA4 `G-XHXGGKVP0R`. A tag só carrega depois do consentimento
(`alb_consent = granted` no banner) e nunca no aparelho admin
(`?alb_admin=1`, usuário logado no painel ou rota `/admin*`).
Sem consentimento, nenhum evento sai. Implementação em `src/lib/analytics.ts`.

## UTM padrão (story, Threads, bio)

Regras: tudo minúsculo, sem acento nem espaço; `utm_campaign` é o slug da
matéria (ou tema fixo: `perfil`, `newsletter`, `hub-<nome>`). Nunca usar UTM
em link interno, canonical ou sitemap — só em link que sai do site e volta.

| Origem | Modelo (trocar `<slug>` pelo slug da matéria) |
|---|---|
| Story do Instagram | `https://alemdobilhao.com/article/<slug>?utm_source=instagram&utm_medium=story&utm_campaign=<slug>` |
| Post no Threads | `https://alemdobilhao.com/article/<slug>?utm_source=threads&utm_medium=social&utm_campaign=<slug>` |
| Bio do Instagram | `https://alemdobilhao.com/?utm_source=instagram&utm_medium=bio&utm_campaign=perfil` |
| Bio do Threads | `https://alemdobilhao.com/?utm_source=threads&utm_medium=bio&utm_campaign=perfil` |
| Story/Threads para a newsletter | `https://alemdobilhao.com/newsletter?utm_source=instagram&utm_medium=story&utm_campaign=newsletter` (Threads: `utm_source=threads&utm_medium=social`) |
| Story/Threads para hub | `https://alemdobilhao.com/hub/<hub>?utm_source=instagram&utm_medium=story&utm_campaign=hub-<hub>` |

Exemplo pronto:

```
https://alemdobilhao.com/article/copacabana-palace-reveillon-5950-dormir-186-mil?utm_source=instagram&utm_medium=story&utm_campaign=copacabana-palace-reveillon-5950-dormir-186-mil
```

### Aplicado no código

Os links de compartilhamento gerados no site (`src/lib/share.ts`) já voltam
com UTM, sem tocar na canonical:

- WhatsApp/Facebook/X/LinkedIn: `utm_source=<plataforma>&utm_medium=share&utm_campaign=<slug>`
- Compartilhamento nativo ("Mais"): `utm_source=site&utm_medium=share&utm_campaign=<slug>`
- Copiar link: `utm_source=site&utm_medium=copy_link&utm_campaign=<slug>`

Helper reutilizável: `withUtm(url, source, medium, campaign)` em
`src/lib/analytics.ts`.

## Eventos GA4

| Evento | Quando dispara | Parâmetros |
|---|---|---|
| `page_view` | Navegação no site (SPA) e aceite do banner | `page_path` |
| `share` | Compartilhar matéria: WhatsApp, Facebook, X, LinkedIn, nativo ou copiar link (só no sucesso/abertura) | `method`, `content_type=article`, `item_id=<slug>` |
| `audio_play` | Play inicial e retomada do "Ouvir a matéria" (não a cada trecho) | `language`, `page_path`, `resumed` |
| `newsletter_signup` | Submit do formulário Reach (rodapé e `/newsletter`, via `reach:form-submitted` do embed) ou envio do formulário mailto do Resumo | `method` (`reach`/`mailto`), `form_location` |
| `outbound_social_click` | Clique para Instagram/Threads | `destination` (host) |
| `outbound_click` | Clique para qualquer outro site externo, `mailto:` ou `tel:` | `destination` (só o host/protocolo, nunca a URL completa) |

Observações:

- `newsletter_signup` marca o **submit** do formulário. A entrada na lista
  continua dependendo da confirmação em duas etapas (double opt-in) do Reach,
  e o método `mailto` é intenção (abre o cliente de e-mail), não confirmação.
  Nenhum e-mail ou dado pessoal vai nos parâmetros.
- Na página estática `/newsletter`, o evento só é enviado se o leitor já tiver
  dado consentimento no site; sem consentimento prévio, nada é carregado ali.
- Para virar conversão no GA4, marcar `newsletter_signup` (e, se quiser,
  `share`/`audio_play`) como evento principal no painel do GA4 — isso é
  configuração da propriedade, não do código.
