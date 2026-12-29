-- Classifica online di Quel Ramo.
-- Si incolla tutto in Supabase > SQL Editor > New query e si preme Run. Si può rilanciare: non cancella i tempi.
--
-- Come funziona: le tabelle sono chiuse a tutti. Dal gioco, con la chiave pubblica, si possono solo chiamare le tre
-- funzioni in fondo. Di chi gioca si tiene il nome e il volto disegnato (niente email) e l'impronta di un codice casuale che resta
-- nel suo browser: serve a riconoscerlo quando migliora il tempo o vuole cancellarsi.

create table if not exists public.gare (
  id text primary key,
  metri integer not null check (metri > 0)
);
create table if not exists public.piloti (
  id bigint generated always as identity primary key,
  impronta bytea not null unique,
  nome text not null check (char_length(nome) between 2 and 16),
  creato timestamptz not null default now(),
  ultimo_invio timestamptz not null default now()
);
create table if not exists public.tempi (
  pilota bigint not null references public.piloti on delete cascade,
  gara text not null references public.gare,
  giorno integer not null default 0 check (giorno >= 0), -- 0 = gara normale, altrimenti il numero della sfida del giorno
  tempo numeric(8, 2) not null check (tempo > 0),
  auto text not null check (auto ~ '^[a-z0-9-]{2,24}$'),
  meteo text not null check (meteo ~ '^[a-z]{2,16}$'),
  quando timestamptz not null default now(),
  primary key (pilota, gara, giorno)
);
create index if not exists tempi_classifica on public.tempi (gara, giorno, tempo, quando);

alter table public.gare enable row level security;
alter table public.piloti enable row level security;
alter table public.tempi enable row level security;
revoke all on public.gare, public.piloti, public.tempi from anon, authenticated;

-- il volto disegnato da chi gioca: un carattere per scelta (src/giocatore.ts)
alter table public.piloti add column if not exists volto text not null default '' check (volto ~ '^([0-9a-z]{9,20})?$');
-- le due funzioni di prima, senza il volto: si tolgono e si rifanno qui sotto. I tempi non si toccano
drop function if exists public.invia_tempo(text, text, text, integer, numeric, text, text);
drop function if exists public.classifica(text, integer, integer, text);

-- le gare e la loro lunghezza: sotto un certo tempo non è possibile
insert into public.gare (id, metri) values
  ('castello', 1400),
  ('centro', 2500),
  ('rancio', 1400),
  ('laorca', 2900),
  ('acquate', 2000),
  ('germanedo', 1800),
  ('belledo', 2200),
  ('pescarenico', 2400),
  ('maggianico', 2000),
  ('sangiovanni', 2200),
  ('chiuso', 2000),
  ('bonacina', 1600),
  ('santostefano', 3000),
  ('olate', 2400),
  ('malavedo', 2000),
  ('caleotto', 1500),
  ('somasca-maggiana', 16700),
  ('ballabio-premana', 23600),
  ('ballabio-resinelli', 8400),
  ('manzoniana', 12000)
on conflict (id) do update set metri = excluded.metri;

