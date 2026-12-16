-- Contatos captados pelo gerador público de escala 5x2 (/escala-5x2).
-- Qualquer visitante pode enviar (insert), só administradores leem.
create table if not exists public.escala_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  nome text not null check (char_length(nome) between 2 and 120),
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,20}$'),
  empresa text check (empresa is null or char_length(empresa) <= 160),
  funcionarios integer not null check (funcionarios between 1 and 30),
  dias_abertos boolean[] not null check (array_length(dias_abertos, 1) = 7),
  horario text check (horario is null or char_length(horario) <= 20),
  jornada_minutos integer check (jornada_minutos between 60 and 720),
  erros integer not null default 0 check (erros between 0 and 50),
  atencoes integer not null default 0 check (atencoes between 0 and 50),
  alertas text[] not null default '{}' check (coalesce(array_length(alertas, 1), 0) <= 20),
  consentimento boolean not null check (consentimento),
  atendido boolean not null default false
);

comment on table public.escala_leads is
  'Leads do gerador de escala 5x2 do site público: contato + resumo da escala para o diagnóstico da WS.';

create index if not exists escala_leads_created_at_idx on public.escala_leads (created_at desc);

alter table public.escala_leads enable row level security;

drop policy if exists "escala leads public insert" on public.escala_leads;
create policy "escala leads public insert" on public.escala_leads
  for insert to anon, authenticated
  with check (consentimento and atendido = false);

drop policy if exists "escala leads admin read" on public.escala_leads;
create policy "escala leads admin read" on public.escala_leads
  for select to authenticated
  using (private.is_admin());

drop policy if exists "escala leads admin update" on public.escala_leads;
create policy "escala leads admin update" on public.escala_leads
  for update to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists "escala leads admin delete" on public.escala_leads;
create policy "escala leads admin delete" on public.escala_leads
  for delete to authenticated
  using (private.is_admin());

grant insert on public.escala_leads to anon, authenticated;
grant select, update, delete on public.escala_leads to authenticated;
