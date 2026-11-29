-- profiles (one per student)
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

-- restaurants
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

-- menu items (with macros + allergens + discounts)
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

-- group carts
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

-- orders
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

-- favorites
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id),
  name text not null,               -- e.g. "My usual lunch"
  items jsonb not null,             -- [{ "menu_item_id": "...", "quantity": 1 }]
  created_at timestamptz not null default now()
);

-- auto-create a profile when someone signs up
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

  -- turn on RLS for every table
alter table public.profiles           enable row level security;
alter table public.restaurants        enable row level security;
alter table public.menu_items         enable row level security;
alter table public.group_carts        enable row level security;
alter table public.group_cart_members enable row level security;
alter table public.group_cart_items   enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.favorites          enable row level security;

-- is the current user in this group cart
create function public.is_group_member(cart uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_cart_members
    where group_cart_id = cart and user_id = auth.uid()
  );
$$;

-- profiles: own row only
create policy "read own profile"   on public.profiles for select using (id = auth.uid());
create policy "update own profile" on public.profiles for update using (id = auth.uid());

-- restaurants and menus: public
create policy "browse restaurants" on public.restaurants for select to anon, authenticated using (true);
create policy "browse menu items"  on public.menu_items  for select to anon, authenticated using (true);

-- group carts (replaced further down)
create policy "find group carts"  on public.group_carts for select to authenticated using (true);
create policy "host creates cart" on public.group_carts for insert with check (host_id = auth.uid());
create policy "host updates cart" on public.group_carts for update using (host_id = auth.uid());

-- group members
create policy "see members of my carts" on public.group_cart_members
  for select using (public.is_group_member(group_cart_id));
create policy "join a cart myself" on public.group_cart_members
  for insert with check (user_id = auth.uid());

-- group items: members see all, you only add/remove your own
create policy "see items in my carts" on public.group_cart_items
  for select using (public.is_group_member(group_cart_id));
create policy "add my items" on public.group_cart_items
  for insert with check (user_id = auth.uid() and public.is_group_member(group_cart_id));
create policy "remove my items" on public.group_cart_items
  for delete using (user_id = auth.uid());

-- orders: own only
create policy "read own orders"   on public.orders for select using (user_id = auth.uid());
create policy "create own orders" on public.orders for insert with check (user_id = auth.uid());

create policy "read own order items" on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "add own order items" on public.order_items for insert
  with check (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- favorites: own only
create policy "manage own favorites" on public.favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- realtime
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

-- test discount: 40% off from 19:00
update public.menu_items set discount_percent = 40, discount_starts_at = '19:00'
where name = 'Falafel Power Bowl';

-- grants: new supabase projects don't give these by default
-- RLS still decides which rows
grant usage on schema public to anon, authenticated;
grant select on public.restaurants, public.menu_items to anon, authenticated;
grant select, insert, update, delete on
  public.profiles, public.group_carts, public.group_cart_members,
  public.group_cart_items, public.orders, public.order_items, public.favorites
  to authenticated;


-- one order per Stripe checkout session, confirming twice does nothing
alter table public.orders add column if not exists stripe_session_id text unique;


-- how many active orders at the same restaurant are ahead of mine
-- security definer since RLS hides other people's orders, it only returns a count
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


-- group orders

-- group orders wait as awaiting_group until everyone has paid
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('awaiting_group', 'placed', 'preparing', 'ready', 'collected', 'delivered', 'cancelled'));

-- carts can't be listed any more, you only see ones you host or joined
-- create/join go through the functions below so codes can't be guessed
drop policy if exists "find group carts" on public.group_carts;
drop policy if exists "host creates cart" on public.group_carts;
drop policy if exists "join a cart myself" on public.group_cart_members;
drop policy if exists "see my carts" on public.group_carts;
create policy "see my carts" on public.group_carts
  for select using (host_id = auth.uid() or public.is_group_member(id));

-- items only change while the cart is open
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

-- realtime for joins, items and locking
alter publication supabase_realtime add table public.group_cart_members, public.group_carts;


-- service_role (edge functions) needs table grants too
grant select, insert, update, delete on
  public.orders, public.order_items, public.group_carts,
  public.group_cart_members, public.group_cart_items
  to service_role;


-- locations (for distance and nearby pickup)
alter table public.restaurants add column if not exists latitude double precision;
alter table public.restaurants add column if not exists longitude double precision;

update public.restaurants set latitude = 46.0808, longitude = 18.2123 where name = 'Campus Bean Café';
update public.restaurants set latitude = 46.0771, longitude = 18.2148 where name = 'Green Bowl';

