-- KBridge.Store Supabase Schema

-- Products table
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price integer not null,
  original_price integer,
  image_url text,
  images text[] default '{}',
  category text not null,
  brand text,
  badge text,
  stock integer not null default 0,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Live sessions table
create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  host_id uuid references auth.users(id),
  host_name text not null,
  host_avatar text,
  thumbnail_url text,
  stream_key text unique,
  stream_url text,
  viewer_count integer default 0,
  peak_viewers integer default 0,
  status text default 'upcoming' check (status in ('upcoming', 'live', 'ended')),
  product_ids uuid[] default '{}',
  scheduled_at timestamptz,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz default now()
);

-- Live session products (featured during live)
create table public.live_products (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.live_sessions(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  display_order integer default 0,
  live_price integer,
  is_featured boolean default false,
  created_at timestamptz default now()
);

-- Orders table
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  product_id uuid references public.products(id),
  live_session_id uuid references public.live_sessions(id),
  quantity integer not null default 1,
  unit_price integer not null,
  total_price integer not null,
  status text default 'pending' check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  shipping_address jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- User profiles
create table public.profiles (
  id uuid primary key references auth.users(id),
  username text unique,
  full_name text,
  avatar_url text,
  phone text,
  created_at timestamptz default now()
);

-- Indexes
create index on public.products(category);
create index on public.products(is_active);
create index on public.live_sessions(status);
create index on public.live_sessions(host_id);
create index on public.orders(user_id);
create index on public.orders(status);

-- RLS policies
alter table public.products enable row level security;
alter table public.live_sessions enable row level security;
alter table public.orders enable row level security;
alter table public.profiles enable row level security;

-- Everyone can view products and live sessions
create policy "Products are viewable by everyone" on public.products for select using (is_active = true);
create policy "Live sessions are viewable by everyone" on public.live_sessions for select using (true);
create policy "Live products are viewable by everyone" on public.live_products for select using (true);

-- Users can only see their own orders
create policy "Users view own orders" on public.orders for select using (auth.uid() = user_id);
create policy "Users create own orders" on public.orders for insert with check (auth.uid() = user_id);

-- Users manage own profiles
create policy "Users view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
