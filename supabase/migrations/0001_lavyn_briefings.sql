-- Pedidos de orçamento enviados pelo site da Lavyn.
-- O site (chave pública) só consegue INSERIR. Ler os pedidos: painel do Supabase ou service_role.
create table if not exists public.lavyn_briefings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  asset_type text not null check (asset_type in ('prop', 'hero', 'char', 'env')),
  style text not null check (style in ('lowpoly', 'stylized', 'pbr')),
  quantity int not null check (quantity between 1 and 20),
  engine text not null check (char_length(engine) <= 40),
  extras text[] not null default '{}' check (cardinality(extras) <= 6),
  details text not null default '' check (char_length(details) <= 4000),
  refs text not null default '' check (char_length(refs) <= 500),
  estimate_low int not null check (estimate_low >= 0),
  estimate_high int not null check (estimate_high >= estimate_low),
  status text not null default 'novo' check (status in ('novo', 'respondido', 'fechado', 'perdido'))
);

alter table public.lavyn_briefings enable row level security;

create policy "site pode enviar briefing"
  on public.lavyn_briefings for insert
  to anon
  with check (status = 'novo');
