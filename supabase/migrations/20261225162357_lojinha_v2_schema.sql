-- Lojinha da Del v2.0 — pending approval. No users or customer data seeded.
begin;
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 180),
  created_at timestamptz not null default now()
);
create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check(role in ('owner','operator')),
  primary key(store_id,user_id)
);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  code text not null check(char_length(btrim(code)) between 1 and 80),
  deadline date not null,
  ship_by_at timestamptz,
  stage smallint not null default 0 check(stage between 0 and 3),
  source text not null default 'manual' check(source in ('manual','shopee')),
  shopee_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index orders_code_unique on public.orders(store_id, lower(btrim(code)));
create index orders_deadline_idx on public.orders(store_id,deadline,code);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  name text not null check(char_length(btrim(name)) between 1 and 180),
  variant text not null default '' check(char_length(variant) <= 180),
  qty integer not null check(qty between 1 and 9999),
  sku text
);
create index items_order_idx on public.order_items(order_id);
create table public.order_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check(char_length(action) between 1 and 260),
  at timestamptz not null default now()
);
create index history_order_idx on public.order_history(order_id,at desc);
create table public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  success boolean,
  imported_count integer not null default 0 check(imported_count>=0),
  error_code text
);
create index sync_logs_store_idx on public.sync_logs(store_id,started_at desc);

-- RLS on every application table; API role privileges explicitly limited.
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_history enable row level security;
alter table public.sync_logs enable row level security;
revoke all on public.stores,public.store_members,public.orders,public.order_items,public.order_history,public.sync_logs from PUBLIC, anon, authenticated;
grant select on public.stores,public.store_members,public.orders,public.order_items,public.order_history,public.sync_logs to authenticated;
grant all on public.stores,public.store_members,public.orders,public.order_items,public.order_history,public.sync_logs to service_role;

-- No recursive membership policies: fixed search_path and auth.uid() scope.
create function public.del_is_member(p_store uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists(select 1 from public.store_members m where m.store_id=p_store and m.user_id=(select auth.uid())) $$;
revoke all on function public.del_is_member(uuid) from PUBLIC,anon,authenticated;
grant execute on function public.del_is_member(uuid) to authenticated;

create policy stores_read on public.stores for select to authenticated using (public.del_is_member(id));
create policy memberships_read on public.store_members for select to authenticated using (user_id=(select auth.uid()));
create policy orders_read on public.orders for select to authenticated using (public.del_is_member(store_id));
create policy items_read on public.order_items for select to authenticated using (
  exists(select 1 from public.orders o where o.id=order_id and public.del_is_member(o.store_id))
);
create policy history_read on public.order_history for select to authenticated using (
  exists(select 1 from public.orders o where o.id=order_id and public.del_is_member(o.store_id))
);
create policy sync_read on public.sync_logs for select to authenticated using (public.del_is_member(store_id));

-- Writes only via checked RPCs (atomic order + items + audit log).
create function public.del_create_order(p_store uuid,p_code text,p_deadline date,p_items jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_id uuid; item jsonb;
begin
  if auth.uid() is null or not public.del_is_member(p_store) then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_code is null or char_length(btrim(p_code)) not between 1 and 80 or p_deadline is null then raise exception 'Pedido inválido'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Itens inválidos'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Quantidade de itens inválida'; end if;
  insert into public.orders(store_id,code,deadline,source) values(p_store,btrim(p_code),p_deadline,'manual') returning id into new_id;
  for item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(item->'name') is distinct from 'string' or jsonb_typeof(item->'variant') is distinct from 'string' or jsonb_typeof(item->'qty') is distinct from 'number' or (item->>'qty') !~ '^[0-9]+$' then raise exception 'Peça inválida'; end if;
    insert into public.order_items(order_id,name,variant,qty) values(new_id,btrim(item->>'name'),btrim(item->>'variant'),(item->>'qty')::integer);
  end loop;
  insert into public.order_history(order_id,actor_id,action) values(new_id,auth.uid(),'Pedido cadastrado manualmente');
  return new_id;
end $$;
revoke all on function public.del_create_order(uuid,text,date,jsonb) from PUBLIC,anon,authenticated;
grant execute on function public.del_create_order(uuid,text,date,jsonb) to authenticated;

create function public.del_set_stage(p_store uuid,p_code text,p_expected smallint,p_step smallint,p_checked boolean)
returns smallint language plpgsql security definer set search_path = ''
as $$
declare target public.orders%rowtype; next_stage smallint; labels text[]:=array['A produzir','Produzido','Embalado','Enviado']; action_text text;
begin
  if auth.uid() is null or not public.del_is_member(p_store) then raise exception 'Acesso negado' using errcode='42501'; end if;
  if p_expected is null or p_step is null or p_checked is null or p_step not between 1 and 3 then raise exception 'Etapa inválida'; end if;
  select * into target from public.orders o where o.store_id=p_store and o.code=p_code for update;
  if not found then raise exception 'Pedido não encontrado'; end if;
  if target.stage<>p_expected then raise exception 'Pedido alterado em outro dispositivo. Atualize o painel.'; end if;
  if p_checked then
    if p_step<>target.stage+1 then raise exception 'Complete a etapa anterior primeiro.'; end if;
    next_stage:=p_step;
    action_text:='Etapa concluída: '||labels[next_stage+1];
  else
    if p_step>target.stage then raise exception 'Etapa não concluída.'; end if;
    next_stage:=p_step-1;
    action_text:='Correção: '||labels[target.stage+1]||' → '||labels[next_stage+1];
  end if;
  update public.orders set stage=next_stage,updated_at=now() where id=target.id;
  insert into public.order_history(order_id,actor_id,action) values(target.id,auth.uid(),action_text);
  return next_stage;
end $$;
revoke all on function public.del_set_stage(uuid,text,smallint,smallint,boolean) from PUBLIC,anon,authenticated;
grant execute on function public.del_set_stage(uuid,text,smallint,smallint,boolean) to authenticated;
commit;
