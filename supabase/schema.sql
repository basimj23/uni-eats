-- ========== PROFILES (one per student) ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  university text,
  diet_tags text[] not null default '{}',
  allergens text[] not null default '{}',
  daily_calorie_target int,
  daily_protein_target int,
  created_at timestamptz not null default now()
);

-- ========== RESTAURANTS ==========
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  address text,
  is_campus_cafe boolean not null default false,
  opens_at time,
  closes_at time,
  delivery_fee numeric(6,2) not null default 0,
  image_url text,
  created_at timestamptz not null default now()
);

-- ========== MENU ITEMS (with macros + allergens + discounts) ==========
create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  description text,
  price numeric(6,2) not null,
  allergens text[] not null default '{}',
  diet_tags text[] not null default '{}',
  calories int,
  protein_g numeric(5,1),
  carbs_g numeric(5,1),
  fat_g numeric(5,1),
  discount_percent int not null default 0 check (discount_percent between 0 and 100),
  discount_starts_at time,
  is_available boolean not null default true,
  image_url text
);

-- ========== GROUP CARTS ==========
create table public.group_carts (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id),
  restaurant_id uuid not null references public.restaurants(id),
  join_code text not null unique,
  status text not null default 'open'
    check (status in ('open', 'locked', 'paid', 'cancelled')),
  created_at timestamptz not null default now()
);

create table public.group_cart_members (
  group_cart_id uuid references public.group_carts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  has_paid boolean not null default false,
  primary key (group_cart_id, user_id)
);

create table public.group_cart_items (
  id uuid primary key default gen_random_uuid(),
  group_cart_id uuid not null references public.group_carts(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  menu_item_id uuid not null references public.menu_items(id),
  quantity int not null default 1 check (quantity > 0)
);

-- ========== ORDERS ==========
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  restaurant_id uuid not null references public.restaurants(id),
  group_cart_id uuid references public.group_carts(id),
  order_type text not null check (order_type in ('delivery', 'pickup')),
  pickup_time timestamptz,
  status text not null default 'placed'
    check (status in ('placed', 'preparing', 'ready', 'collected', 'delivered', 'cancelled')),
  queue_position int,
  subtotal numeric(8,2) not null default 0,
  delivery_fee_share numeric(6,2) not null default 0,
  total numeric(8,2) not null default 0,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id),
  quantity int not null default 1 check (quantity > 0),
  unit_price numeric(6,2) not null
);

-- ========== FAVORITES ==========
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id),
  name text not null,               -- e.g. "My usual lunch"
  items jsonb not null,             -- [{ "menu_item_id": "...", "quantity": 1 }]
  created_at timestamptz not null default now()
);

-- ========== AUTO-CREATE A PROFILE WHEN SOMEONE SIGNS UP ==========
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

  -- Turn on security for every table
alter table public.profiles           enable row level security;
alter table public.restaurants        enable row level security;
alter table public.menu_items         enable row level security;
alter table public.group_carts        enable row level security;
alter table public.group_cart_members enable row level security;
alter table public.group_cart_items   enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.favorites          enable row level security;

-- Helper: is the current user in this group cart?
create function public.is_group_member(cart uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_cart_members
    where group_cart_id = cart and user_id = auth.uid()
  );
$$;

-- Profiles: only your own
create policy "read own profile"   on public.profiles for select using (id = auth.uid());
create policy "update own profile" on public.profiles for update using (id = auth.uid());

-- Restaurants & menus: anyone can browse
create policy "browse restaurants" on public.restaurants for select to anon, authenticated using (true);
create policy "browse menu items"  on public.menu_items  for select to anon, authenticated using (true);

-- Group carts: logged-in users can look one up (to join by code); only the host can create/change it
create policy "find group carts"  on public.group_carts for select to authenticated using (true);
create policy "host creates cart" on public.group_carts for insert with check (host_id = auth.uid());
create policy "host updates cart" on public.group_carts for update using (host_id = auth.uid());

-- Group members
create policy "see members of my carts" on public.group_cart_members
  for select using (public.is_group_member(group_cart_id));
create policy "join a cart myself" on public.group_cart_members
  for insert with check (user_id = auth.uid());

-- Group items: members see everything; you add/remove only your own
create policy "see items in my carts" on public.group_cart_items
  for select using (public.is_group_member(group_cart_id));
create policy "add my items" on public.group_cart_items
  for insert with check (user_id = auth.uid() and public.is_group_member(group_cart_id));
create policy "remove my items" on public.group_cart_items
  for delete using (user_id = auth.uid());

-- Orders: only your own
create policy "read own orders"   on public.orders for select using (user_id = auth.uid());
create policy "create own orders" on public.orders for insert with check (user_id = auth.uid());

