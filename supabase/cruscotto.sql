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

-- La password giusta, o fuori: la usano tutte le funzioni del cruscotto. Dal sito non si chiama da sola.
create or replace function public.cruscotto_controlla(p_password text) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  k text;
begin
  select c.impronta into k from public.cruscotto_chiave c where c.id;
  if k is null or p_password is null or extensions.crypt(p_password, k) <> k then
    perform pg_sleep(1);
    raise exception 'password' using errcode = '28P01';
  end if;
end $$;
revoke all on function public.cruscotto_controlla(text) from public, anon, authenticated;

-- Su che cosa si gioca. Niente di chi gioca: nessun pilota, nessun indirizzo, nessun codice. A fine corsa, una volta per
-- visita, il gioco manda solo tipo (telefono, tablet, computer), sistema, modello (su Android, come lo dice il telefono;
-- su iPhone Apple non lo dice), la qualità grafica e i fotogrammi al secondo medi. Qui diventano conteggi giorno per giorno.
create table if not exists public.dispositivi (
  giorno date not null default (now() at time zone 'Europe/Rome')::date,
  tipo text not null check (tipo in ('telefono', 'tablet', 'computer')),
  sistema text not null check (sistema in ('Android', 'iOS', 'Windows', 'macOS', 'Linux', 'ChromeOS', 'altro')),
  modello text not null default '' check (modello ~ '^[A-Za-z0-9 ._+-]{0,32}$'),
  qualita text not null check (qualita in ('minima', 'bassa', 'media', 'alta')),
  corse integer not null default 0,
  fps_somma integer not null default 0,
  primary key (giorno, tipo, sistema, modello, qualita)
);
alter table public.dispositivi enable row level security;
revoke all on public.dispositivi from anon, authenticated;

