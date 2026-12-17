-- Rauls Métodos — schema inicial para Supabase.
-- Execute no SQL Editor do projeto Supabase.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'owner')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'RAULS MÉTODOS',
  tagline text not null default 'Conhecimento. Estratégia. Resultado.',
  announcement text not null default 'CONTEÚDO DIGITAL • PEDIDOS PELO WHATSAPP',
  hero_title text not null default 'CONHECIMENTO É PODER.',
  hero_highlight text not null default 'ESTRATÉGIA É DIFERENCIAL.',
  hero_description text not null default 'Conteúdos digitais organizados para ampliar sua visão sobre segurança financeira, prevenção a fraudes e negócios digitais.',
  hero_button text not null default 'EXPLORAR CONTEÚDOS',
  hero_image text not null default '/images/hero.jpg',
  logo_image text not null default '/images/logo-rauls.jpg',
  whatsapp text not null default '',
  support_text text not null default 'Atendimento pelo WhatsApp',
  footer_description text not null default 'Conteúdo, estratégia e informação para decisões mais conscientes no ambiente digital.',
  instagram_url text not null default '',
  pix_note text not null default 'O pagamento é combinado pelo WhatsApp e confirmado manualmente.',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  kind text not null default 'method' check (kind in ('method', 'support')),
  short_description text not null default '',
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  stock integer null check (stock is null or stock >= 0),
  support_days integer not null default 0 check (support_days >= 0),
  active boolean not null default true,
  featured boolean not null default false,
  image_url text not null default '/images/strategy.jpg',
  contents text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.products (slug, name, kind, short_description, description, price, stock, support_days, active, featured, image_url, contents) values