create policy "read own order items" on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "add own order items" on public.order_items for insert
  with check (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- Favorites: only your own
create policy "manage own favorites" on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Live updates for queue status + group carts
alter publication supabase_realtime add table public.orders, public.group_cart_items;


insert into public.restaurants (name, address, is_campus_cafe, opens_at, closes_at, delivery_fee) values
  ('Campus Bean Café', 'Main Library, Ground Floor', true,  '07:30', '20:00', 0),
  ('Green Bowl',       '12 University Street',       false, '10:00', '22:00', 3.50);

insert into public.menu_items
  (restaurant_id, name, price, allergens, diet_tags, calories, protein_g, carbs_g, fat_g)
select r.id, v.name, v.price, v.allergens, v.diet_tags, v.calories, v.protein, v.carbs, v.fat
from (values
  ('Campus Bean Café', 'Halal Chicken Wrap',     5.90, array['gluten'],                  array['halal'],                   520, 38, 45, 18),
  ('Campus Bean Café', 'Tuna Egg Sandwich',      4.50, array['gluten','fish','eggs'],    '{}'::text[],                     430, 26, 40, 16),
  ('Campus Bean Café', 'Greek Yoghurt Nut Bowl', 3.90, array['milk','nuts'],             array['vegetarian'],              350, 20, 38, 12),
  ('Green Bowl',       'Peanut Satay Noodles',   7.50, array['peanuts','gluten','soy'],  array['vegan'],                   640, 22, 80, 24),
  ('Green Bowl',       'Falafel Power Bowl',     8.20, array['sesame'],                  array['vegan','halal','kosher'],  580, 24, 62, 22),
  ('Green Bowl',       'Red Lentil Soup',        4.20, '{}'::text[],                     array['vegan','gluten-free'],     300, 18, 42, 6)
) as v(restaurant, name, price, allergens, diet_tags, calories, protein, carbs, fat)
join public.restaurants r on r.name = v.restaurant;

-- A closing-time discount to test with: 40% off from 19:00
update public.menu_items set discount_percent = 40, discount_starts_at = '19:00'
where name = 'Falafel Power Bowl';

-- Table privileges: new Supabase projects don't grant these automatically.
-- RLS policies above still decide which rows each role can touch.
grant usage on schema public to anon, authenticated;
grant select on public.restaurants, public.menu_items to anon, authenticated;
grant select, insert, update, delete on
  public.profiles, public.group_carts, public.group_cart_members,
  public.group_cart_items, public.orders, public.order_items, public.favorites
  to authenticated;


-- Checkout: one order per paid Stripe Checkout Session (also makes confirming twice harmless).
alter table public.orders add column if not exists stripe_session_id text unique;


-- Live queue: how many active orders at the same restaurant are ahead of mine.
-- security definer because RLS hides other people's orders; it only returns a count.
create or replace function public.orders_ahead(o uuid)
returns int language sql stable security definer set search_path = ''
as $$
  select count(*)::int
  from public.orders me
  join public.orders a on a.restaurant_id = me.restaurant_id and a.id <> me.id
  where me.id = o and me.user_id = auth.uid()
    and a.status in ('placed', 'preparing')
    and (coalesce(a.pickup_time, a.created_at), a.created_at)
      < (coalesce(me.pickup_time, me.created_at), me.created_at)
$$;
revoke execute on function public.orders_ahead(uuid) from public, anon;
grant execute on function public.orders_ahead(uuid) to authenticated;


-- ========== GROUP ORDERS (milestone 7) ==========

-- Orders of a group wait here until everyone has paid, then flip to 'placed'.
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('awaiting_group', 'placed', 'preparing', 'ready', 'collected', 'delivered', 'cancelled'));

-- Carts are no longer browsable: you only see carts you host or belong to.
-- Creating and joining go through the functions below so join codes cannot be enumerated.
drop policy if exists "find group carts" on public.group_carts;
drop policy if exists "host creates cart" on public.group_carts;
drop policy if exists "join a cart myself" on public.group_cart_members;
drop policy if exists "see my carts" on public.group_carts;
create policy "see my carts" on public.group_carts
  for select using (host_id = auth.uid() or public.is_group_member(id));

-- Items can only change while the cart is open (the host locks it before payment).
drop policy if exists "add my items" on public.group_cart_items;
drop policy if exists "remove my items" on public.group_cart_items;
create policy "add my items" on public.group_cart_items
  for insert with check (
    user_id = auth.uid() and public.is_group_member(group_cart_id)
    and exists (select 1 from public.group_carts c where c.id = group_cart_id and c.status = 'open')
  );
create policy "remove my items" on public.group_cart_items
  for delete using (
    user_id = auth.uid()
    and exists (select 1 from public.group_carts c where c.id = group_cart_id and c.status = 'open')
  );

create or replace function public.create_group_cart(rest uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare cart uuid;
begin
  loop
    begin
      insert into public.group_carts (host_id, restaurant_id, join_code)
      values (auth.uid(), rest, upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)))
      returning id into cart;
      exit;
    exception when unique_violation then null; -- join code clash, try another
    end;
  end loop;
  insert into public.group_cart_members (group_cart_id, user_id) values (cart, auth.uid());
  return cart;
end;
$$;

create or replace function public.join_group_cart(code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare cart uuid;
begin
  select id into cart from public.group_carts
  where join_code = upper(trim(code)) and status = 'open';
  if cart is null then
    raise exception 'No open group order with that code';
  end if;
  insert into public.group_cart_members (group_cart_id, user_id)
  values (cart, auth.uid()) on conflict do nothing;
  return cart;
end;
$$;

revoke execute on function public.create_group_cart(uuid), public.join_group_cart(text) from public, anon;
grant execute on function public.create_group_cart(uuid), public.join_group_cart(text) to authenticated;

-- Live updates when people join, add dishes, or the host locks the cart.
alter publication supabase_realtime add table public.group_cart_members, public.group_carts;


-- The server role used by Edge Functions (service_role) needs table privileges too.
grant select, insert, update, delete on
  public.orders, public.order_items, public.group_carts,
  public.group_cart_members, public.group_cart_items
  to service_role;
