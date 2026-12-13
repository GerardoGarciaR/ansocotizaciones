create extension if not exists pgcrypto;

create table if not exists public.cotizaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  numero text not null,
  fecha date not null default current_date,
  cliente text not null,
  domicilio text default '',
  rfc text default '',
  telefono text default '',
  notas text default 'Condiciones 70% de anticipo del Proyecto y el resto sobre avance. Notas del Proyecto.',
  partidas jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, numero)
);

alter table public.cotizaciones enable row level security;

create policy "Cada usuario consulta sus cotizaciones"
on public.cotizaciones for select to authenticated
using (auth.uid() = user_id);

create policy "Cada usuario crea sus cotizaciones"
on public.cotizaciones for insert to authenticated
with check (auth.uid() = user_id);

create policy "Cada usuario actualiza sus cotizaciones"
on public.cotizaciones for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Cada usuario elimina sus cotizaciones"
on public.cotizaciones for delete to authenticated
using (auth.uid() = user_id);

create index if not exists cotizaciones_user_fecha_idx
on public.cotizaciones(user_id, fecha desc);
