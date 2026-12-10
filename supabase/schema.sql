-- Central de Hielo · base de datos en Supabase
-- Se corre una vez en el editor SQL del proyecto. Se puede volver a correr sin romper nada.
--
-- Quién ve qué:
--   · Dueño y Administrador entran con correo y contraseña (Supabase Auth). Su rol se toma de
--     la tabla employees por su id de usuario (columna uid), no por el correo.
--   · Producción entra con su código y solo puede ver los pedidos de hoy y marcarlos (staff_*).
--   · Clientes entran con su código y solo ven y crean sus propios pedidos (client_*).
--   · Nadie sin sesión puede leer las tablas directamente.

create table if not exists public.clients   (k text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.orders    (k text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.production(k text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.settings  (k text primary key, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.employees (k text primary key, data jsonb not null, uid uuid unique, invite text unique,
                                             updated_at timestamptz not null default now());
create index if not exists orders_code_idx on public.orders ((data->>'code'));

create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['clients','orders','production','settings','employees'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Un administrador nuevo queda "invitado" con su código (ADM-XXXXXX) hasta que crea su cuenta.
create or replace function public.emp_invite() returns trigger language plpgsql as $$
begin
  if new.uid is null and new.data->>'role' = 'Administrador' and length(new.k) >= 9 then
    new.invite := upper(new.k);
  elsif new.data->>'role' is distinct from 'Administrador' and new.k <> 'DUENO' then
    new.invite := null;
  end if;
  return new;
end $$;
drop trigger if exists emp_invite on public.employees;
create trigger emp_invite before insert or update on public.employees for each row execute function public.emp_invite();

-- Rol de quien tiene la sesión abierta: 'Dueño', 'Administrador' o null.
create or replace function public.my_role() returns text language sql stable security definer set search_path = public as $$
  select data->>'role' from employees
  where uid = auth.uid() and data->>'role' in ('Dueño','Administrador') limit 1
$$;

-- Permisos de las tablas
do $$ declare t text; begin
  foreach t in array array['clients','orders','production'] loop
    execute format('drop policy if exists staff_all on public.%I', t);
    execute format('create policy staff_all on public.%I for all to authenticated using (public.my_role() is not null) with check (public.my_role() is not null)', t);
  end loop;
end $$;

drop policy if exists set_read  on public.settings;
drop policy if exists set_write on public.settings;
create policy set_read  on public.settings for select to authenticated using (public.my_role() is not null);
create policy set_write on public.settings for all to authenticated
  using (public.my_role() = 'Dueño' or (k = 'zones' and public.my_role() is not null))
  with check (public.my_role() = 'Dueño' or (k = 'zones' and public.my_role() is not null));

drop policy if exists emp_read on public.employees;
drop policy if exists emp_ins  on public.employees;
drop policy if exists emp_upd  on public.employees;
drop policy if exists emp_del  on public.employees;
create policy emp_read on public.employees for select to authenticated using (public.my_role() is not null);
create policy emp_ins  on public.employees for insert to authenticated with check (public.my_role() = 'Dueño');
create policy emp_upd  on public.employees for update to authenticated using (public.my_role() = 'Dueño') with check (public.my_role() = 'Dueño');
create policy emp_del  on public.employees for delete to authenticated using (public.my_role() = 'Dueño' and k <> 'DUENO');

grant usage on schema public to anon, authenticated;
revoke all on public.clients, public.orders, public.production, public.settings, public.employees from anon;
grant select, insert, update, delete on public.clients, public.orders, public.production, public.settings to authenticated;
grant insert, update, delete on public.employees to authenticated;
revoke select on public.employees from authenticated;
grant select (k, data, updated_at) on public.employees to authenticated;

-- Precios sin costo, para clientes
create or replace function public.prices_public() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_object_agg(e.key, jsonb_build_object('venta', (e.value->>'venta')::numeric, 'costo', 0))
                   from settings s, jsonb_each(s.data) e where s.k = 'prices'), '{}'::jsonb)
$$;

create or replace function public.order_total(o jsonb) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(coalesce((o->'items'->e.key->>'necesita')::numeric, 0) * (e.value->>'venta')::numeric), 0)
  from settings s, jsonb_each(s.data) e where s.k = 'prices'
$$;

-- Pedidos automáticos del día (una vez al día, hora de México)
create or replace function public.run_auto() returns void language plpgsql security definer set search_path = public as $$
declare
  tz text := 'America/Mexico_City';
  d date := (now() at time zone tz)::date;
  di text := (extract(isodow from d)::int - 1)::text;
  sod bigint := (extract(epoch from (d::timestamp at time zone tz)) * 1000)::bigint;
  t bigint; c record; it jsonb; items jsonb; oid text;
begin
  if exists (select 1 from settings where k = 'auto_run' and data #>> '{}' = d::text) then return; end if;
  insert into settings(k, data) values ('auto_run', to_jsonb(d::text)) on conflict (k) do update set data = excluded.data;
  t := least((extract(epoch from now()) * 1000)::bigint, sod + 6 * 3600000);
  for c in select k, data from clients where data->'auto'->di->>'on' = 'true' loop
    it := c.data->'auto'->di->'items';
    select jsonb_object_agg(s, jsonb_build_object('tiene', 0, 'necesita', coalesce((it->>s)::int, 0)))
      into items from unnest(array['5','3','2','1']) s;
    continue when (select sum((items->s->>'necesita')::int) from unnest(array['5','3','2','1']) s) = 0;
    continue when exists (select 1 from orders where data->>'code' = c.k and data->>'source' = 'auto'
      and (to_timestamp(coalesce(nullif(data->>'deliverAt', ''), data->>'ts')::bigint / 1000.0) at time zone tz)::date = d);
    oid := 'A-' || c.k || '-' || to_char(d, 'YYYYMMDD');
    insert into orders(k, data) values (oid, jsonb_build_object('id', oid, 'code', c.k, 'name', c.data->>'name', 'items', items,
      'total', 0, 'status', 'pendiente', 'ts', t, 'deliverAt', null, 'window', '', 'note', '', 'source', 'auto'))
      on conflict (k) do nothing;
    update orders set data = jsonb_set(data, '{total}', to_jsonb(order_total(data))) where k = oid;
  end loop;
end $$;

-- Clientes (con su código)
create or replace function public.client_load(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare ck text; cd jsonb;
begin
  perform run_auto();
  select k, data into ck, cd from clients where upper(k) = upper(trim(p_code));
  if ck is null then return null; end if;
  return jsonb_build_object('client', cd, 'prices', prices_public(),
    'orders', coalesce((select jsonb_agg(data) from orders where data->>'code' = ck), '[]'::jsonb));
end $$;

create or replace function public.client_sync(p_code text, p_orders jsonb, p_deleted jsonb, p_client jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare ck text; cname text; o jsonb; nd jsonb;
begin
  select k, data->>'name' into ck, cname from clients where upper(k) = upper(trim(p_code));
  if ck is null then raise exception 'codigo no valido'; end if;
  for o in select * from jsonb_array_elements(coalesce(p_orders, '[]'::jsonb)) loop
    continue when o->>'id' is null or length(o->>'id') > 40 or exists (select 1 from orders where k = o->>'id');
    nd := jsonb_build_object('id', o->>'id', 'code', ck, 'name', cname, 'items', o->'items', 'status', 'pendiente',
      'ts', (extract(epoch from now()) * 1000)::bigint, 'deliverAt', o->'deliverAt', 'window', coalesce(o->>'window', ''),
      'note', left(coalesce(o->>'note', ''), 300), 'source', 'app', 'total', 0);
    nd := jsonb_set(nd, '{total}', to_jsonb(order_total(nd)));
    insert into orders(k, data) values (o->>'id', nd);
  end loop;
  delete from orders where k in (select jsonb_array_elements_text(coalesce(p_deleted, '[]'::jsonb)))
    and data->>'code' = ck and data->>'status' <> 'entregado';
  if p_client is not null then
    update clients set data = data || jsonb_strip_nulls(jsonb_build_object('auto', p_client->'auto', 'favs', p_client->'favs')) where k = ck;
  end if;
end $$;

-- Producción (con su código)
create or replace function public.staff_load(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare ed jsonb; since bigint; tz text := 'America/Mexico_City';
begin
  select data into ed from employees where upper(k) = upper(trim(p_code)) and k <> 'DUENO';
  if ed is null then return null; end if;
  if ed->>'role' <> 'Producción' then return jsonb_build_object('employee', ed); end if;
  perform run_auto();
  since := (extract(epoch from ((((now() at time zone tz)::date) - 1)::timestamp at time zone tz)) * 1000)::bigint;
  return jsonb_build_object('employee', ed, 'orders', coalesce((select jsonb_agg(data || '{"total":0}'::jsonb) from orders
    where coalesce(nullif(data->>'deliverAt', '')::bigint, (data->>'ts')::bigint) >= since), '[]'::jsonb));
end $$;

create or replace function public.staff_sync(p_code text, p_orders jsonb) returns void language plpgsql security definer set search_path = public as $$
declare o jsonb;
begin
  if not exists (select 1 from employees where upper(k) = upper(trim(p_code)) and data->>'role' = 'Producción') then
    raise exception 'codigo no valido';
  end if;
  for o in select * from jsonb_array_elements(coalesce(p_orders, '[]'::jsonb)) loop
    update orders set data = data || jsonb_build_object('prepared', coalesce((o->>'prepared')::boolean, false),
      'status', case when o->>'status' in ('pendiente','entregado') then o->>'status' else data->>'status' end)
    where k = o->>'id';
  end loop;
end $$;

-- Un administrador invitado liga su cuenta nueva con su código
create or replace function public.claim_invite(p_code text) returns text language plpgsql security definer set search_path = public as $$
declare r text;
begin
  if auth.uid() is null then return null; end if;
  select data->>'role' into r from employees where uid = auth.uid() limit 1;
  if r is not null then return r; end if;
  update employees set uid = auth.uid(), invite = null
    where invite = upper(trim(p_code)) and uid is null and length(invite) >= 9
    returning data->>'role' into r;
  return r;
end $$;

revoke execute on function public.prices_public(), public.order_total(jsonb), public.run_auto(), public.my_role(),
  public.claim_invite(text), public.client_load(text), public.client_sync(text, jsonb, jsonb, jsonb),
  public.staff_load(text), public.staff_sync(text, jsonb) from public, anon, authenticated;
grant execute on function public.client_load(text), public.client_sync(text, jsonb, jsonb, jsonb),
  public.staff_load(text), public.staff_sync(text, jsonb) to anon, authenticated;
grant execute on function public.run_auto(), public.my_role(), public.claim_invite(text) to authenticated;

-- Datos iniciales
insert into public.settings(k, data) values
  ('prices', '{"5":{"venta":35,"costo":18},"3":{"venta":22,"costo":12},"2":{"venta":16,"costo":9},"1":{"venta":9,"costo":5}}'),
  ('zones',  '["Centro","Brisas","Miramar","Elias Zamora"]')
on conflict (k) do nothing;
insert into public.employees(k, data) values ('DUENO', '{"name":"Jaime Topete","role":"Dueño","code":""}') on conflict (k) do nothing;

-- Cambios en vivo para el panel
do $$ declare t text; begin
  foreach t in array array['clients','orders','production','settings'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
