-- Analytics próprio + views, Além do Bilhão (25 dez 2026)
-- Rodar uma vez no Supabase SQL Editor (projeto alemdobilhao's Project).
-- Não abre escrita pública nas tabelas: só a função security-definer abaixo
-- pode inserir pageview e incrementar posts.views, e só de matéria publicada.

create table if not exists public.alb_pageviews (
  id bigint generated always as identity primary key,
  path text not null,
  slug text,
  referrer text,
  created_at timestamptz not null default now()
);
create index if not exists alb_pageviews_created_at_idx
  on public.alb_pageviews (created_at desc);
create index if not exists alb_pageviews_slug_idx
  on public.alb_pageviews (slug) where slug is not null;

alter table public.alb_pageviews enable row level security;
-- Sem policies: anon/authenticated não leem nem escrevem direto.
-- Leitura só pelo SQL Editor / service role.

create or replace function public.log_pageview(
  p_path text,
  p_slug text default null,
  p_referrer text default null
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_views bigint;
begin
  if p_path is null or length(p_path) > 300 or p_path like '/admin%' then
    return null;
  end if;

  insert into public.alb_pageviews (path, slug, referrer)
  values (p_path, nullif(p_slug, ''), nullif(left(p_referrer, 500), ''));

  if p_slug is not null and p_slug <> '' then
    update public.posts
       set views = coalesce(views, 0) + 1
     where slug = p_slug
       and status = 'published'
       and published_at <= now()
    returning views into v_views;
  end if;

  return v_views;
end;
$$;

revoke all on function public.log_pageview(text, text, text) from public;
grant execute on function public.log_pageview(text, text, text) to anon, authenticated;

-- Conferência rápida depois de rodar:
-- select count(*) as pageviews_hoje from public.alb_pageviews
--  where created_at >= date_trunc('day', now() at time zone 'America/Sao_Paulo');
-- select slug, views from public.posts order by views desc limit 10;