('guia-seguranca-financeira', 'Guia de Segurança Financeira', 'method', 'Reconheça sinais de risco e proteja suas informações em operações digitais.', 'Material introdutório sobre segurança financeira, sinais de fraude e cuidados antes de realizar operações digitais.', 35.00, null, 7, true, true, '/images/strategy.jpg', array['Guia digital organizado por tópicos', 'Checklist de segurança', 'Boas práticas para proteger dados', 'Suporte inicial por 7 dias']),
('cartoes-e-identificacao-de-fraudes', 'Cartões e Identificação de Fraudes', 'method', 'Entenda sinais de comprometimento e medidas de proteção para cartões.', 'Conteúdo educativo sobre riscos envolvendo cartões, sinais de atividade suspeita, cuidados com dados e procedimentos de resposta.', 35.00, 12, 7, true, true, '/images/trust.jpg', array['Sinais de atividade suspeita', 'Cuidados com dados e dispositivos', 'Boas práticas de prevenção', 'Suporte inicial por 7 dias']),
('negocios-digitais-na-pratica', 'Negócios Digitais na Prática', 'method', 'Fundamentos para estruturar uma presença digital e organizar uma oferta.', 'Material educativo sobre proposta de valor, organização de produtos digitais, atendimento, processos e experiência do cliente.', 35.00, null, 5, true, true, '/images/growth.jpg', array['Estrutura de uma oferta digital', 'Organização de catálogo', 'Atendimento e pós-venda', 'Suporte inicial por 5 dias']),
('suporte-diario', 'Suporte adicional — 1 dia', 'support', 'Atendimento adicional para dúvidas sobre conteúdos adquiridos.', 'Extensão de atendimento para clientes que já adquiriram um conteúdo. A ativação é realizada após confirmação do pedido.', 10.00, null, 1, true, false, '/images/hero.jpg', array['1 dia de atendimento adicional', 'Atendimento em horário combinado']),
('suporte-semanal', 'Suporte adicional — 7 dias', 'support', 'Uma semana adicional de atendimento sobre o material adquirido.', 'Extensão de atendimento para clientes que já adquiriram um conteúdo. A ativação é realizada após confirmação do pedido.', 35.00, null, 7, true, false, '/images/strategy.jpg', array['7 dias de atendimento adicional', 'Atendimento em horário combinado'])
on conflict (slug) do nothing;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  product_id uuid null references public.products(id) on delete set null,
  related_order_id uuid null references public.orders(id) on delete set null,
  product_name text not null,
  customer_name text not null,
  customer_phone text not null,
  price numeric(10,2) not null check (price >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  support_days integer not null default 0 check (support_days >= 0),
  support_expires_at timestamptz null,
  paid_at timestamptz null,
  access_token_hash text not null,
  stock_reserved boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists expires_at timestamptz not null default (now() + interval '24 hours');

create index if not exists products_public_order_idx on public.products (active, featured desc, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_access_hash_idx on public.orders (access_token_hash);

-- Bucket público para imagens que aparecem no catálogo e no cabeçalho.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

alter table public.admin_users enable row level security;
alter table public.site_settings enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Admins can read own admin record" on public.admin_users;
create policy "Admins can read own admin record" on public.admin_users for select to authenticated using (user_id = auth.uid());

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "Admins can update site settings" on public.site_settings;
create policy "Admins can update site settings" on public.site_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can insert site settings" on public.site_settings;
create policy "Admins can insert site settings" on public.site_settings for insert to authenticated with check (public.is_admin());

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products" on public.products for select to anon, authenticated using (active = true or public.is_admin());
drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products" on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products" on public.products for delete to authenticated using (public.is_admin());

drop policy if exists "Admins can read orders" on public.orders;
create policy "Admins can read orders" on public.orders for select to authenticated using (public.is_admin());
drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Permissões de tabela; RLS continua controlando quais linhas cada papel pode acessar.
grant select on public.site_settings to anon, authenticated;
grant insert, update on public.site_settings to authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.orders to authenticated;
grant update on public.orders to authenticated;
grant select on public.admin_users to authenticated;

drop policy if exists "Public can read Rauls image assets" on storage.objects;
create policy "Public can read Rauls image assets" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
drop policy if exists "Admins can upload Rauls image assets" on storage.objects;
create policy "Admins can upload Rauls image assets" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "Admins can update Rauls image assets" on storage.objects;
create policy "Admins can update Rauls image assets" on storage.objects for update to authenticated using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "Admins can delete Rauls image assets" on storage.objects;
create policy "Admins can delete Rauls image assets" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

create or replace function public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_product_id uuid,
  p_access_token text,
  p_related_order_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_product public.products%rowtype;
  v_parent public.orders%rowtype;
  v_order public.orders%rowtype;
  v_code text;
  v_reserved boolean := false;
  v_related_id uuid := null;
begin
  -- Libera automaticamente reservas pendentes abandonadas após 24 horas.
  update public.orders set status = 'cancelled' where status = 'pending' and expires_at < now();

  if length(trim(coalesce(p_customer_name, ''))) < 2 then raise exception 'Informe um nome válido.'; end if;
  if length(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g')) < 10 then raise exception 'Informe um WhatsApp válido.'; end if;
  if length(coalesce(p_access_token, '')) < 20 then raise exception 'Token de acompanhamento inválido.'; end if;

  select * into v_product from public.products where id = p_product_id and active = true for update;
  if not found then raise exception 'Produto indisponível.'; end if;
  if v_product.stock is not null then
    if v_product.stock < 1 then raise exception 'Produto esgotado.'; end if;
    update public.products set stock = stock - 1, updated_at = now() where id = v_product.id;
    v_reserved := true;
  end if;

  if v_product.kind = 'support' then
    if coalesce(trim(p_related_order_code), '') = '' then raise exception 'Informe o código do pedido original para contratar suporte.'; end if;
    select * into v_parent from public.orders
      where order_code = upper(trim(p_related_order_code))
        and status = 'paid'
        and regexp_replace(customer_phone, '[^0-9]', '', 'g') = regexp_replace(p_customer_phone, '[^0-9]', '', 'g')
      for update;
    if not found then raise exception 'Pedido original pago não localizado para este WhatsApp.'; end if;
    v_related_id := v_parent.id;
  end if;

  v_code := 'RM-' || to_char(now() at time zone 'utc', 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));
  insert into public.orders (
    order_code, product_id, related_order_id, product_name, customer_name, customer_phone,
    price, status, support_days, access_token_hash, stock_reserved
  ) values (
    v_code, v_product.id, v_related_id, v_product.name, trim(p_customer_name), trim(p_customer_phone),
    v_product.price, 'pending', v_product.support_days,
    encode(extensions.digest(convert_to(p_access_token, 'UTF8'), 'sha256'), 'hex'), v_reserved
  ) returning * into v_order;

  return jsonb_build_object(
    'id', v_order.id,
    'order_code', v_order.order_code,
    'product_name', v_order.product_name,
    'price', v_order.price,
    'status', v_order.status,
    'created_at', v_order.created_at,
    'expires_at', v_order.expires_at
  );
exception when others then
  -- Any exception aborts the transaction, including any stock decrement above.
  raise;
end;
$$;

create or replace function public.get_order_by_token(p_access_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_order public.orders%rowtype;
  v_support_expires_at timestamptz;
begin
  if length(coalesce(p_access_token, '')) < 20 then return null; end if;
  select * into v_order from public.orders
  where access_token_hash = encode(extensions.digest(convert_to(p_access_token, 'UTF8'), 'sha256'), 'hex')
  limit 1;
  if not found then return null; end if;
  if v_order.status = 'pending' and v_order.expires_at < now() then
    update public.orders set status = 'cancelled' where id = v_order.id;
    select * into v_order from public.orders where id = v_order.id;
  end if;
  if v_order.related_order_id is not null then
    select support_expires_at into v_support_expires_at from public.orders where id = v_order.related_order_id;
  else
    v_support_expires_at := v_order.support_expires_at;
  end if;
  return jsonb_build_object(
    'order_code', v_order.order_code,
    'product_name', v_order.product_name,
    'price', v_order.price,
    'status', v_order.status,
    'support_days', v_order.support_days,
    'support_expires_at', v_support_expires_at,
    'paid_at', v_order.paid_at,
    'created_at', v_order.created_at,
    'expires_at', v_order.expires_at
  );
end;
$$;

create or replace function public.handle_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_product_kind text;
begin
  new.updated_at := now();
  if old.status = 'paid' and new.status <> 'paid' then
    raise exception 'Um pedido pago não pode ser rebaixado para outro status.';
  end if;

  if old.status = 'pending' and new.status = 'paid' then
    if old.expires_at < now() then raise exception 'Pedido expirado. O cliente precisa gerar um novo pedido.'; end if;
    new.paid_at := now();
    select kind into v_product_kind from public.products where id = new.product_id;
    if v_product_kind = 'support' and new.related_order_id is not null then
      update public.orders
      set support_expires_at = greatest(coalesce(support_expires_at, now()), now()) + make_interval(days => new.support_days), updated_at = now()
      where id = new.related_order_id and status = 'paid';
    else
      new.support_expires_at := case when new.support_days > 0 then now() + make_interval(days => new.support_days) else null end;
    end if;
  end if;

  if old.status = 'pending' and new.status = 'cancelled' and old.stock_reserved then
    update public.products set stock = stock + 1, updated_at = now() where id = old.product_id and stock is not null;
    new.stock_reserved := false;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_status_change_trigger on public.orders;
create trigger orders_status_change_trigger before update of status on public.orders
for each row execute function public.handle_order_status_change();

-- Varre reservas vencidas quando a loja é visitada ou o painel é aberto.
create or replace function public.cleanup_expired_orders()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v_count integer;
begin
  update public.orders
  set status = 'cancelled'
  where status = 'pending' and expires_at < now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.cleanup_expired_orders() from public;
grant execute on function public.cleanup_expired_orders() to anon, authenticated;

revoke all on function public.create_order(text, text, uuid, text, text) from public;
grant execute on function public.create_order(text, text, uuid, text, text) to anon, authenticated;
revoke all on function public.get_order_by_token(text) from public;
grant execute on function public.get_order_by_token(text) to anon, authenticated;

-- Cadastre o primeiro administrador depois de criar um usuário em Authentication > Users:
-- insert into public.admin_users (user_id, role)
-- values ('UUID-DO-USUARIO-AUTH', 'owner');

-- Produtos de exemplo (opcionais):
-- insert into public.products (slug, name, kind, short_description, description, price, stock, support_days, active, featured, image_url, contents)
-- values ('guia-seguranca-financeira', 'Guia de Segurança Financeira', 'method', 'Reconheça sinais de risco em operações digitais.', 'Material educativo sobre segurança financeira e prevenção a fraudes.', 35, null, 7, true, true, '/images/strategy.jpg', array['Guia digital', 'Checklist de segurança', 'Suporte por 7 dias']);
