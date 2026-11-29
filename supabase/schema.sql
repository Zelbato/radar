-- Rode este arquivo no SQL Editor do Supabase (uma vez só).
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  place_id text unique not null,
  name text not null,
  niche text not null,
  city text not null,
  address text,
  phone text,
  whatsapp text,
  is_mobile boolean not null default false,
  website text,
  site_status text not null check (site_status in ('sem_site', 'so_rede_social', 'tem_site')),
  rating numeric,
  reviews integer,
  maps_url text,
  status text not null default 'novo'
    check (status in ('novo', 'abordado', 'respondeu', 'interessado', 'fechado', 'descartado')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_status_idx on leads (status);

-- O painel acessa pelo servidor com a service role key.
-- Ativar RLS sem políticas bloqueia qualquer acesso direto com a chave pública.
alter table leads enable row level security;
