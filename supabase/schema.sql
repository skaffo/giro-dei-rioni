-- Classifica online di Quel Ramo.
-- Si incolla tutto in Supabase > SQL Editor > New query e si preme Run. Si può rilanciare: non cancella i tempi.
--
-- Come funziona: le tabelle sono chiuse a tutti. Dal gioco, con la chiave pubblica, si possono solo chiamare le otto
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

-- I risultati contro i piloti del computer e nelle coppe: di ogni gara resta il migliore. I punti li calcola il database:
-- 10, 8, 6, 5, 4, 3, 2, 1 dal primo all'ottavo, per il livello (1 facile, 2 normale, 3 esperto); una coppa vale tre volte tanto.
create table if not exists public.risultati (
  pilota bigint not null references public.piloti on delete cascade,
  gara text not null check (gara ~ '^[a-z0-9-]{2,24}$'), -- l'id di una gara o di una coppa
  posto smallint not null check (posto between 1 and 8),
  livello smallint not null check (livello between 1 and 3),
  auto text not null check (auto ~ '^[a-z0-9-]{2,24}$'),
  punti integer generated always as ((array[10, 8, 6, 5, 4, 3, 2, 1])[posto] * livello * (case when gara like 'coppa-%' then 3 else 1 end)) stored,
  quando timestamptz not null default now(),
  primary key (pilota, gara)
);
alter table public.piloti add column if not exists ultimi_punti timestamptz not null default 'epoch';

alter table public.gare enable row level security;
alter table public.risultati enable row level security;
alter table public.piloti enable row level security;
alter table public.tempi enable row level security;
revoke all on public.gare, public.piloti, public.tempi, public.risultati from anon, authenticated;

-- il volto disegnato da chi gioca: un carattere per scelta (src/giocatore.ts)
alter table public.piloti add column if not exists volto text not null default '' check (volto ~ '^([0-9a-z]{9,60})?$');
-- il codice si è allungato con i colori liberi
alter table public.piloti drop constraint if exists piloti_volto_check;
alter table public.piloti add constraint piloti_volto_check check (volto ~ '^([0-9a-z]{9,60})?$');
-- Un nome, un pilota. Maiuscole, accenti, spazi e segni non contano: «Marco», «marco» e «Màrco!» sono lo stesso nome.
create or replace function public.chiave_nome(p_nome text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(regexp_replace(normalize(lower(normalize(p_nome, NFKC)), NFKD), '[\u0300-\u036f[:space:][:punct:]]', '', 'g'), ''), p_nome)
$$;
alter table public.piloti add column if not exists chiave text;
-- solo la prima volta: se c'erano già due nomi uguali il più vecchio lo tiene, agli altri si aggiunge un numero
do $$
declare r record; n integer; prova text;
begin
  for r in select id, nome from public.piloti where chiave is null order by creato, id loop
    prova := r.nome; n := 1;
    while exists (select 1 from public.piloti p where p.chiave = public.chiave_nome(prova)) loop
      n := n + 1; prova := btrim(left(r.nome, 15 - char_length(n::text))) || ' ' || n;
    end loop;
    update public.piloti set nome = prova, chiave = public.chiave_nome(prova) where id = r.id;
  end loop;
end $$;
alter table public.piloti alter column chiave set not null;
create unique index if not exists piloti_nome_unico on public.piloti (chiave);

