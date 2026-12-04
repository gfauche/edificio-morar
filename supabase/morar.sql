-- Directorio de negocios del Edificio Morar · esquema completo de Supabase (v3)
-- Proyecto: xutpmanfpvqubsjkjkul. Ejecutar en Supabase > SQL Editor.
-- Es idempotente: se puede correr más de una vez sin perder datos.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.morar_negocios (
  id             text primary key,                      -- slug negocio-dpto (lo genera morar_registrar)
  edificio       text not null default 'edificio-morar',
  negocio        text not null,
  vecino         text,
  rubro          text,
  servicios      text,
  dpto           text,
  redes          jsonb not null default '[]'::jsonb,    -- lista de URLs http(s), máximo 5
  linktree_url   text,
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Hash del código de edición (nunca se guarda el código en claro)
alter table public.morar_negocios
  add column if not exists codigo_edicion_hash text;

create index if not exists morar_negocios_edificio_activo_idx on public.morar_negocios (edificio, activo);
create index if not exists morar_negocios_rubro_idx           on public.morar_negocios (rubro);

-- actualizado_en automático
create or replace function public.morar_set_actualizado_en()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

drop trigger if exists morar_negocios_set_actualizado_en on public.morar_negocios;
create trigger morar_negocios_set_actualizado_en
  before update on public.morar_negocios
  for each row execute function public.morar_set_actualizado_en();

-- ---------- Seguridad ----------
alter table public.morar_negocios enable row level security;

-- Lectura pública solo de fichas activas
drop policy if exists "morar_lectura_publica_activos" on public.morar_negocios;
create policy "morar_lectura_publica_activos"
  on public.morar_negocios for select
  to anon, authenticated
  using (activo = true);

-- Sin políticas de INSERT/UPDATE/DELETE para anon/authenticated.
-- Además, privilegios por columna: anon NO puede leer codigo_edicion_hash.
revoke all on public.morar_negocios from anon, authenticated;
grant select (id, edificio, negocio, vecino, rubro, servicios, dpto, redes,
              linktree_url, activo, creado_en, actualizado_en)
  on public.morar_negocios to anon, authenticated;

-- ---------- Alta: genera el código de edición ----------
-- Solo la llama morar_registrar (y service_role). Nunca anon directamente.
-- Devuelve el código EN CLARO una sola vez: mostrarlo al vecino y no guardarlo.
create or replace function public.morar_generar_codigo(p_id text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_codigo text := upper(encode(extensions.gen_random_bytes(5), 'hex'));  -- 10 caracteres
begin
  update public.morar_negocios
     set codigo_edicion_hash = extensions.crypt(v_codigo, extensions.gen_salt('bf'))
   where id = p_id;
  if not found then
    raise exception 'ficha no encontrada';
  end if;
  return v_codigo;
end;
$$;
revoke all on function public.morar_generar_codigo(text) from public, anon, authenticated;
grant execute on function public.morar_generar_codigo(text) to service_role;

-- ---------- Edición por el dueño (con su código) ----------
-- Solo cambia campos de una lista blanca. Devuelve true si el código era correcto.
create or replace function public.morar_actualizar(p_id text, p_codigo text, p_cambios jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_n int;
begin
  update public.morar_negocios m
     set negocio      = coalesce(nullif(btrim(p_cambios->>'negocio'), ''), m.negocio),
         vecino       = coalesce(p_cambios->>'vecino',       m.vecino),
         rubro        = coalesce(p_cambios->>'rubro',        m.rubro),
         servicios    = coalesce(p_cambios->>'servicios',    m.servicios),
         dpto         = coalesce(p_cambios->>'dpto',         m.dpto),
         redes        = coalesce(p_cambios->'redes',         m.redes),
         linktree_url = coalesce(p_cambios->>'linktree_url', m.linktree_url)
   where m.id = p_id
     and m.activo
     and m.codigo_edicion_hash is not null
     and m.codigo_edicion_hash = extensions.crypt(p_codigo, m.codigo_edicion_hash);
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$$;

-- ---------- Retiro de la ficha por el dueño (la oculta, no la borra) ----------
create or replace function public.morar_retirar(p_id text, p_codigo text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_n int;
begin
  update public.morar_negocios m
     set activo = false
   where m.id = p_id
     and m.activo
     and m.codigo_edicion_hash is not null
     and m.codigo_edicion_hash = extensions.crypt(p_codigo, m.codigo_edicion_hash);
  get diagnostics v_n = row_count;
  return v_n = 1;
end;
$$;

revoke all on function public.morar_actualizar(text, text, jsonb) from public;
revoke all on function public.morar_retirar(text, text)           from public;
grant execute on function public.morar_actualizar(text, text, jsonb) to anon, authenticated, service_role;
grant execute on function public.morar_retirar(text, text)           to anon, authenticated, service_role;

-- ---------- Alta pública desde registro.html ----------
-- La llama la web con la clave publicable. Valida, limita 30 altas por hora,
-- filtra redes (solo http/https, máx. 5), crea el id y devuelve el código UNA vez.
-- Campo trampa: el formulario tiene un input oculto "web"; si llega lleno es un bot.
create or replace function public.morar_registrar(p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_negocio text := left(btrim(coalesce(p_datos->>'negocio','')), 80);
  v_vecino  text := left(btrim(coalesce(p_datos->>'vecino','')), 60);
  v_rubro   text := left(btrim(coalesce(p_datos->>'rubro','')), 300);
  v_serv    text := left(btrim(coalesce(p_datos->>'servicios','')), 220);
  v_dpto    text := left(btrim(coalesce(p_datos->>'dpto','')), 20);
  v_redes   jsonb := '[]'::jsonb;
  v_base    text;
  v_id      text;
  v_i       int := 1;
  v_codigo  text;
  v_row     public.morar_negocios;
begin
  -- campo trampa: los humanos no lo ven; si viene lleno es un bot
  if btrim(coalesce(p_datos->>'web','')) <> '' then
    raise exception 'solicitud rechazada';
  end if;
  if coalesce(p_datos->>'consentimiento','false') <> 'true' then
    raise exception 'falta la autorizacion';
  end if;
  if v_negocio = '' or v_vecino = '' or v_rubro = '' or v_serv = '' or v_dpto = '' then
    raise exception 'faltan campos obligatorios';
  end if;
  if (select count(*) from public.morar_negocios where creado_en > now() - interval '1 hour') >= 30 then
    raise exception 'demasiados registros, intenta mas tarde';
  end if;

  if jsonb_typeof(p_datos->'redes') = 'array' then
    select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) into v_redes
      from (select t.e from jsonb_array_elements_text(p_datos->'redes') as t(e)
             where t.e ~* '^https?://' and length(t.e) <= 300 limit 5) s;
  end if;

  v_base := left(trim(both '-' from regexp_replace(translate(lower(v_negocio),'áéíóúüñ','aeiouun'),'[^a-z0-9]+','-','g')), 40)
            || '-' ||
            left(trim(both '-' from regexp_replace(translate(lower(v_dpto),'áéíóúüñ','aeiouun'),'[^a-z0-9]+','-','g')), 12);
  v_id := v_base;
  while exists (select 1 from public.morar_negocios where id = v_id) loop
    v_i := v_i + 1;
    v_id := v_base || '-' || v_i;
  end loop;

  insert into public.morar_negocios (id, negocio, vecino, rubro, servicios, dpto, redes)
  values (v_id, v_negocio, v_vecino, v_rubro, v_serv, v_dpto, v_redes)
  returning * into v_row;

  v_codigo := public.morar_generar_codigo(v_id);

  return jsonb_build_object('ok', true, 'codigo', v_codigo,
    'negocio', jsonb_build_object('id', v_row.id, 'negocio', v_row.negocio, 'vecino', v_row.vecino,
      'rubro', v_row.rubro, 'servicios', v_row.servicios, 'dpto', v_row.dpto, 'redes', v_row.redes));
end;
$$;
revoke all on function public.morar_registrar(jsonb) from public;
grant execute on function public.morar_registrar(jsonb) to anon, authenticated, service_role;

-- ---------- Tareas de administrador (correr a mano en el SQL Editor) ----------
-- Ver todas las fichas, también las retiradas:
--   select id, negocio, dpto, activo, creado_en from public.morar_negocios order by creado_en;
-- Ocultar una ficha (spam o pedido del vecino sin código):
--   update public.morar_negocios set activo = false where id = 'ID';
-- Reactivar una ficha:
--   update public.morar_negocios set activo = true where id = 'ID';
-- Dar un código nuevo a un vecino que perdió el suyo (muestra el código una sola vez):
--   select public.morar_generar_codigo('ID');