create or replace function public.conta_dispositivo(p_tipo text, p_sistema text, p_modello text, p_qualita text, p_fps integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.dispositivi as d (tipo, sistema, modello, qualita, corse, fps_somma)
    values (p_tipo, p_sistema, coalesce(p_modello, ''), p_qualita, 1, least(greatest(coalesce(p_fps, 0), 0), 240))
  on conflict (giorno, tipo, sistema, modello, qualita) do update set corse = d.corse + 1, fps_somma = d.fps_somma + excluded.fps_somma;
end $$;
revoke all on function public.conta_dispositivo(text, text, text, text, integer) from public;
grant execute on function public.conta_dispositivo(text, text, text, text, integer) to anon, authenticated;

-- I tempi che il cruscotto ha già guardato e tenuto: non tornano fra i sospetti (se il pilota migliora ancora, sì).
create table if not exists public.tempi_buoni (
  pilota bigint not null references public.piloti on delete cascade,
  gara text not null,
  tempo numeric(8, 2) not null,
  primary key (pilota, gara)
);
alter table public.tempi_buoni enable row level security;
revoke all on public.tempi_buoni from anon, authenticated;

-- Un tempo sospetto: 'cancella' lo toglie dalla classifica (il pilota resta), 'buono' lo tiene e non lo segnala più.
create or replace function public.cruscotto_tempo(p_password text, p_pilota bigint, p_gara text, p_azione text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform public.cruscotto_controlla(p_password);
  if p_azione = 'cancella' then
    delete from public.tempi t where t.pilota = p_pilota and t.gara = p_gara and t.giorno = 0;
    delete from public.tempi_buoni b where b.pilota = p_pilota and b.gara = p_gara;
  elsif p_azione = 'buono' then
    insert into public.tempi_buoni (pilota, gara, tempo)
      select t.pilota, t.gara, t.tempo from public.tempi t where t.pilota = p_pilota and t.gara = p_gara and t.giorno = 0
    on conflict (pilota, gara) do update set tempo = excluded.tempo;
  else
    raise exception 'azione sconosciuta';
  end if;
  return found;
end $$;
revoke all on function public.cruscotto_tempo(text, bigint, text, text) from public;
grant execute on function public.cruscotto_tempo(text, bigint, text, text) to anon, authenticated;

create or replace function public.cruscotto(p_password text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.cruscotto_controlla(p_password);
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
    -- su che cosa si gioca, negli ultimi 30 giorni (conta_dispositivo)
    'dispositivi', jsonb_build_object(
      'sistemi', (select coalesce(jsonb_agg(jsonb_build_object('tipo', x.tipo, 'sistema', x.sistema, 'corse', x.c, 'fps', x.f) order by x.c desc), '[]') from (
        select tipo, sistema, sum(corse) c, round(sum(fps_somma)::numeric / nullif(sum(corse), 0)) f from public.dispositivi
        where giorno > current_date - 30 group by tipo, sistema) x),
      'modelli', (select coalesce(jsonb_agg(jsonb_build_object('sistema', x.sistema, 'modello', x.modello, 'tipo', x.tipo, 'corse', x.c, 'fps', x.f, 'qualita', x.q) order by x.c desc), '[]') from (
        select sistema, modello, min(tipo) tipo, sum(corse) c, round(sum(fps_somma)::numeric / nullif(sum(corse), 0)) f,
          (select d2.qualita from public.dispositivi d2 where d2.sistema = d.sistema and d2.modello = d.modello and d2.giorno > current_date - 30
           group by d2.qualita order by sum(d2.corse) desc limit 1) q
        from public.dispositivi d where giorno > current_date - 30 and modello <> '' group by sistema, modello order by sum(corse) desc limit 40) x),
      'qualita', (select coalesce(jsonb_agg(jsonb_build_object('tipo', x.tipo, 'qualita', x.qualita, 'corse', x.c, 'fps', x.f)), '[]') from (
        select tipo, qualita, sum(corse) c, round(sum(fps_somma)::numeric / nullif(sum(corse), 0)) f from public.dispositivi
        where giorno > current_date - 30 group by tipo, qualita) x),
      'giorni', (select coalesce(jsonb_agg(jsonb_build_object('g', x.giorno, 'telefono', x.t, 'tablet', x.b, 'computer', x.c) order by x.giorno), '[]') from (
        select giorno, sum(corse) filter (where tipo = 'telefono') t, sum(corse) filter (where tipo = 'tablet') b, sum(corse) filter (where tipo = 'computer') c
        from public.dispositivi where giorno > current_date - 30 group by giorno) x)),
    -- i tempi da guardare: più di 140 km/h di media (con le curve di Lecco non si fanno), o più veloci del 15% di tutti
    -- gli altri quando almeno tre altri piloti hanno corso quella gara. Quelli già tenuti dal cruscotto non tornano.
    'sospetti', (select coalesce(jsonb_agg(jsonb_build_object('pilota', s.pilota, 'nome', s.nome, 'volto', s.volto, 'gara', s.gara, 'tempo', s.tempo,
        'auto', s.auto, 'meteo', s.meteo, 'quando', s.quando, 'kmh', s.kmh, 'altri', s.altri, 'secondo', s.secondo, 'gare', s.gare, 'creato', s.creato) order by s.quando desc), '[]') from (
      select t.pilota, p.nome, p.volto, p.creato, t.gara, t.tempo, t.auto, t.meteo, t.quando, round(g.metri / t.tempo * 3.6, 1) kmh,
        (select count(*) from public.tempi t2 where t2.gara = t.gara and t2.giorno = 0 and t2.pilota <> t.pilota) altri,
        (select min(t2.tempo) from public.tempi t2 where t2.gara = t.gara and t2.giorno = 0 and t2.pilota <> t.pilota) secondo,
        (select count(*) from public.tempi t3 where t3.pilota = t.pilota and t3.giorno = 0) gare
      from public.tempi t join public.piloti p on p.id = t.pilota join public.gare g on g.id = t.gara
      where t.giorno = 0 and not exists (select 1 from public.tempi_buoni b where b.pilota = t.pilota and b.gara = t.gara and b.tempo = t.tempo)) s
      where s.kmh > 140 or (s.altri >= 3 and s.tempo < 0.85 * s.secondo)),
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
