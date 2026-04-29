-- Таблица отзывов на товары/услуги маркетплейса
create table if not exists public.product_reviews (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references public.products(id) on delete cascade not null,
  reviewer_id uuid references auth.users(id) on delete cascade not null,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz default now(),
  unique(product_id, reviewer_id)
);

-- Добавляем агрегированные поля в products
alter table public.products
  add column if not exists rating_avg numeric(3,2) default 0,
  add column if not exists rating_count integer default 0;

-- Функция синхронизации рейтинга
create or replace function public.sync_product_rating()
returns trigger as $$
declare
  target_id uuid;
begin
  target_id := coalesce(new.product_id, old.product_id);
  update public.products set
    rating_avg   = (select coalesce(round(avg(rating)::numeric, 2), 0) from public.product_reviews where product_id = target_id),
    rating_count = (select count(*) from public.product_reviews where product_id = target_id)
  where id = target_id;
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

-- Триггер автосинхронизации
drop trigger if exists trg_sync_product_rating on public.product_reviews;
create trigger trg_sync_product_rating
after insert or update or delete on public.product_reviews
for each row execute function public.sync_product_rating();

-- RLS
alter table public.product_reviews enable row level security;

drop policy if exists "product_reviews_select_all" on public.product_reviews;
create policy "product_reviews_select_all"
  on public.product_reviews for select
  using (true);

drop policy if exists "product_reviews_insert_own" on public.product_reviews;
create policy "product_reviews_insert_own"
  on public.product_reviews for insert
  with check (auth.uid() = reviewer_id);

drop policy if exists "product_reviews_update_own" on public.product_reviews;
create policy "product_reviews_update_own"
  on public.product_reviews for update
  using (auth.uid() = reviewer_id);

drop policy if exists "product_reviews_delete_own" on public.product_reviews;
create policy "product_reviews_delete_own"
  on public.product_reviews for delete
  using (auth.uid() = reviewer_id);
