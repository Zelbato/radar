-- Rode este arquivo no SQL Editor do Supabase. Pode rodar de novo sem problema.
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

-- Parte 2: WhatsApp
alter table leads add column if not exists opted_out boolean not null default false;
alter table leads add column if not exists unread integer not null default 0;
alter table leads add column if not exists last_message_at timestamptz;
alter table leads add column if not exists last_inbound_at timestamptz;

create index if not exists leads_status_idx on leads (status);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  kind text not null check (kind in ('template', 'text')),
  body text not null,
  wa_message_id text unique,
  status text not null check (status in ('sent', 'delivered', 'read', 'failed', 'received')),
  error text,
  created_at timestamptz not null default now()
);

create index if not exists messages_lead_idx on messages (lead_id, created_at);
create index if not exists messages_out_day_idx on messages (direction, kind, created_at);

-- O painel acessa pelo servidor com a service role key.
-- Ativar RLS sem políticas bloqueia qualquer acesso direto com a chave pública.
alter table leads enable row level security;
alter table messages enable row level security;
