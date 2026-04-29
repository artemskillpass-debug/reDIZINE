-- Таблица заказов маркетплейса (заменяет marketplace_requests)
create table if not exists public.marketplace_orders (
  id            uuid default gen_random_uuid() primary key,
  product_id    uuid references public.products(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  vendor_org_id uuid references public.organizations(id) on delete set null,
  requested_by  uuid references auth.users(id) on delete set null,
  quantity      int  not null default 1,
  total_price   numeric,
  message       text,
  status        text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  buyer_confirmed boolean not null default false,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Автообновление updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_marketplace_orders_updated_at on public.marketplace_orders;
create trigger trg_marketplace_orders_updated_at
  before update on public.marketplace_orders
  for each row execute function public.set_updated_at();

-- RLS
alter table public.marketplace_orders enable row level security;

-- Org-admin: видит только свои заказы
drop policy if exists "marketplace_orders_select_own" on public.marketplace_orders;
create policy "marketplace_orders_select_own"
  on public.marketplace_orders for select
  using (requested_by = auth.uid());

-- Vendor: видит заказы на товары своей организации
drop policy if exists "marketplace_orders_select_vendor" on public.marketplace_orders;
create policy "marketplace_orders_select_vendor"
  on public.marketplace_orders for select
  using (
    vendor_org_id in (
      select organization_id from public.profiles
      where id = auth.uid() and role = 'vendor'
    )
  );

-- Super admin: видит все заказы
drop policy if exists "marketplace_orders_select_sa" on public.marketplace_orders;
create policy "marketplace_orders_select_sa"
  on public.marketplace_orders for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'super_admin'
    )
  );

-- Org-admin может создавать заказы
drop policy if exists "marketplace_orders_insert_org" on public.marketplace_orders;
create policy "marketplace_orders_insert_org"
  on public.marketplace_orders for insert
  with check (requested_by = auth.uid());

-- Org-admin может обновлять свои заказы (отмена, подтверждение)
drop policy if exists "marketplace_orders_update_own" on public.marketplace_orders;
create policy "marketplace_orders_update_own"
  on public.marketplace_orders for update
  using (requested_by = auth.uid());

-- Vendor может обновлять статус заказов своей организации
drop policy if exists "marketplace_orders_update_vendor" on public.marketplace_orders;
create policy "marketplace_orders_update_vendor"
  on public.marketplace_orders for update
  using (
    vendor_org_id in (
      select organization_id from public.profiles
      where id = auth.uid() and role = 'vendor'
    )
  );

-- Super admin может обновлять любые заказы
drop policy if exists "marketplace_orders_update_sa" on public.marketplace_orders;
create policy "marketplace_orders_update_sa"
  on public.marketplace_orders for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'super_admin'
    )
  );
