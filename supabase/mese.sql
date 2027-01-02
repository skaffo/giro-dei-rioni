-- Il campionato del mese: gli stessi punti della classifica a punti (gare contro i piloti del computer e coppe), ma si
-- riparte da zero il primo di ogni mese (ora di Lecco). Di ogni gara conta il risultato migliore fatto in quel mese.
-- Si lancia una volta sola nell'SQL Editor di Supabase, dopo schema.sql; rilanciarlo non fa danni.

create table if not exists public.risultati_mese (
  pilota bigint not null references public.piloti on delete cascade,
  mese text not null check (mese ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'), -- «2027-01»
  gara text not null check (gara ~ '^[a-z0-9-]{2,24}$'),
  posto smallint not null check (posto between 1 and 8),
  livello smallint not null check (livello between 1 and 3),
  auto text not null check (auto ~ '^[a-z0-9-]{2,24}$'),
  punti integer generated always as ((array[10, 8, 6, 5, 4, 3, 2, 1])[posto] * livello * (case when gara like 'coppa-%' then 3 else 1 end)) stored,
  quando timestamptz not null default now(),
  primary key (pilota, mese, gara)
);
create index if not exists risultati_mese_mese on public.risultati_mese (mese);
alter table public.risultati_mese enable row level security;
alter table public.piloti add column if not exists ultimo_mese timestamptz not null default 'epoch';

-- il mese di adesso a Lecco
create or replace function public.mese_di_lecco() returns text language sql stable set search_path = '' as $$
  select to_char(now() at time zone 'Europe/Rome', 'YYYY-MM');
$$;

-- I risultati del mese di un pilota: entrano solo nel mese in corso (quelli rimasti indietro dal mese prima si scartano).
create or replace function public.invia_mese(p_codice text, p_nome text, p_volto text, p_mese text, p_risultati jsonb)
returns table (posizione bigint, piloti bigint, punti bigint)
language plpgsql security definer set search_path = '' as $$
declare v_pilota bigint; v_ultimo timestamptz; r jsonb; v_gara text; v_mese text := public.mese_di_lecco(); v_punti bigint;
begin
  if p_mese is distinct from v_mese then raise exception 'mese passato'; end if;
  if p_risultati is null or jsonb_typeof(p_risultati) <> 'array' or jsonb_array_length(p_risultati) not between 1 and 60 then raise exception 'risultati non validi'; end if;
  v_pilota := public.iscrivi(p_codice, p_nome, p_volto);
  select p.ultimo_mese into v_ultimo from public.piloti p where p.id = v_pilota;
  if v_ultimo > now() - interval '5 seconds' then raise exception 'troppi invii'; end if;
  update public.piloti p set ultimo_mese = now() where p.id = v_pilota;
  for r in select x from jsonb_array_elements(p_risultati) x loop
    v_gara := r->>'gara';
    if v_gara is null or not (v_gara = any (array['coppa-lago', 'coppa-ferro', 'coppa-monti', 'coppa-resegone', 'coppa-territorio', 'coppa-rioni', 'coppa-lario', 'coppa-valsassina', 'coppa-brianza', 'coppa-adda', 'coppa-ramo']) or exists (select 1 from public.gare g where g.id = v_gara)) then raise exception 'gara sconosciuta'; end if;
    if coalesce(r->>'posto', '') !~ '^[1-8]$' or coalesce(r->>'livello', '') !~ '^[1-3]$' then raise exception 'risultati non validi'; end if;
    insert into public.risultati_mese as t (pilota, mese, gara, posto, livello, auto) values (v_pilota, v_mese, v_gara, (r->>'posto')::smallint, (r->>'livello')::smallint, r->>'auto')
      on conflict (pilota, mese, gara) do update set posto = excluded.posto, livello = excluded.livello, auto = excluded.auto, quando = now()
      where excluded.punti > t.punti;
  end loop;
  select sum(t.punti) into v_punti from public.risultati_mese t where t.pilota = v_pilota and t.mese = v_mese;
  return query select 1 + count(*) filter (where s.somma > v_punti), count(*), v_punti
    from (select sum(t.punti) as somma from public.risultati_mese t where t.mese = v_mese group by t.pilota) s;
end $$;

-- La classifica di un mese (senza mese: quello in corso), come classifica_punti. A pari punti conta chi ha vinto di più.
create or replace function public.classifica_mese(p_mese text default null, p_quanti integer default 50, p_codice text default null)
returns table (posizione bigint, nome text, volto text, punti bigint, vittorie bigint, gare bigint, mio boolean, piloti bigint, mese text)
language sql stable security definer set search_path = '' as $$
  with quale as (select coalesce(p_mese, public.mese_di_lecco()) as m),
  somme as (select t.pilota, sum(t.punti) as punti, count(*) filter (where t.posto = 1) as vittorie, count(*) as gare
    from public.risultati_mese t, quale where t.mese = quale.m group by t.pilota),
  tutti as (
    select rank() over (order by s.punti desc, s.vittorie desc) as posizione, p.nome, p.volto, s.punti, s.vittorie, s.gare,
      coalesce(p.impronta = sha256(convert_to(p_codice, 'UTF8')), false) as mio, count(*) over () as piloti
    from somme s join public.piloti p on p.id = s.pilota
  ), righe as (select *, row_number() over (order by tutti.posizione, tutti.nome) as riga from tutti)
  select r.posizione, r.nome, r.volto, r.punti, r.vittorie, r.gare, r.mio, r.piloti, (select m from quale) from righe r
  where r.riga <= least(greatest(coalesce(p_quanti, 50), 1), 100) or r.mio order by r.riga;
$$;

revoke all on function public.mese_di_lecco() from public, anon, authenticated;
revoke all on function public.invia_mese(text, text, text, text, jsonb), public.classifica_mese(text, integer, text) from public;
grant execute on function public.invia_mese(text, text, text, text, jsonb), public.classifica_mese(text, integer, text) to anon, authenticated;