-- fake parody restaurants around Pécs
insert into public.restaurants (name, description, address, is_campus_cafe, opens_at, closes_at, delivery_fee, latitude, longitude) values
  ('McPécs Burgers',        'Parody burger joint. I''m lovin'' Mecsek.',       'Király utca 24, Pécs',          false, '10:00', '23:00', 2.50, 46.0757, 18.2294),
  ('Pizza Hutt-ó',          'Parody pizzeria. Pizza so big it has its own gravity.', 'Ferencesek utcája 11, Pécs', false, '11:00', '23:00', 3.00, 46.0769, 18.2272),
  ('Starbuckó Coffee',      'Parody coffee shop. Your name is spelled wrong on purpose.', 'Széchenyi tér 9, Pécs', false, '07:00', '21:00', 1.50, 46.0763, 18.2280),
  ('Kentucky Fried Pécsi',  'Parody fried chicken. Finger lickin'' good, Baranya style.', 'Rákóczi út 38, Pécs',  false, '10:00', '23:30', 3.50, 46.0719, 18.2262),
  ('Kebab Kingdom',         'Parody kebab shop. Long live the king of döner.', 'Bajcsy-Zsilinszky utca 17, Pécs', false, '10:00', '23:59', 2.00, 46.0740, 18.2236),
  ('Taco Bellő',            'Parody taco place. Run for the border, or just the tram stop.', 'Citrom utca 5, Pécs', false, '11:00', '22:00', 3.00, 46.0786, 18.2252),
  ('Subwé Sandwiches',      'Parody sandwich shop. Eat fresh, study fresher.', 'Ifjúság útja 20, Pécs',          false, '08:00', '21:00', 1.50, 46.0775, 18.2105);

insert into public.menu_items
  (restaurant_id, name, price, allergens, diet_tags, calories, protein_g, carbs_g, fat_g)
select r.id, v.name, v.price, v.allergens, v.diet_tags, v.calories, v.protein, v.carbs, v.fat
from (values
  ('McPécs Burgers',       'Big Pécs Burger',          6.90, array['gluten','eggs','milk','mustard','sesame'], '{}'::text[],                       720, 35, 52, 38),
  ('McPécs Burgers',       'Veggie Mecsek Burger',     6.40, array['gluten','soy','sesame'],                   array['vegan'],                     540, 20, 62, 22),
  ('McPécs Burgers',       'Cheese Fries',             3.20, array['milk','gluten'],                           array['vegetarian'],                410,  9, 48, 20),
  ('Pizza Hutt-ó',         'Margherita Mecsek',        7.20, array['gluten','milk'],                           array['vegetarian'],                780, 30, 98, 28),
  ('Pizza Hutt-ó',         'Pepperoni Panic',          8.60, array['gluten','milk'],                           '{}'::text[],                       910, 38, 96, 40),
  ('Pizza Hutt-ó',         'Vegan Zsolnay Pizza',      8.20, array['gluten','soy'],                            array['vegan'],                     740, 26, 100, 24),
  ('Starbuckó Coffee',     'Pumpkin Spice Pécs Latte', 4.80, array['milk'],                                    array['vegetarian'],                320,  9, 42, 12),
  ('Starbuckó Coffee',     'Almond Croissant',         3.60, array['gluten','eggs','milk','nuts'],             array['vegetarian'],                410,  9, 42, 22),
  ('Starbuckó Coffee',     'Oat Flat White',           3.90, array['gluten'],                                  array['vegan'],                     140,  4, 18,  5),
  ('Kentucky Fried Pécsi', 'Crispy Bucket (6 pcs)',    9.90, array['gluten','eggs','milk'],                    array['halal'],                    1380, 78, 70, 82),
  ('Kentucky Fried Pécsi', 'Spicy Wings (8 pcs)',      6.90, array['gluten','celery','mustard'],               array['halal'],                     760, 48, 30, 46),
  ('Kentucky Fried Pécsi', 'Coleslaw Cup',             2.40, array['eggs','mustard'],                          array['vegetarian','gluten-free'],  190,  2, 14, 14),
  ('Kebab Kingdom',        'Döner in Pita',            5.50, array['gluten','milk','sesame'],                  array['halal'],                     640, 36, 58, 26),
  ('Kebab Kingdom',        'Falafel Wrap',             4.90, array['gluten','sesame'],                         array['vegan','halal'],             560, 18, 70, 20),
  ('Kebab Kingdom',        'Kebab Rice Box',           6.20, array['milk'],                                    array['halal','gluten-free'],       690, 40, 74, 22),
  ('Taco Bellő',           'Three Tacos',              6.60, array['gluten','milk'],                           '{}'::text[],                       640, 26, 66, 28),
  ('Taco Bellő',           'Bean Burrito',             6.10, array['gluten'],                                  array['vegan'],                     590, 20, 90, 14),
  ('Taco Bellő',           'Nacho Overload',           5.20, array['milk'],                                    array['vegetarian','gluten-free'],  720, 16, 78, 38),
  ('Subwé Sandwiches',     'Turkey Footlong',          6.80, array['gluten','mustard','sesame'],               '{}'::text[],                       560, 34, 74, 12),
  ('Subwé Sandwiches',     'Veggie Delight Sub',       5.40, array['gluten','sesame'],                         array['vegan'],                     430, 16, 72,  8),
  ('Subwé Sandwiches',     'Tuna Melt',                6.90, array['gluten','fish','eggs','milk','mustard'],   '{}'::text[],                       620, 36, 66, 24)
) as v(restaurant, name, price, allergens, diet_tags, calories, protein, carbs, fat)
join public.restaurants r on r.name = v.restaurant;
