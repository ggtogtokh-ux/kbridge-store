-- ─────────────────────────────────────────────────────
-- KBridge.Store — Admin & Store setup
-- Supabase SQL Editor дээр ажиллуул
-- ─────────────────────────────────────────────────────

-- 1. Profiles хүснэгт (role, store холбоос)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text,
  avatar text,
  role text not null default 'buyer' check (role in ('buyer', 'seller', 'admin')),
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "Public read" on public.profiles for select using (true);
create policy "Own write" on public.profiles for update using (auth.uid() = id);

-- 2. Stores хүснэгт
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  name_ko text,
  description text,
  description_ko text,
  logo text,
  cover text,
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.stores enable row level security;
create policy "Public read stores" on public.stores for select using (true);
create policy "Owner write stores" on public.stores for all using (auth.uid() = owner_id);
create policy "Admin all stores" on public.stores for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- 3. Products хүснэгт (store-тай холбогдсон)
create table if not exists public.db_products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade,
  name text not null,
  name_ko text,
  brand text not null,
  price integer not null,
  orig_price integer,
  live_price integer,
  category text not null check (category in ('shoes','clothing','accessories','beauty','home')),
  images text[] default '{}',
  sizes text[] default '{}',
  stock integer default 0,
  is_active boolean default true,
  created_at timestamptz default now()
);
alter table public.db_products enable row level security;
create policy "Public read products" on public.db_products for select using (true);
create policy "Store owner products" on public.db_products for all using (
  exists (select 1 from public.stores where id = store_id and owner_id = auth.uid())
);
create policy "Admin all products" on public.db_products for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- 4. Live sessions хүснэгт
create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references public.stores(id) on delete cascade,
  title text not null,
  title_ko text,
  status text not null default 'upcoming' check (status in ('live','upcoming','replay')),
  starts_at timestamptz,
  ended_at timestamptz,
  viewers integer default 0,
  stream_url text,
  cover_image text,
  created_at timestamptz default now()
);
alter table public.live_sessions enable row level security;
create policy "Public read live" on public.live_sessions for select using (true);
create policy "Store owner live" on public.live_sessions for all using (
  exists (select 1 from public.stores where id = store_id and owner_id = auth.uid())
);
create policy "Admin all live" on public.live_sessions for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- 5. Orders хүснэгт
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid references public.profiles(id),
  product_id uuid references public.db_products(id),
  store_id uuid references public.stores(id),
  live_session_id uuid references public.live_sessions(id),
  quantity integer not null default 1,
  unit_price integer not null,
  total integer not null,
  size text,
  status text default 'pending' check (status in ('pending','confirmed','shipping','delivered','cancelled')),
  created_at timestamptz default now()
);
alter table public.orders enable row level security;
create policy "Buyer own orders" on public.orders for select using (auth.uid() = buyer_id);
create policy "Store owner orders" on public.orders for select using (
  exists (select 1 from public.stores where id = store_id and owner_id = auth.uid())
);
create policy "Admin all orders" on public.orders for all using (
  exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
);

-- 6. Шинэ хэрэглэгч нэвтрэхэд автоматаар profile үүсгэх trigger
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, name, avatar, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    case when new.email = 'gg.togtokh@gmail.com' then 'admin' else 'buyer' end
  )
  on conflict (id) do update set
    email = excluded.email,
    name = coalesce(excluded.name, profiles.name),
    avatar = coalesce(excluded.avatar, profiles.avatar);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 7. gg.togtokh@gmail.com-ийг admin болгох (аль хэдийн нэвтэрсэн бол)
insert into public.profiles (id, email, name, role)
select id, email, raw_user_meta_data->>'full_name', 'admin'
from auth.users
where email = 'gg.togtokh@gmail.com'
on conflict (id) do update set role = 'admin';
