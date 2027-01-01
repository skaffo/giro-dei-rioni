-- Il cruscotto di chi gestisce Quel Ramo (pagina cruscotto.html): tutti i piloti e i numeri del gioco, dietro una password.
--
-- Si incolla tutto in Supabase > SQL Editor > New query e si preme Run (dopo schema.sql). Si può rilanciare.
-- Poi, sempre nell'SQL Editor e SOLO lì, si sceglie la password con:
--     select public.imposta_password_cruscotto('una password lunga, solo tua');
-- (rilanciandolo la si cambia). La password non va mai nel codice del sito, che è pubblico: nel database ne resta
-- solo l'impronta bcrypt, e la pagina la manda a ogni richiesta. Una password sbagliata fa aspettare un secondo.
-- Dal cruscotto non esce mai il codice segreto dei piloti: solo nome, volto, date e risultati, come nelle classifiche.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.cruscotto_chiave (
  id boolean primary key default true check (id),
  impronta text not null,
  cambiata timestamptz not null default now()
);
alter table public.cruscotto_chiave enable row level security;
revoke all on public.cruscotto_chiave from anon, authenticated;

create or replace function public.imposta_password_cruscotto(p_password text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(coalesce(p_password, '')) < 12 then raise exception 'Almeno 12 caratteri'; end if;
  insert into public.cruscotto_chiave (id, impronta) values (true, extensions.crypt(p_password, extensions.gen_salt('bf', 10)))
  on conflict (id) do update set impronta = excluded.impronta, cambiata = now();
  return 'Password del cruscotto impostata';
end $$;
-- solo dall'SQL Editor (che entra come proprietario del database), mai dal sito
revoke all on function public.imposta_password_cruscotto(text) from public, anon, authenticated;

create or replace function public.cruscotto(p_password text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  k text;
begin
  select c.impronta into k from public.cruscotto_chiave c where c.id;
  if k is null or p_password is null or extensions.crypt(p_password, k) <> k then
    perform pg_sleep(1);
    raise exception 'password' using errcode = '28P01';
  end if;
  return jsonb_build_object(
    'ora', now(),
    'piloti', (select count(*) from public.piloti),
    'nuovi_7', (select count(*) from public.piloti where creato > now() - interval '7 days'),
    'nuovi_30', (select count(*) from public.piloti where creato > now() - interval '30 days'),
    'attivi_1', (select count(*) from public.piloti where greatest(ultimo_invio, ultimi_punti) > now() - interval '1 day'),
    'attivi_7', (select count(*) from public.piloti where greatest(ultimo_invio, ultimi_punti) > now() - interval '7 days'),
    'attivi_30', (select count(*) from public.piloti where greatest(ultimo_invio, ultimi_punti) > now() - interval '30 days'),
    -- chi si è iscritto da almeno 7 giorni ed è tornato dopo la prima settimana
    'fedeli', (select count(*) from public.piloti where creato < now() - interval '7 days' and greatest(ultimo_invio, ultimi_punti) > creato + interval '7 days'),
    'vecchi', (select count(*) from public.piloti where creato < now() - interval '7 days'),
    'tempi', (select count(*) from public.tempi),
    'risultati', (select count(*) from public.risultati),
    -- giorno per giorno, gli ultimi 60: piloti nuovi e tempi/risultati mandati
    'giorni', (select coalesce(jsonb_agg(jsonb_build_object('g', g.giorno, 'nuovi', g.nuovi, 'tempi', g.tempi, 'risultati', g.ris) order by g.giorno), '[]')
      from (select d::date as giorno,
              (select count(*) from public.piloti p where p.creato::date = d::date) as nuovi,
              (select count(*) from public.tempi t where t.quando::date = d::date) as tempi,
              (select count(*) from public.risultati r where r.quando::date = d::date) as ris
            from generate_series(current_date - 59, current_date, interval '1 day') d) g),
    -- le gare: quanti ci hanno messo un tempo, il record e di chi
    'gare', (select coalesce(jsonb_agg(x order by x->>'piloti' desc), '[]') from (
      select jsonb_build_object('gara', t.gara, 'piloti', count(distinct t.pilota), 'tempi', count(*), 'record', min(t.tempo),
        'di', (select p.nome from public.tempi t2 join public.piloti p on p.id = t2.pilota where t2.gara = t.gara and t2.giorno = 0 order by t2.tempo, t2.quando limit 1),
        'ultimo', max(t.quando)) as x
      from public.tempi t where t.giorno = 0 group by t.gara) q),
    'auto', (select coalesce(jsonb_agg(jsonb_build_object('auto', a.auto, 'volte', a.n) order by a.n desc), '[]')
      from (select auto, count(*) n from (select auto from public.tempi union all select auto from public.risultati) u group by auto order by count(*) desc limit 15) a),
    'meteo', (select coalesce(jsonb_object_agg(m.meteo, m.n), '{}') from (select meteo, count(*) n from public.tempi group by meteo) m),
    'sfide', (select coalesce(jsonb_agg(jsonb_build_object('giorno', s.giorno, 'piloti', s.n) order by s.giorno desc), '[]')
      from (select giorno, count(*) n from public.tempi where giorno > 0 group by giorno order by giorno desc limit 14) s),
    -- chi torna: piloti visti almeno un giorno dopo l'iscrizione
    'tornati', (select count(*) from public.piloti where greatest(ultimo_invio, ultimi_punti) > creato + interval '1 day'),
    -- quando si gioca (ora di Lecco): per ora del giorno e per giorno della settimana (1 lunedì … 7 domenica), tempi e risultati insieme
    'ore', (select coalesce(jsonb_agg(jsonb_build_object('h', h.h, 'n', h.n) order by h.h), '[]') from (
      select extract(hour from quando at time zone 'Europe/Rome')::int as h, count(*) n from (select quando from public.tempi union all select quando from public.risultati) u group by 1) h),
    'settimana', (select coalesce(jsonb_agg(jsonb_build_object('d', w.d, 'n', w.n) order by w.d), '[]') from (
      select extract(isodow from quando at time zone 'Europe/Rome')::int as d, count(*) n from (select quando from public.tempi union all select quando from public.risultati) u group by 1) w),
    'livelli', (select coalesce(jsonb_object_agg(l.livello, l.n), '{}') from (select livello, count(*) n from public.risultati group by livello) l),
    -- i primi cinque tempi di ogni gara, con l'auto
    'primi', (select coalesce(jsonb_object_agg(q.gara, q.l), '{}') from (
      select r.gara, jsonb_agg(jsonb_build_object('nome', r.nome, 'tempo', r.tempo, 'auto', r.auto, 'meteo', r.meteo, 'quando', r.quando) order by r.tempo) l
      from (select t.gara, p.nome, t.tempo, t.auto, t.meteo, t.quando, row_number() over (partition by t.gara order by t.tempo, t.quando) k
            from public.tempi t join public.piloti p on p.id = t.pilota where t.giorno = 0) r where r.k <= 5 group by r.gara) q),
    -- le gare contro i piloti (non le coppe): quanti le hanno finite, quanti vinte
    'contro', (select coalesce(jsonb_agg(jsonb_build_object('gara', c.gara, 'finite', c.n, 'vinte', c.v)), '[]') from (
      select gara, count(*) n, count(*) filter (where posto = 1) v from public.risultati where gara not like 'coppa-%' group by gara) c),
    -- le coppe: quanti le hanno finite e quanti le hanno vinte
    'coppe', (select coalesce(jsonb_agg(jsonb_build_object('coppa', c.gara, 'finite', c.n, 'vinte', c.v) order by c.n desc), '[]') from (
      select gara, count(*) n, count(*) filter (where posto = 1) v from public.risultati where gara like 'coppa-%' group by gara) c),
    -- i piloti con più podi nelle classifiche dei tempi (primo, secondo o terzo in una gara)
    'podi', (select coalesce(jsonb_agg(jsonb_build_object('nome', x.nome, 'volto', x.volto, 'podi', x.podi, 'primi', x.primi) order by x.podi desc, x.primi desc), '[]') from (
      select p.nome, p.volto, count(*) podi, count(*) filter (where r.posto = 1) primi
      from (select t.pilota, rank() over (partition by t.gara order by t.tempo) posto from public.tempi t where t.giorno = 0) r
      join public.piloti p on p.id = r.pilota where r.posto <= 3 group by p.nome, p.volto order by count(*) desc, count(*) filter (where r.posto = 1) desc limit 10) x),
    -- tutti i piloti, dal più recente
    'elenco', (select coalesce(jsonb_agg(e order by e->>'visto' desc), '[]') from (
      select jsonb_build_object('nome', p.nome, 'volto', p.volto, 'creato', p.creato, 'visto', greatest(p.ultimo_invio, p.ultimi_punti),
        'gare', (select count(*) from public.tempi t where t.pilota = p.id and t.giorno = 0),
        'sfide', (select count(*) from public.tempi t where t.pilota = p.id and t.giorno > 0),
        'punti', coalesce((select sum(r.punti) from public.risultati r where r.pilota = p.id), 0),
        'vittorie', (select count(*) from public.risultati r where r.pilota = p.id and r.posto = 1),
        'record', (select count(*) from public.tempi t where t.pilota = p.id and t.giorno = 0 and not exists (
          select 1 from public.tempi t2 where t2.gara = t.gara and t2.giorno = 0 and (t2.tempo < t.tempo or (t2.tempo = t.tempo and t2.quando < t.quando)))),
        'auto', (select t.auto from public.tempi t where t.pilota = p.id group by t.auto order by count(*) desc limit 1)) as e
      from public.piloti p) q)
  );
end $$;
revoke all on function public.cruscotto(text) from public;
grant execute on function public.cruscotto(text) to anon, authenticated;
