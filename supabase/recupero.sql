-- Recuperare il proprio pilota su un apparecchio nuovo (o dopo aver cancellato i dati del browser).
--
-- Si incolla tutto in Supabase > SQL Editor > New query e si preme Run (dopo schema.sql e cruscotto.sql). Si può rilanciare.
--
-- Il database non conosce il codice segreto dei piloti, solo la sua impronta: non lo può ridare. Chi recupera il pilota
-- ne crea uno nuovo sull'apparecchio nuovo e il database lo mette al posto del vecchio (il vecchio smette di valere).
-- Per dimostrare che il pilota è suo, chi lo recupera ha una di queste due cose:
--   • la sua parola di recupero, scelta nel gioco quando aveva ancora il pilota (ne resta l'impronta bcrypt);
--   • un codice di recupero usa e getta, che chi gestisce il gioco crea dal cruscotto (con la password del cruscotto)
--     e gli manda: vale 7 giorni e una volta sola.
-- Chi sceglie la parola lascia anche una copia del profilo (auto, coppe, carriera: quello che il gioco tiene nel browser,
-- compresso), che il gioco aggiorna dopo le gare e restituisce quando il pilota si recupera.
-- Dopo 5 tentativi sbagliati su un nome si aspetta un'ora; ogni tentativo sbagliato fa aspettare un secondo.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.recuperi (
  pilota bigint primary key references public.piloti on delete cascade,
  parola text,                 -- impronta bcrypt della parola di recupero
  copia text check (copia is null or char_length(copia) <= 300000),
  copia_quando timestamptz,
  usa_e_getta text,            -- impronta bcrypt del codice dato dal cruscotto
  scade timestamptz,
  sbagliati smallint not null default 0,
  fermo_fino timestamptz not null default 'epoch'
);
alter table public.recuperi enable row level security;
revoke all on public.recuperi from anon, authenticated;