-- Niente parolacce o insulti nei nomi: le stesse regole di src/nomi.ts (i pezzi qui sotto li stampa `node scripts/nomi.mjs`).
create or replace function public.nome_pulito(p_nome text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  buoni text := 'cazzaniga|cazzago|cazzol[aio]|cazzulani|cazzato|cazzullo|cazzamali|cazzavillan|troian[aio]|minchill[io]|merdjan|negri|negroni|shitake|shiitake|ciulla|cocktail|dickens|dickinson|pennsylvania';
  dentro text := 'c+a+z{2,}|c+a+z+o+|s+t+r+o+n+z+|v+a+f+a+n+c+u+l+|v+a+f{2,}a+n+c+u+l+|f+a+n+c+u+l+|a+f{2,}a+n+c+u+l+|i+n+c+u+l+|r+o+t+i+n+c+u+l+o+|r+o+t{2,}i+n+c+u+l+o+|c+u+l+a+t+o+n+|c+u+l+a+t{2,}o+n+|c+o+g+l+i+o+n+|c+o+j+o+n+|c+u+i+o+n+|m+e+r+d+a+|m+e+r+d+o+s+|m+e+r+d+a+c{2,}|d+i+o+m+e+r+d+|m+i+n+c+h+i+a+|m+i+n+c+h+i+o+n+|p+u+t{2,}a+n+|p+u+t+a+n+|p+o+r+t+r+o+i+a+|p+o+r+c+a+t+r+o+i+a+|z+o+c{2,}o+l+a+|m+i+g+n+o+t{2,}|b+a+g+a+s+c+i+|b+a+l+d+r+a+c{2,}|b+a+s+t+a+r+d+|r+i+c{2,}h+i+o+n+|r+i+c+h+i+o+n+|f+r+o+c+i+|f+r+o+c+e+t{2,}|p+o+m+p+i+n+a+r+|p+o+m+p+i+n+o+|p+o+m+p+i+n+i+|s+b+o+r{2,}|s+e+g+a+i+o+l+|b+o+c{2,}h+i+n+a+r+|c+h+i+a+v+a+t+|t+r+o+m+b+a+t+|c+r+e+t+i+n+|i+d+i+o+t+|i+m+b+e+c+i+l+|d+e+f+i+c+i+e+n+t+|s+t+u+p+i+d+|h+a+n+d+i+c+a+p{2,}a+t+|h+a+n+d+i+c+a+p+a+t+|m+o+n+g+o+l+o+i+d+|r+i+t+a+r+d+a+t+|t+e+r{2,}o+n+|t+e+r+u+n+|p+o+r+c+o+d+i+|d+i+o+p+o+r+c+|d+i+o+c+a+n+|d+i+o+b+o+i+a+|p+o+r+c+a+m+a+d+o+n+|m+a+d+o+n{2,}a+p+u+t{2,}|n+a+z+i+s+t+|h+i+t+l+e+r+|m+u+s{2,}o+l+i+n+i+|s+i+e+g+h+e+i+l+|p+e+d+o+f+i+l+|s+t+u+p+r+a+t+|f+u+c+k+|f+u+k+|s+h+i+t+|b+i+t+c+h+|c+u+n+t+|a+s{2,}h+o+l+|a+r+s+e+h+o+l+|n+i+g{2,}e+r+|n+i+g{2,}a+|f+a+g{2,}|w+h+o+r+e+|s+l+u+t+|m+o+t+h+e+r+f+|w+a+n+k+|p+e+n+i+s+|v+a+g+i+n+a+|p+o+r+n+o+|r+a+p+i+s+t+|p+e+d+o+p+h+i+l+|r+e+t+a+r+d+|p+u+t+a+i+n+|m+i+e+r+d+a+|p+e+n+d+e+j+o+|s+c+h+e+i+s{2,}|a+r+s+c+h+l+o+c+h+|h+u+r+e+n+s+o+h+n+';
  intere text := '^(c+u+l+o+|c+u+l+i+|f+i+c+a+|f+i+g+a+|f+i+g+h+e+|f+i+c+h+e+|t+r+o+i+a+|t+r+o+i+e+|t+r+o+i+o+n+e+|z+o+c{2,}o+l+e+|m+e+r+d+e+|n+e+g+r+o+|n+e+g+r+a+|f+r+o+c+i+o+|p+i+r+l+a+|c+i+u+l+a+|s+c+e+m+o+|s+c+e+m+a+|s+c+e+m+i+|t+e+t{2,}e+|p+e+n+e+|c+e+s{2,}o+|e+b+e+t+e+|d+i+c+k+|c+o+c+k+|p+u+s{2,}y+|p+o+r+n+|r+a+p+e+|f+a+g+|a+s{2,}|c+u+m+|d+u+c+e+|k{3,}|p+u+t+a+|p+u+t+a+s+)$';
  attaccate text := 's+t+r+o+n+z+|v+a+f+a+n+c+u+l+|v+a+f{2,}a+n+c+u+l+|f+a+n+c+u+l+|a+f{2,}a+n+c+u+l+|r+o+t+i+n+c+u+l+o+|r+o+t{2,}i+n+c+u+l+o+|c+u+l+a+t+o+n+|c+u+l+a+t{2,}o+n+|c+o+g+l+i+o+n+|m+e+r+d+o+s+|m+e+r+d+a+c{2,}|d+i+o+m+e+r+d+|m+i+n+c+h+i+a+|m+i+n+c+h+i+o+n+|p+u+t{2,}a+n+|p+o+r+t+r+o+i+a+|p+o+r+c+a+t+r+o+i+a+|z+o+c{2,}o+l+a+|m+i+g+n+o+t{2,}|b+a+g+a+s+c+i+|b+a+l+d+r+a+c{2,}|b+a+s+t+a+r+d+|r+i+c{2,}h+i+o+n+|r+i+c+h+i+o+n+|f+r+o+c+e+t{2,}|p+o+m+p+i+n+a+r+|p+o+m+p+i+n+o+|p+o+m+p+i+n+i+|s+e+g+a+i+o+l+|b+o+c{2,}h+i+n+a+r+|c+h+i+a+v+a+t+|t+r+o+m+b+a+t+|c+r+e+t+i+n+|i+m+b+e+c+i+l+|d+e+f+i+c+i+e+n+t+|s+t+u+p+i+d+|h+a+n+d+i+c+a+p{2,}a+t+|h+a+n+d+i+c+a+p+a+t+|m+o+n+g+o+l+o+i+d+|r+i+t+a+r+d+a+t+|t+e+r{2,}o+n+|p+o+r+c+o+d+i+|d+i+o+p+o+r+c+|d+i+o+c+a+n+|d+i+o+b+o+i+a+|p+o+r+c+a+m+a+d+o+n+|m+a+d+o+n{2,}a+p+u+t{2,}|n+a+z+i+s+t+|h+i+t+l+e+r+|m+u+s{2,}o+l+i+n+i+|s+i+e+g+h+e+i+l+|p+e+d+o+f+i+l+|s+t+u+p+r+a+t+|a+s{2,}h+o+l+|a+r+s+e+h+o+l+|n+i+g{2,}e+r+|m+o+t+h+e+r+f+|v+a+g+i+n+a+|r+a+p+i+s+t+|p+e+d+o+p+h+i+l+|r+e+t+a+r+d+|p+u+t+a+i+n+|m+i+e+r+d+a+|p+e+n+d+e+j+o+|s+c+h+e+i+s{2,}|a+r+s+c+h+l+o+c+h+|h+u+r+e+n+s+o+h+n+';
  da text := '0134578@$€!|аекмосрутхі'; a text := 'oieastbaseiiaekmocpytxi';
  n text := regexp_replace(normalize(lower(normalize(p_nome, NFKC)), NFKD), '[\u0300-\u036f]', '', 'g');
  t text; parole text[]; pezzo text;
begin
  -- due letture: le cifre come lettere finte (c4zzo) e le cifre tolte (culo99)
  foreach t in array array[translate(n, da, a), translate(regexp_replace(n, '[0-9]', ' ', 'g'), da, a)] loop
    t := regexp_replace(t, buoni, ' ', 'g');
    parole := array_remove(regexp_split_to_array(t, '[^a-z]+'), '');
    if exists (select 1 from unnest(parole) x where x ~ dentro or x ~ intere) then return false; end if;
    if array_to_string(parole, '') ~ attaccate then return false; end if;
    -- lettere staccate una dall'altra: «c a z z o»
    pezzo := '';
    for i in 1 .. coalesce(array_length(parole, 1), 0) + 1 loop
      if i <= coalesce(array_length(parole, 1), 0) and char_length(parole[i]) = 1 then pezzo := pezzo || parole[i];
      else if pezzo ~ dentro or pezzo ~ intere then return false; end if; pezzo := ''; end if;
    end loop;
  end loop;
  return true;
end $$;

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
  ('maggianico', 1900),
  ('sangiovanni', 2200),
  ('chiuso', 2000),
  ('bonacina', 1700),
  ('santostefano', 2300),
  ('olate', 2400),
  ('malavedo', 2000),
  ('caleotto', 1500),
  ('somasca-maggiana', 16700),
  ('ballabio-premana', 23600),
  ('ballabio-resinelli', 8400),
  ('manzoniana', 12000),
  ('lago-garlate', 16800),
  ('lecco-valmadrera', 11200),
  ('ballabio-morterone', 15300),
  ('malgrate-oliveto', 9900),
  ('val-san-martino', 14500),
  ('lago-annone', 13700),
  ('monte-barro', 4100),
  ('varenna-esino', 11200),
  ('barzio-culmine', 10800),
  ('calolzio-erve', 6200),
  ('mandello-varenna', 11900),
  ('torre-valcava', 9900),
  ('cernusco-montevecchia', 5300),
  ('dervio-colico', 10200),
  ('dervio-valvarrone', 9900),
  ('bellano-vendrogno', 15400),
  ('brivio-paderno', 7600),
  ('galbiate-campsirago', 11000),
  ('ramo-lago', 30800),
  ('gallerie-36', 10500)
on conflict (id) do update set metri = excluded.metri;

-- Iscrive un pilota o ne aggiorna nome e volto. La usano le due funzioni qui sotto, dal gioco non si può chiamare.
create or replace function public.iscrivi(p_codice text, p_nome text, p_volto text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := btrim(regexp_replace(coalesce(p_nome, ''), '[[:space:][:cntrl:]]+', ' ', 'g'));
  v_volto text := case when p_volto ~ '^[0-9a-z]{9,60}$' then p_volto else '' end;
  v_impronta bytea; v_chiave text; v_pilota bigint;
begin
  if p_codice is null or char_length(p_codice) not between 32 and 64 then raise exception 'codice non valido'; end if;
  if char_length(v_nome) not between 2 and 16 or v_nome ~ '[<>]' then raise exception 'nome non valido'; end if;
  if not public.nome_pulito(v_nome) then raise exception 'nome sconveniente'; end if;
  v_impronta := sha256(convert_to(p_codice, 'UTF8')); v_chiave := public.chiave_nome(v_nome);
  -- un nome prenotato e mai usato in gara torna libero dopo 30 giorni
  delete from public.piloti p where p.chiave = v_chiave and p.impronta <> v_impronta and p.creato < now() - interval '30 days'
    and not exists (select 1 from public.tempi t where t.pilota = p.id) and not exists (select 1 from public.risultati t where t.pilota = p.id);
  insert into public.piloti as p (impronta, nome, chiave, volto, ultimo_invio) values (v_impronta, v_nome, v_chiave, v_volto, 'epoch')
    on conflict (impronta) do update set nome = excluded.nome, chiave = excluded.chiave, volto = excluded.volto
    returning p.id into v_pilota;
  return v_pilota;
exception when unique_violation then raise exception 'nome occupato';
end $$;

-- Tiene un nome per chi crea il suo pilota e sceglie la classifica. Se è di un altro risponde «nome occupato».
create or replace function public.prenota_nome(p_codice text, p_nome text, p_volto text default '') returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.iscrivi(p_codice, p_nome, p_volto);
  return true;
end $$;

-- Manda un tempo. Resta solo il migliore di ognuno. Restituisce la posizione e quanti sono in classifica.
create or replace function public.invia_tempo(p_codice text, p_nome text, p_gara text, p_giorno integer, p_tempo numeric, p_auto text, p_meteo text, p_volto text default '')
returns table (posizione bigint, piloti bigint, migliore numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_giorno integer := coalesce(p_giorno, 0);
  v_oggi integer := (now() at time zone 'Europe/Rome')::date - date '2026-12-28' + 1;
  v_metri integer; v_pilota bigint; v_ultimo timestamptz; v_migliore numeric;
begin
  if p_codice is null or char_length(p_codice) not between 32 and 64 then raise exception 'codice non valido'; end if;
  select g.metri into v_metri from public.gare g where g.id = p_gara;
  if v_metri is null then raise exception 'gara sconosciuta'; end if;
  -- la sfida si può mandare il giorno stesso, o appena dopo mezzanotte
  if v_giorno <> 0 and v_giorno not in (v_oggi, v_oggi - 1) then raise exception 'sfida scaduta'; end if;
  -- più di 45 m/s di media non si fanno; la sfida del giorno può essere solo un tratto
  if p_tempo is null or p_tempo > 3600 or p_tempo < (case when v_giorno = 0 then v_metri / 45.0 else 10 end) then raise exception 'tempo non valido'; end if;

  v_pilota := public.iscrivi(p_codice, p_nome, p_volto);
  select p.ultimo_invio into v_ultimo from public.piloti p where p.id = v_pilota;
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

-- La generale: la media dei posti nelle gare corse, più bassa è meglio è. Entra chi ha un tempo in almeno cinque gare, se no basterebbe
-- vincerne una; gli altri vengono dopo, da chi ne ha corse di più. A pari media conta chi ha più primi posti, poi più gare.
drop function if exists public.classifica_generale(integer, text);
create or replace function public.classifica_generale(p_quanti integer default 50, p_codice text default null)
returns table (posizione bigint, nome text, volto text, media numeric, vittorie bigint, gare bigint, mio boolean, piloti bigint)
language sql stable security definer set search_path = '' as $$
  with posti as (select t.pilota, rank() over (partition by t.gara order by t.tempo) as posto from public.tempi t where t.giorno = 0),
  somme as (
    select o.pilota, round(avg(o.posto), 2) as media, count(*) filter (where o.posto = 1) as vittorie, count(*) as gare
    from posti o group by o.pilota
  ), tutti as (
    select rank() over (order by least(s.gare, 5) desc, s.media, s.vittorie desc, s.gare desc) as posizione, p.nome, p.volto, s.media, s.vittorie, s.gare,
      coalesce(p.impronta = sha256(convert_to(p_codice, 'UTF8')), false) as mio, count(*) over () as piloti
    from somme s join public.piloti p on p.id = s.pilota
  ), righe as (select *, row_number() over (order by tutti.posizione, tutti.nome) as riga from tutti)
  select r.posizione, r.nome, r.volto, r.media, r.vittorie, r.gare, r.mio, r.piloti from righe r
  where r.riga <= least(greatest(coalesce(p_quanti, 50), 1), 100) or r.mio order by r.riga;
$$;

-- Manda i risultati di gare e coppe: un elenco di {gara, posto, livello, auto}. Resta il migliore di ogni gara. Restituisce i punti
-- in tutto, il posto e quanti sono in classifica.
create or replace function public.invia_risultati(p_codice text, p_nome text, p_volto text, p_risultati jsonb)
returns table (posizione bigint, piloti bigint, punti bigint)
language plpgsql security definer set search_path = '' as $$
declare v_pilota bigint; v_ultimo timestamptz; r jsonb; v_gara text; v_punti bigint;
begin
  if p_risultati is null or jsonb_typeof(p_risultati) <> 'array' or jsonb_array_length(p_risultati) not between 1 and 60 then raise exception 'risultati non validi'; end if;
  v_pilota := public.iscrivi(p_codice, p_nome, p_volto);
  select p.ultimi_punti into v_ultimo from public.piloti p where p.id = v_pilota;
  if v_ultimo > now() - interval '5 seconds' then raise exception 'troppi invii'; end if;
  update public.piloti p set ultimi_punti = now() where p.id = v_pilota;
  for r in select x from jsonb_array_elements(p_risultati) x loop
    v_gara := r->>'gara';
    if v_gara is null or not (v_gara = any (array['coppa-lago', 'coppa-ferro', 'coppa-monti', 'coppa-resegone', 'coppa-territorio', 'coppa-rioni', 'coppa-lario', 'coppa-valsassina', 'coppa-brianza', 'coppa-adda', 'coppa-ramo']) or exists (select 1 from public.gare g where g.id = v_gara)) then raise exception 'gara sconosciuta'; end if;
    if coalesce(r->>'posto', '') !~ '^[1-8]$' or coalesce(r->>'livello', '') !~ '^[1-3]$' then raise exception 'risultati non validi'; end if;
    insert into public.risultati as t (pilota, gara, posto, livello, auto) values (v_pilota, v_gara, (r->>'posto')::smallint, (r->>'livello')::smallint, r->>'auto')
      on conflict (pilota, gara) do update set posto = excluded.posto, livello = excluded.livello, auto = excluded.auto, quando = now()
      where excluded.punti > t.punti;
  end loop;
  select sum(t.punti) into v_punti from public.risultati t where t.pilota = v_pilota;
  return query select 1 + count(*) filter (where s.somma > v_punti), count(*), v_punti
    from (select sum(t.punti) as somma from public.risultati t group by t.pilota) s;
end $$;

-- La classifica a punti: la somma dei migliori risultati in gare e coppe. A pari punti conta chi ha vinto di più.
drop function if exists public.classifica_punti(integer, text);
create or replace function public.classifica_punti(p_quanti integer default 50, p_codice text default null)
returns table (posizione bigint, nome text, volto text, punti bigint, vittorie bigint, gare bigint, mio boolean, piloti bigint)
language sql stable security definer set search_path = '' as $$
  with somme as (select t.pilota, sum(t.punti) as punti, count(*) filter (where t.posto = 1) as vittorie, count(*) as gare from public.risultati t group by t.pilota),
  tutti as (
    select rank() over (order by s.punti desc, s.vittorie desc) as posizione, p.nome, p.volto, s.punti, s.vittorie, s.gare,
      coalesce(p.impronta = sha256(convert_to(p_codice, 'UTF8')), false) as mio, count(*) over () as piloti
    from somme s join public.piloti p on p.id = s.pilota
  ), righe as (select *, row_number() over (order by tutti.posizione, tutti.nome) as riga from tutti)
  select r.posizione, r.nome, r.volto, r.punti, r.vittorie, r.gare, r.mio, r.piloti from righe r
  where r.riga <= least(greatest(coalesce(p_quanti, 50), 1), 100) or r.mio order by r.riga;
$$;

-- Le gare di un pilota della classifica a punti: per ognuna il risultato migliore, i punti, il livello e l'auto.
create or replace function public.risultati_pilota(p_nome text)
returns table (gara text, posto smallint, livello smallint, auto text, punti integer, quando timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.gara, t.posto, t.livello, t.auto, t.punti, t.quando from public.risultati t join public.piloti p on p.id = t.pilota
  where p.chiave = public.chiave_nome(p_nome) order by t.punti desc, t.quando desc limit 100;
$$;
-- E i suoi tempi: per ogni gara il posto nella classifica dei tempi, su quanti, e quanto manca al primo (o di quanto è davanti).
create or replace function public.tempi_pilota(p_nome text)
returns table (gara text, posizione bigint, piloti bigint, tempo numeric, primo_tempo numeric, secondo_tempo numeric, auto text)
language sql stable security definer set search_path = '' as $$
  with tutti as (
    select t.gara, t.tempo, t.auto, t.pilota, rank() over (partition by t.gara order by t.tempo) as posto, count(*) over (partition by t.gara) as quanti,
      min(t.tempo) over (partition by t.gara) as primo, nth_value(t.tempo, 2) over (partition by t.gara order by t.tempo rows between unbounded preceding and unbounded following) as secondo
    from public.tempi t where t.giorno = 0
  )
  select a.gara, a.posto, a.quanti, a.tempo, a.primo, a.secondo, a.auto from tutti a join public.piloti p on p.id = a.pilota
  where p.chiave = public.chiave_nome(p_nome) order by a.posto, a.gara;
$$;
revoke all on function public.risultati_pilota(text), public.tempi_pilota(text) from public;
grant execute on function public.risultati_pilota(text), public.tempi_pilota(text) to anon, authenticated;

-- Una riga per gara: quanti sono, chi è primo e, con il proprio codice, il proprio posto.
create or replace function public.riepilogo(p_codice text default null)
returns table (gara text, piloti bigint, primo text, primo_volto text, primo_tempo numeric, posizione bigint, tempo numeric)
language sql stable security definer set search_path = '' as $$
  with tutti as (
    select t.gara, t.tempo, p.nome, p.volto, coalesce(p.impronta = sha256(convert_to(p_codice, 'UTF8')), false) as mio,
      rank() over (partition by t.gara order by t.tempo) as posto, row_number() over (partition by t.gara order by t.tempo, t.quando) as riga, count(*) over (partition by t.gara) as quanti
    from public.tempi t join public.piloti p on p.id = t.pilota where t.giorno = 0
  )
  select a.gara, a.quanti, a.nome, a.volto, a.tempo, m.posto, m.tempo from tutti a left join tutti m on m.gara = a.gara and m.mio where a.riga = 1;
$$;

-- Toglie dalla classifica chi lo chiede, con tutti i suoi tempi.
create or replace function public.cancella_pilota(p_codice text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.piloti p where p.impronta = sha256(convert_to(p_codice, 'UTF8'));
  return found;
end $$;

revoke all on function public.iscrivi(text, text, text), public.chiave_nome(text), public.nome_pulito(text) from public, anon, authenticated;
revoke all on function public.invia_risultati(text, text, text, jsonb), public.classifica_punti(integer, text), public.classifica_generale(integer, text), public.riepilogo(text), public.prenota_nome(text, text, text), public.invia_tempo(text, text, text, integer, numeric, text, text, text), public.classifica(text, integer, integer, text), public.cancella_pilota(text) from public;
grant execute on function public.invia_risultati(text, text, text, jsonb), public.classifica_punti(integer, text), public.classifica_generale(integer, text), public.riepilogo(text), public.prenota_nome(text, text, text), public.invia_tempo(text, text, text, integer, numeric, text, text, text), public.classifica(text, integer, integer, text), public.cancella_pilota(text) to anon, authenticated;