-- Manda un tempo. Resta solo il migliore di ognuno. Restituisce la posizione e quanti sono in classifica.
create or replace function public.invia_tempo(p_codice text, p_nome text, p_gara text, p_giorno integer, p_tempo numeric, p_auto text, p_meteo text, p_volto text default '')
returns table (posizione bigint, piloti bigint, migliore numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := btrim(regexp_replace(coalesce(p_nome, ''), '[[:space:][:cntrl:]]+', ' ', 'g'));
  v_giorno integer := coalesce(p_giorno, 0);
  v_volto text := case when p_volto ~ '^[0-9a-z]{9,20}$' then p_volto else '' end;
  v_oggi integer := (now() at time zone 'Europe/Rome')::date - date '2026-12-28' + 1;
  v_metri integer; v_pilota bigint; v_ultimo timestamptz; v_migliore numeric;
begin
  if p_codice is null or char_length(p_codice) not between 32 and 64 then raise exception 'codice non valido'; end if;
  if char_length(v_nome) not between 2 and 16 or v_nome ~ '[<>]' then raise exception 'nome non valido'; end if;
  select g.metri into v_metri from public.gare g where g.id = p_gara;
  if v_metri is null then raise exception 'gara sconosciuta'; end if;
  -- la sfida si può mandare il giorno stesso, o appena dopo mezzanotte
  if v_giorno <> 0 and v_giorno not in (v_oggi, v_oggi - 1) then raise exception 'sfida scaduta'; end if;
  -- più di 45 m/s di media non si fanno; la sfida del giorno può essere solo un tratto
  if p_tempo is null or p_tempo > 3600 or p_tempo < (case when v_giorno = 0 then v_metri / 45.0 else 10 end) then raise exception 'tempo non valido'; end if;

  insert into public.piloti as p (impronta, nome, volto, ultimo_invio) values (sha256(convert_to(p_codice, 'UTF8')), v_nome, v_volto, 'epoch')
    on conflict (impronta) do update set nome = excluded.nome, volto = excluded.volto
    returning p.id, p.ultimo_invio into v_pilota, v_ultimo;
  if v_ultimo > now() - interval '5 seconds' then raise exception 'troppi invii'; end if;
  update public.piloti p set ultimo_invio = now() where p.id = v_pilota;

  insert into public.tempi as t (pilota, gara, giorno, tempo, auto, meteo) values (v_pilota, p_gara, v_giorno, p_tempo, p_auto, p_meteo)
    on conflict (pilota, gara, giorno) do update set tempo = excluded.tempo, auto = excluded.auto, meteo = excluded.meteo, quando = now()
    where excluded.tempo < t.tempo;
  select t.tempo into v_migliore from public.tempi t where t.pilota = v_pilota and t.gara = p_gara and t.giorno = v_giorno;

  return query select 1 + count(*) filter (where t.tempo < v_migliore), count(*), v_migliore
    from public.tempi t where t.gara = p_gara and t.giorno = v_giorno;
end $$;

-- I primi di una gara. Con il proprio codice si riceve anche la propria riga, ovunque sia.
create or replace function public.classifica(p_gara text, p_giorno integer default 0, p_quanti integer default 10, p_codice text default null)
returns table (posizione bigint, nome text, tempo numeric, auto text, meteo text, mio boolean, volto text)
language sql stable security definer set search_path = '' as $$
  with tutti as (
    select rank() over (order by t.tempo) as posizione, p.nome, p.volto, t.tempo, t.auto, t.meteo, t.quando,
      coalesce(p.impronta = sha256(convert_to(p_codice, 'UTF8')), false) as mio
    from public.tempi t join public.piloti p on p.id = t.pilota
    where t.gara = p_gara and t.giorno = coalesce(p_giorno, 0)
  ), righe as (select *, row_number() over (order by tutti.tempo, tutti.quando) as riga from tutti)
  select r.posizione, r.nome, r.tempo, r.auto, r.meteo, r.mio, r.volto from righe r
  where r.riga <= least(greatest(coalesce(p_quanti, 10), 1), 100) or r.mio order by r.riga;
$$;

-- Toglie dalla classifica chi lo chiede, con tutti i suoi tempi.
create or replace function public.cancella_pilota(p_codice text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.piloti p where p.impronta = sha256(convert_to(p_codice, 'UTF8'));
  return found;
end $$;

revoke all on function public.invia_tempo(text, text, text, integer, numeric, text, text, text), public.classifica(text, integer, integer, text), public.cancella_pilota(text) from public;
grant execute on function public.invia_tempo(text, text, text, integer, numeric, text, text, text), public.classifica(text, integer, integer, text), public.cancella_pilota(text) to anon, authenticated;