-- chi ha il codice del pilota: sceglie (o cambia) la parola di recupero e lascia la copia del profilo
create or replace function public.proteggi_pilota(p_codice text, p_parola text, p_copia text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_pilota bigint;
begin
  select p.id into v_pilota from public.piloti p where p.impronta = sha256(convert_to(coalesce(p_codice, ''), 'UTF8'));
  if v_pilota is null then raise exception 'pilota sconosciuto'; end if;
  if char_length(coalesce(p_parola, '')) not between 6 and 64 then raise exception 'parola troppo corta'; end if;
  if p_copia is not null and (char_length(p_copia) > 300000 or p_copia !~ '^[zn][A-Za-z0-9_-]*$') then raise exception 'copia non valida'; end if;
  insert into public.recuperi as r (pilota, parola, copia, copia_quando) values (v_pilota, extensions.crypt(p_parola, extensions.gen_salt('bf', 8)), p_copia, case when p_copia is null then null else now() end)
    on conflict (pilota) do update set parola = excluded.parola, copia = coalesce(excluded.copia, r.copia), copia_quando = coalesce(excluded.copia_quando, r.copia_quando);
  return true;
end $$;

-- la copia del profilo, aggiornata dopo le gare (solo per chi ha scelto la parola)
create or replace function public.copia_pilota(p_codice text, p_copia text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_copia is null or char_length(p_copia) > 300000 or p_copia !~ '^[zn][A-Za-z0-9_-]*$' then raise exception 'copia non valida'; end if;
  update public.recuperi r set copia = p_copia, copia_quando = now()
    from public.piloti p where p.id = r.pilota and p.impronta = sha256(convert_to(coalesce(p_codice, ''), 'UTF8')) and r.parola is not null;
  return found;
end $$;

-- il pilota ha una parola di recupero? (per il gioco: dice «protetto» o propone di sceglierla)
create or replace function public.pilota_protetto(p_codice text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.recuperi r join public.piloti p on p.id = r.pilota
    where p.impronta = sha256(convert_to(coalesce(p_codice, ''), 'UTF8')) and r.parola is not null)
$$;

-- il recupero: il nome del pilota, la parola o il codice del cruscotto, e il codice nuovo creato sull'apparecchio nuovo.
-- Nessuna riga = nome o segreto non riconosciuti; l'errore «troppi tentativi» = si riprova fra un'ora
create or replace function public.recupera_pilota(p_nome text, p_segreto text, p_nuovo text)
returns table (nome text, volto text, copia text)
language plpgsql security definer set search_path = '' as $$
declare
  v_p public.piloti%rowtype; v_r public.recuperi%rowtype; v_ok boolean := false; v_usa boolean := false;
begin
  if p_nuovo is null or char_length(p_nuovo) not between 32 and 64 then raise exception 'codice non valido'; end if;
  select * into v_p from public.piloti p where p.chiave = public.chiave_nome(coalesce(p_nome, ''));
  if v_p.id is null then perform pg_sleep(1); return; end if;
  select * into v_r from public.recuperi r where r.pilota = v_p.id;
  if v_r.pilota is not null and v_r.fermo_fino > now() then raise exception 'troppi tentativi'; end if;
  if v_r.pilota is not null and coalesce(p_segreto, '') <> '' then
    if v_r.parola is not null and extensions.crypt(p_segreto, v_r.parola) = v_r.parola then v_ok := true;
    -- il codice del cruscotto si scrive come si vuole: maiuscole, minuscole, trattini e spazi non contano
    elsif v_r.usa_e_getta is not null and v_r.scade > now() and extensions.crypt(upper(regexp_replace(p_segreto, '[^A-Za-z0-9]', '', 'g')), v_r.usa_e_getta) = v_r.usa_e_getta then v_ok := true; v_usa := true;
    end if;
  end if;
  if not v_ok then
    if v_r.pilota is not null then
      update public.recuperi r set sbagliati = case when r.sbagliati >= 4 then 0 else r.sbagliati + 1 end,
        fermo_fino = case when r.sbagliati >= 4 then now() + interval '1 hour' else r.fermo_fino end where r.pilota = v_p.id;
    end if;
    -- niente errore qui: un errore annullerebbe anche il conto dei tentativi. Nessuna riga = non riconosciuto
    perform pg_sleep(1);
    return;
  end if;
  update public.piloti p set impronta = sha256(convert_to(p_nuovo, 'UTF8')) where p.id = v_p.id;
  update public.recuperi r set sbagliati = 0, usa_e_getta = case when v_usa then null else r.usa_e_getta end, scade = case when v_usa then null else r.scade end where r.pilota = v_p.id;
  return query select v_p.nome, v_p.volto, v_r.copia;
end $$;

-- dal cruscotto: un codice di recupero usa e getta per un pilota (va dato solo a lui, di persona o in privato)
create or replace function public.cruscotto_recupero(p_password text, p_nome text)
returns table (nome text, codice text, scade timestamptz, copia boolean)
language plpgsql security definer set search_path = '' as $$
declare
  k text; v_p public.piloti%rowtype; v_codice text := ''; v_alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  select c.impronta into k from public.cruscotto_chiave c where c.id;
  if k is null or p_password is null or extensions.crypt(p_password, k) <> k then
    perform pg_sleep(1);
    raise exception 'password' using errcode = '28P01';
  end if;
  select * into v_p from public.piloti p where p.chiave = public.chiave_nome(coalesce(p_nome, ''));
  if v_p.id is null then raise exception 'pilota sconosciuto'; end if;
  for i in 1..12 loop v_codice := v_codice || substr(v_alfabeto, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 32), 1); end loop;
  insert into public.recuperi as r (pilota, usa_e_getta, scade) values (v_p.id, extensions.crypt(v_codice, extensions.gen_salt('bf', 8)), now() + interval '7 days')
    on conflict (pilota) do update set usa_e_getta = excluded.usa_e_getta, scade = excluded.scade, sbagliati = 0, fermo_fino = 'epoch';
  return query select v_p.nome, substr(v_codice, 1, 4) || '-' || substr(v_codice, 5, 4) || '-' || substr(v_codice, 9, 4), now() + interval '7 days',
    exists (select 1 from public.recuperi r where r.pilota = v_p.id and r.copia is not null);
end $$;

revoke all on function public.proteggi_pilota(text, text, text), public.copia_pilota(text, text), public.pilota_protetto(text), public.recupera_pilota(text, text, text), public.cruscotto_recupero(text, text) from public;
grant execute on function public.proteggi_pilota(text, text, text), public.copia_pilota(text, text), public.pilota_protetto(text), public.recupera_pilota(text, text, text), public.cruscotto_recupero(text, text) to anon, authenticated;
