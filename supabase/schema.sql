-- ============================================================================
-- Reusable Mobile-First Ecommerce Storefront + Admin Panel
-- Complete Supabase PostgreSQL Schema, RLS Policies, Storage Buckets, RPCs, Seed
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. ENUMS
do $$ begin
  create type public.user_role as enum ('owner', 'editor', 'staff', 'customer');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.order_status as enum (
    'awaiting_verification',
    'paid',
    'packed',
    'shipped',
    'out_for_delivery',
    'delivered',
    'rejected',
    'cancelled'
  );
exception when duplicate_object then null;
end $$;

-- 2. TABLES

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  phone text not null default '',
  role public.user_role not null default 'customer',
  avatar_url text,
  saved_address jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id text primary key default 'default',
  business_name text not null default '[Business Name]',
  short_description text not null default '[Short business description]',
  social_links text not null default '[Social links]',
  industry text not null default '',
  logo_url text,
  primary_color text not null default '#1F6F5C',
  announcement_text text not null default '[Announcement: free delivery over ₹X]',
  announcement_enabled boolean not null default true,
  -- UPI QR Payment settings
  upi_enabled boolean not null default true,
  upi_qr_url text,
  upi_id text not null default '[shop@upi]',
  upi_payee_name text not null default '[Business Name]',
  upi_instruction text not null default 'Scan, pay the exact amount, then upload the screenshot and UTR.',
  require_payment_screenshot boolean not null default true,
  require_utr boolean not null default true,
  -- Checkout field controls
  require_mobile boolean not null default true,
  require_full_address boolean not null default true,
  require_pin boolean not null default true,
  show_email_optional boolean not null default true,
  -- Order notifications
  owner_whatsapp text not null default '',
  show_whatsapp_on_orders boolean not null default true,
  -- Shipping & tax
  flat_shipping_amount numeric(10, 2),
  free_shipping_above numeric(10, 2),
  gst_number text not null default '',
  -- Contact
  shop_address text not null default '[Shop address]',
  contact_phone text not null default '[number]',
  contact_email text not null default '[email]',
  shop_hours text not null default '[Mon–Sat, 10am–8pm]',
  map_embed_url text,
  -- SEO
  seo_title text not null default '[Business Name]',
  seo_description text not null default '[Short business description]',
  -- Optional key/value columns for single-source flags such as key = 'setup_complete'
  key text unique,
  value jsonb,
  updated_at timestamptz not null default now()
);

-- Private credentials table: NO public RLS policy and NO anon/authenticated grants
create table if not exists public.editor_credentials (
  id text primary key default 'default',
  password_hash text not null,
  updated_at timestamptz not null default now()
);

-- Public-safe view of storefront config row
create or replace view public.public_site_settings as
select
  id, business_name, short_description, social_links, industry, logo_url,
  primary_color, announcement_text, announcement_enabled, upi_enabled,
  upi_qr_url, upi_id, upi_payee_name, upi_instruction,
  require_payment_screenshot, require_utr, require_mobile,
  require_full_address, require_pin, show_email_optional,
  owner_whatsapp, show_whatsapp_on_orders, flat_shipping_amount,
  free_shipping_above, gst_number, shop_address, contact_phone,
  contact_email, shop_hours, map_embed_url, seo_title, seo_description,
  updated_at
from public.site_settings
where id = 'default';

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  updated_label text not null default 'Last updated [date]',
  hero_image_url text,
  intro_paragraphs jsonb not null default '[]'::jsonb,
  value_cards jsonb not null default '[]'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  label text not null,
  enabled boolean not null default true,
  sort_order integer not null default 0,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.menus (
  id uuid primary key default gen_random_uuid(),
  location text not null unique,
  title text not null,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  image_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  specifications text not null default '',
  shipping_returns text not null default '',
  images jsonb not null default '[]'::jsonb,
  price numeric(10, 2),
  price_label text not null default '₹[amount]',
  mrp numeric(10, 2),
  mrp_label text not null default '₹[MRP]',
  sku text not null default '[code]',
  stock integer not null default 0,
  low_stock_threshold integer not null default 5,
  sizes jsonb not null default '["S","M","L","XL"]'::jsonb,
  colors jsonb not null default '["Colour 1","Colour 2"]'::jsonb,
  visible boolean not null default true,
  featured boolean not null default false,
  on_sale boolean not null default false,
  category_id uuid references public.categories(id) on delete set null,
  seo_title text not null default '',
  meta_description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null default '',
  address_line_1 text not null,
  area_landmark text not null default '',
  city text not null,
  state text not null,
  pin_code text not null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(10, 2),
  shipping numeric(10, 2),
  discount numeric(10, 2),
  total numeric(10, 2),
  total_label text not null default '₹[amount]',
  coupon_code text,
  utr text not null default '',
  payment_proof_path text,
  status public.order_status not null default 'awaiting_verification',
  courier text not null default '',
  tracking_id text not null default '',
  verified_at timestamptz,
  packed_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent', 'fixed', 'free_shipping')),
  discount_value numeric(10, 2) not null default 0,
  display_label text not null default '',
  min_order numeric(10, 2) not null default 0,
  expires_at text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_url text,
  link_url text not null default '/shop',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.editor_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null default '[User]',
  action_summary text not null,
  entity_type text not null,
  previous_snapshot jsonb,
  reverted boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. HELPER FUNCTIONS FOR RLS

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.has_active_editor_session()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.editor_sessions es
    join public.profiles p on p.id = es.user_id
    where es.user_id = auth.uid()
      and p.role in ('owner', 'editor')
      and es.expires_at > now()
  );
$$;

-- 4. ROW LEVEL SECURITY (RLS)

alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.editor_credentials enable row level security;
alter table public.pages enable row level security;
alter table public.homepage_sections enable row level security;
alter table public.menus enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.coupons enable row level security;
alter table public.banners enable row level security;
alter table public.editor_sessions enable row level security;
alter table public.audit_log enable row level security;

-- Lock down private editor_credentials table so no public or client role can ever read/write it directly
revoke all on table public.editor_credentials from public, anon, authenticated;

-- Auto-create customer profile on auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Profiles
drop policy if exists "Users read own profile or owner/staff reads all" on public.profiles;
create policy "Users read own profile or owner/staff reads all"
on public.profiles for select
using (
  id = auth.uid()
  or public.current_user_role() in ('owner', 'staff')
);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "Owner manages all profiles" on public.profiles;
create policy "Owner manages all profiles"
on public.profiles for all
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

-- Site Settings (non-sensitive branding, contact, UPI QR, and setup_complete readable by anon & authenticated)
grant select on public.site_settings to anon, authenticated;
grant select on public.public_site_settings to anon, authenticated;

drop policy if exists "Public reads site settings" on public.site_settings;
drop policy if exists "Anon reads non-sensitive site settings" on public.site_settings;
create policy "Anon reads non-sensitive site settings"
on public.site_settings for select
to anon, authenticated
using (
  id = 'default'
  or key in ('store_config', 'setup_complete')
);

drop policy if exists "Owner or unlocked editor updates site settings" on public.site_settings;
create policy "Owner or unlocked editor updates site settings"
on public.site_settings for update
to authenticated
using (
  id = 'default'
  and (
    public.current_user_role() = 'owner'
    or public.has_active_editor_session()
  )
)
with check (
  id = 'default'
  and (
    public.current_user_role() = 'owner'
    or public.has_active_editor_session()
  )
);

-- Site content tables (pages, homepage_sections, menus):
-- Public read; writes strictly require an active unlocked Site Editor session (Owner or Editor)
drop policy if exists "Public reads pages" on public.pages;
create policy "Public reads pages" on public.pages for select using (true);
drop policy if exists "Unlocked editor manages pages" on public.pages;
create policy "Unlocked editor manages pages" on public.pages for all
using (public.has_active_editor_session())
with check (public.has_active_editor_session());

drop policy if exists "Public reads homepage sections" on public.homepage_sections;
create policy "Public reads homepage sections" on public.homepage_sections for select using (true);
drop policy if exists "Unlocked editor manages homepage sections" on public.homepage_sections;
create policy "Unlocked editor manages homepage sections" on public.homepage_sections for all
using (public.has_active_editor_session())
with check (public.has_active_editor_session());

drop policy if exists "Public reads menus" on public.menus;
create policy "Public reads menus" on public.menus for select using (true);
drop policy if exists "Unlocked editor manages menus" on public.menus;
create policy "Unlocked editor manages menus" on public.menus for all
using (public.has_active_editor_session())
with check (public.has_active_editor_session());

-- Categories & Products: Public reads visible; Owner and Staff manage
drop policy if exists "Public reads categories" on public.categories;
create policy "Public reads categories" on public.categories for select using (true);
drop policy if exists "Owner and staff manage categories" on public.categories;
create policy "Owner and staff manage categories" on public.categories for all
using (public.current_user_role() in ('owner', 'staff'))
with check (public.current_user_role() in ('owner', 'staff'));

drop policy if exists "Public reads visible products" on public.products;
create policy "Public reads visible products" on public.products for select
using (visible = true or public.current_user_role() in ('owner', 'staff'));
drop policy if exists "Owner and staff manage products" on public.products;
create policy "Owner and staff manage products" on public.products for all
using (public.current_user_role() in ('owner', 'staff'))
with check (public.current_user_role() in ('owner', 'staff'));

-- Orders: Guests CANNOT read orders directly (must use get_order RPC); authenticated customers read own; Owner/Staff manage
drop policy if exists "Customers read own orders; owner and staff read all" on public.orders;
create policy "Customers read own orders; owner and staff read all"
on public.orders for select
using (
  (auth.uid() is not null and user_id = auth.uid())
  or public.current_user_role() in ('owner', 'staff')
);

drop policy if exists "Owner and staff update orders" on public.orders;
create policy "Owner and staff update orders"
on public.orders for update
using (public.current_user_role() in ('owner', 'staff'))
with check (public.current_user_role() in ('owner', 'staff'));

-- Marketing (Coupons & Banners): Public reads active; Owner manages
drop policy if exists "Public reads active coupons" on public.coupons;
create policy "Public reads active coupons" on public.coupons for select
using (active = true or public.current_user_role() = 'owner');
drop policy if exists "Owner manages coupons" on public.coupons;
create policy "Owner manages coupons" on public.coupons for all
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

drop policy if exists "Public reads active banners" on public.banners;
create policy "Public reads active banners" on public.banners for select
using (active = true or public.current_user_role() = 'owner');
drop policy if exists "Owner manages banners" on public.banners;
create policy "Owner manages banners" on public.banners for all
using (public.current_user_role() = 'owner')
with check (public.current_user_role() = 'owner');

-- Editor Sessions: User reads own sessions only (created via unlock_editor RPC)
drop policy if exists "Users read own editor sessions" on public.editor_sessions;
create policy "Users read own editor sessions" on public.editor_sessions for select
using (user_id = auth.uid());

-- Audit Log: Owner reads & updates; authenticated admin/editor inserts
drop policy if exists "Owner reads audit log" on public.audit_log;
create policy "Owner reads audit log" on public.audit_log for select
using (public.current_user_role() = 'owner');
drop policy if exists "Admin writes audit log" on public.audit_log;
create policy "Admin writes audit log" on public.audit_log for insert
with check (public.current_user_role() in ('owner', 'editor', 'staff'));
drop policy if exists "Owner updates audit log" on public.audit_log;
create policy "Owner updates audit log" on public.audit_log for update
using (public.current_user_role() = 'owner');

-- 5. RPC FUNCTIONS

-- Unlock Site Editor with server-side bcrypt verification (pgcrypto)
create or replace function public.unlock_editor(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_hash text;
  v_session_id uuid;
  v_expires timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role not in ('owner', 'editor') then
    raise exception 'Only Owner and Editor roles can unlock the Site Editor';
  end if;

  select password_hash into v_hash from public.editor_credentials where id = 'default';
  if v_hash is null or crypt(p_password, v_hash) <> v_hash then
    raise exception 'Invalid editor password';
  end if;

  delete from public.editor_sessions where user_id = auth.uid();

  v_expires := now() + interval '15 minutes';
  insert into public.editor_sessions (user_id, last_activity_at, expires_at)
  values (auth.uid(), now(), v_expires)
  returning id into v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'expires_at', v_expires
  );
end;
$$;

-- Touch / extend Site Editor session on activity (15 minutes rolling)
create or replace function public.touch_editor_session()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expires timestamptz;
begin
  v_expires := now() + interval '15 minutes';
  update public.editor_sessions
  set last_activity_at = now(), expires_at = v_expires
  where user_id = auth.uid() and expires_at > now();

  if not found then
    return jsonb_build_object('unlocked', false);
  end if;

  return jsonb_build_object('unlocked', true, 'expires_at', v_expires);
end;
$$;

-- Lock Site Editor immediately
create or replace function public.lock_editor()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.editor_sessions where user_id = auth.uid();
end;
$$;

-- Change Site Editor password (Owner only)
create or replace function public.change_editor_password(p_current_password text, p_new_password text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
begin
  if public.current_user_role() <> 'owner' then
    raise exception 'Only the Owner can change the editor password';
  end if;

  if length(trim(p_new_password)) < 6 then
    raise exception 'New password must be at least 6 characters';
  end if;

  select password_hash into v_hash from public.editor_credentials where id = 'default';
  if v_hash is not null and crypt(p_current_password, v_hash) <> v_hash then
    raise exception 'Current password is incorrect';
  end if;

  insert into public.editor_credentials (id, password_hash, updated_at)
  values ('default', crypt(p_new_password, gen_salt('bf', 10)), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  -- Force re-unlock on all active editor sessions
  delete from public.editor_sessions;
end;
$$;

-- Guest-safe create_order RPC
create or replace function public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_address_line_1 text,
  p_area_landmark text,
  p_city text,
  p_state text,
  p_pin_code text,
  p_items jsonb,
  p_subtotal numeric,
  p_shipping numeric,
  p_discount numeric,
  p_total numeric,
  p_coupon_code text,
  p_utr text,
  p_payment_proof_path text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_no text;
  v_order_id uuid;
begin
  if length(trim(p_customer_name)) = 0 or length(regexp_replace(p_customer_phone, '\D', '', 'g')) < 10 then
    raise exception 'Valid customer name and mobile number are required';
  end if;

  v_order_no := 'ORD-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));

  insert into public.orders (
    order_no, user_id, customer_name, customer_phone, customer_email,
    address_line_1, area_landmark, city, state, pin_code,
    items, subtotal, shipping, discount, total, coupon_code,
    utr, payment_proof_path, status
  )
  values (
    v_order_no, auth.uid(), trim(p_customer_name), trim(p_customer_phone), coalesce(trim(p_customer_email), ''),
    trim(p_address_line_1), coalesce(trim(p_area_landmark), ''), trim(p_city), trim(p_state), trim(p_pin_code),
    p_items, p_subtotal, p_shipping, p_discount, p_total, p_coupon_code,
    coalesce(trim(p_utr), ''), p_payment_proof_path, 'awaiting_verification'
  )
  returning id into v_order_id;

  return jsonb_build_object(
    'id', v_order_id,
    'order_no', v_order_no,
    'status', 'awaiting_verification'
  );
end;
$$;

-- Guest-safe get_order RPC (requires matching order_no AND phone)
create or replace function public.get_order(p_order_no text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_digits text;
  v_order public.orders%rowtype;
begin
  v_digits := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(v_digits) < 10 then
    return null;
  end if;

  select * into v_order
  from public.orders
  where lower(order_no) = lower(trim(p_order_no))
    and right(regexp_replace(customer_phone, '\D', '', 'g'), 10) = v_digits
  limit 1;

  if not found then
    return null;
  end if;

  return to_jsonb(v_order);
end;
$$;

-- One-time First-Run Setup RPC (SECURITY DEFINER)
-- Saves branding, owner profile, hashed editor password (in private editor_credentials),
-- and marks site_settings key = 'setup_complete' to true.
-- Refuses to run if setup_complete is already true OR if an owner already exists.
drop function if exists public.bootstrap_store(text, text, text, text, text);

create or replace function public.complete_setup(
  p_business_name text,
  p_primary_color text,
  p_industry text default '',
  p_logo_url text default null,
  p_owner_name text default '',
  p_owner_email text default '',
  p_editor_password text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_auth_email text;
  v_business_name text;
  v_primary_color text;
  v_owner_name text;
  v_owner_email text;
begin
  -- Serialize concurrent first-run attempts
  perform pg_advisory_xact_lock(74829104);

  if exists (
    select 1
    from public.site_settings
    where key = 'setup_complete' and value = 'true'::jsonb
  ) then
    raise exception 'Store setup is already complete';
  end if;

  if exists (
    select 1
    from public.profiles
    where role = 'owner'
  ) then
    raise exception 'An owner account already exists';
  end if;

  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Owner account must be signed in before completing setup';
  end if;

  v_business_name := trim(coalesce(p_business_name, ''));
  if length(v_business_name) = 0 then
    raise exception 'Business name is required';
  end if;

  if length(trim(coalesce(p_editor_password, ''))) < 6 then
    raise exception 'Site Editor password must be at least 6 characters';
  end if;

  v_primary_color := trim(coalesce(p_primary_color, '#1F6F5C'));
  if v_primary_color !~ '^#[0-9A-Fa-f]{6}$' then
    v_primary_color := '#1F6F5C';
  end if;

  select email into v_auth_email from auth.users where id = v_uid;
  v_owner_email := coalesce(nullif(trim(v_auth_email), ''), nullif(trim(p_owner_email), ''));
  if v_owner_email is null then
    raise exception 'Valid owner email is required';
  end if;
  v_owner_name := coalesce(nullif(trim(p_owner_name), ''), v_owner_email);

  insert into public.profiles (id, email, full_name, role, updated_at)
  values (v_uid, lower(v_owner_email), v_owner_name, 'owner', now())
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        role = 'owner',
        updated_at = now();

  insert into public.site_settings (
    id, key, business_name, primary_color, industry, logo_url,
    upi_payee_name, seo_title, updated_at
  )
  values (
    'default', 'store_config', v_business_name, v_primary_color,
    coalesce(trim(p_industry), ''), p_logo_url,
    v_business_name, v_business_name, now()
  )
  on conflict (id) do update
    set key = 'store_config',
        business_name = excluded.business_name,
        primary_color = excluded.primary_color,
        industry = excluded.industry,
        logo_url = excluded.logo_url,
        upi_payee_name = excluded.upi_payee_name,
        seo_title = excluded.seo_title,
        updated_at = now();

  insert into public.editor_credentials (id, password_hash, updated_at)
  values ('default', crypt(p_editor_password, gen_salt('bf', 10)), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  insert into public.site_settings (id, key, value, updated_at)
  values ('setup_complete', 'setup_complete', 'true'::jsonb, now())
  on conflict (id) do update
    set key = 'setup_complete',
        value = 'true'::jsonb,
        updated_at = now();

  return jsonb_build_object(
    'setup_complete', true,
    'owner_id', v_uid,
    'owner_email', lower(v_owner_email),
    'owner_name', v_owner_name,
    'business_name', v_business_name
  );
end;
$$;

revoke all on function public.complete_setup(text, text, text, text, text, text, text) from public;
grant execute on function public.complete_setup(text, text, text, text, text, text, text) to authenticated;

-- 6. STORAGE BUCKETS & POLICIES

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

-- Media bucket: Public read, Owner/Editor/Staff upload
drop policy if exists "Public read media" on storage.objects;
create policy "Public read media"
on storage.objects for select
using (bucket_id = 'media');

drop policy if exists "Admins manage media" on storage.objects;
create policy "Admins manage media"
on storage.objects for all
using (bucket_id = 'media' and public.current_user_role() in ('owner', 'editor', 'staff'))
with check (bucket_id = 'media' and public.current_user_role() in ('owner', 'editor', 'staff'));

-- Payment-proofs bucket (private): Anyone can upload proof at checkout; only Owner/Staff can read/sign URLs
drop policy if exists "Buyers upload payment proofs" on storage.objects;
create policy "Buyers upload payment proofs"
on storage.objects for insert
with check (bucket_id = 'payment-proofs');

drop policy if exists "Owner and staff read payment proofs" on storage.objects;
create policy "Owner and staff read payment proofs"
on storage.objects for select
using (bucket_id = 'payment-proofs' and public.current_user_role() in ('owner', 'staff'));

-- 7. NEUTRAL PLACEHOLDER SEED DATA

insert into public.site_settings (
  id, key, business_name, short_description, social_links, primary_color,
  announcement_text, upi_id, upi_payee_name, upi_instruction
)
values (
  'default',
  'store_config',
  '[Business Name]',
  '[Short business description]',
  '[Social links]',
  '#1F6F5C',
  '[Announcement: free delivery over ₹X]',
  '[shop@upi]',
  '[Business Name]',
  'Scan, pay the exact amount, then upload the screenshot and UTR.'
)
on conflict (id) do nothing;

insert into public.homepage_sections (type, label, enabled, sort_order, config)
values
  ('hero', 'Hero slider', true, 1, '{"slides":[{"id":"s1","headline":"[Headline for your business]","supporting_text":"[One line about your products or offer.]","button_label":"Shop now","button_link":"/shop","secondary_label":"Learn more","secondary_link":"/about","image_url":null}]}'::jsonb),
  ('categories', 'Category grid', true, 2, '{"heading":"Shop by category"}'::jsonb),
  ('featured_products', 'Featured products', true, 3, '{"heading":"Featured products","count":4}'::jsonb),
  ('offer_banner', 'Offer banner', true, 4, '{"headline":"[Offer headline]","details":"[Offer details, code or deadline]","button_label":"Claim offer","button_link":"/shop","image_url":null}'::jsonb),
  ('testimonials', 'Testimonials', true, 5, '{"heading":"What customers say","items":[{"id":"t1","text":"[Customer review text goes here.]","author":"[Customer name]"},{"id":"t2","text":"[Customer review text goes here.]","author":"[Customer name]"},{"id":"t3","text":"[Customer review text goes here.]","author":"[Customer name]"}]}'::jsonb),
  ('brand_logos', 'Brand logos', true, 6, '{"logos":["Brand logo","Brand logo","Brand logo","Brand logo","Brand logo"]}'::jsonb),
  ('newsletter', 'Newsletter', true, 7, '{"heading":"Stay in the loop","pitch":"[Newsletter pitch.]","button_label":"Subscribe"}'::jsonb),
  ('footer', 'Footer', true, 8, '{}'::jsonb)
on conflict do nothing;

insert into public.menus (location, title, items)
values
  ('header', 'Main Navigation', '[{"id":"m1","label":"Shop","url":"/shop"},{"id":"m2","label":"About","url":"/about"},{"id":"m3","label":"Contact","url":"/contact"},{"id":"m4","label":"Track order","url":"/track"}]'::jsonb),
  ('footer_shop', 'Shop', '[{"id":"fs1","label":"All products","url":"/shop"},{"id":"fs2","label":"Offers","url":"/shop?filter=sale"}]'::jsonb),
  ('footer_help', 'Help', '[{"id":"fh1","label":"Track order","url":"/track"},{"id":"fh2","label":"Shipping","url":"/pages/shipping"},{"id":"fh3","label":"Returns","url":"/pages/refund"}]'::jsonb),
  ('footer_company', 'Company', '[{"id":"fc1","label":"About","url":"/about"},{"id":"fc2","label":"Contact","url":"/contact"},{"id":"fc3","label":"Privacy","url":"/pages/privacy"},{"id":"fc4","label":"Terms","url":"/pages/terms"}]'::jsonb)
on conflict (location) do nothing;

insert into public.pages (slug, title, updated_label, intro_paragraphs, value_cards, sections)
values
  ('about', 'About [Business Name]', 'Last updated [date]',
    '["[Your story: who you are, what you sell and why customers trust you. Edited from Site Editor → Pages.]","[Second paragraph: your values, years in business, location.]"]'::jsonb,
    '[{"title":"[Value one]","description":"[Short description]"},{"title":"[Value two]","description":"[Short description]"},{"title":"[Value three]","description":"[Short description]"}]'::jsonb,
    '[]'::jsonb),
  ('privacy', 'Privacy policy', 'Last updated [date]', '[]'::jsonb, '[]'::jsonb,
    '[{"heading":"[Section heading]","body":"[Section text, written with the rich-text editor in Site Editor → Pages. The same layout is used for Terms, Shipping and Refund policies.]"},{"heading":"[Section heading]","body":"[Section text]"},{"heading":"[Section heading]","body":"[Section text]"}]'::jsonb),
  ('terms', 'Terms and conditions', 'Last updated [date]', '[]'::jsonb, '[]'::jsonb,
    '[{"heading":"[Section heading]","body":"[Section text, written with the rich-text editor in Site Editor → Pages.]"},{"heading":"[Section heading]","body":"[Section text]"}]'::jsonb),
  ('shipping', 'Shipping policy', 'Last updated [date]', '[]'::jsonb, '[]'::jsonb,
    '[{"heading":"[Section heading]","body":"[Section text, written with the rich-text editor in Site Editor → Pages.]"},{"heading":"[Section heading]","body":"[Section text]"}]'::jsonb),
  ('refund', 'Refund and returns policy', 'Last updated [date]', '[]'::jsonb, '[]'::jsonb,
    '[{"heading":"[Section heading]","body":"[Section text, written with the rich-text editor in Site Editor → Pages.]"},{"heading":"[Section heading]","body":"[Section text]"}]'::jsonb)
on conflict (slug) do nothing;

insert into public.coupons (code, discount_type, discount_value, display_label, min_order, expires_at, active)
values
  ('[CODE10]', 'percent', 10, '10% off', 0, '[date]', true),
  ('[FREESHIP]', 'free_shipping', 0, 'Free shipping', 0, '[date]', true)
on conflict (code) do nothing;

-- ============================================================================
-- 8. ADDITIVE MIGRATION (Safe to run standalone on an existing Supabase DB)
-- ============================================================================
-- Run this section in Supabase SQL Editor if you already executed an earlier
-- version of schema.sql. It is idempotent and preserves all existing data.

create extension if not exists pgcrypto;

-- 8a. Private table for hashed Site Editor password (zero public policies)
create table if not exists public.editor_credentials (
  id text primary key default 'default',
  password_hash text not null,
  updated_at timestamptz not null default now()
);

alter table public.editor_credentials enable row level security;
revoke all on table public.editor_credentials from public, anon, authenticated;

-- 8b. Move any existing editor_password_hash out of site_settings & add key/value columns
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'site_settings'
      and column_name = 'editor_password_hash'
  ) then
    insert into public.editor_credentials (id, password_hash, updated_at)
    select 'default', editor_password_hash, now()
    from public.site_settings
    where id = 'default'
      and editor_password_hash is not null
      and length(trim(editor_password_hash)) > 0
    on conflict (id) do update
      set password_hash = excluded.password_hash,
          updated_at = now();

    drop view if exists public.public_site_settings;
    alter table public.site_settings drop column editor_password_hash;
  end if;
end $$;

alter table public.site_settings add column if not exists key text;
alter table public.site_settings add column if not exists value jsonb;

create unique index if not exists site_settings_key_unique_idx
  on public.site_settings (key)
  where key is not null;

update public.site_settings
set key = 'store_config'
where id = 'default' and key is null;

create or replace view public.public_site_settings as
select
  id, business_name, short_description, social_links, industry, logo_url,
  primary_color, announcement_text, announcement_enabled, upi_enabled,
  upi_qr_url, upi_id, upi_payee_name, upi_instruction,
  require_payment_screenshot, require_utr, require_mobile,
  require_full_address, require_pin, show_email_optional,
  owner_whatsapp, show_whatsapp_on_orders, flat_shipping_amount,
  free_shipping_above, gst_number, shop_address, contact_phone,
  contact_email, shop_hours, map_embed_url, seo_title, seo_description,
  updated_at
from public.site_settings
where id = 'default';

-- 8c. RLS SELECT policy for anonymous & authenticated visitors on non-sensitive site_settings
grant select on public.site_settings to anon, authenticated;
grant select on public.public_site_settings to anon, authenticated;

drop policy if exists "Public reads site settings" on public.site_settings;
drop policy if exists "Anon reads non-sensitive site settings" on public.site_settings;
create policy "Anon reads non-sensitive site settings"
on public.site_settings for select
to anon, authenticated
using (
  id = 'default'
  or key in ('store_config', 'setup_complete')
);

drop policy if exists "Owner or unlocked editor updates site settings" on public.site_settings;
create policy "Owner or unlocked editor updates site settings"
on public.site_settings for update
to authenticated
using (
  id = 'default'
  and (
    public.current_user_role() = 'owner'
    or public.has_active_editor_session()
  )
)
with check (
  id = 'default'
  and (
    public.current_user_role() = 'owner'
    or public.has_active_editor_session()
  )
);

-- 8d. Update unlock_editor & change_editor_password to read/write private editor_credentials
create or replace function public.unlock_editor(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_hash text;
  v_session_id uuid;
  v_expires timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role not in ('owner', 'editor') then
    raise exception 'Only Owner and Editor roles can unlock the Site Editor';
  end if;

  select password_hash into v_hash from public.editor_credentials where id = 'default';
  if v_hash is null or crypt(p_password, v_hash) <> v_hash then
    raise exception 'Invalid editor password';
  end if;

  delete from public.editor_sessions where user_id = auth.uid();

  v_expires := now() + interval '15 minutes';
  insert into public.editor_sessions (user_id, last_activity_at, expires_at)
  values (auth.uid(), now(), v_expires)
  returning id into v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'expires_at', v_expires
  );
end;
$$;

create or replace function public.change_editor_password(p_current_password text, p_new_password text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
begin
  if public.current_user_role() <> 'owner' then
    raise exception 'Only the Owner can change the editor password';
  end if;

  if length(trim(p_new_password)) < 6 then
    raise exception 'New password must be at least 6 characters';
  end if;

  select password_hash into v_hash from public.editor_credentials where id = 'default';
  if v_hash is not null and crypt(p_current_password, v_hash) <> v_hash then
    raise exception 'Current password is incorrect';
  end if;

  insert into public.editor_credentials (id, password_hash, updated_at)
  values ('default', crypt(p_new_password, gen_salt('bf', 10)), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  delete from public.editor_sessions;
end;
$$;

-- 8e. Replace legacy bootstrap_store with guarded complete_setup RPC
drop function if exists public.bootstrap_store(text, text, text, text, text);

create or replace function public.complete_setup(
  p_business_name text,
  p_primary_color text,
  p_industry text default '',
  p_logo_url text default null,
  p_owner_name text default '',
  p_owner_email text default '',
  p_editor_password text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_auth_email text;
  v_business_name text;
  v_primary_color text;
  v_owner_name text;
  v_owner_email text;
begin
  perform pg_advisory_xact_lock(74829104);

  if exists (
    select 1
    from public.site_settings
    where key = 'setup_complete' and value = 'true'::jsonb
  ) then
    raise exception 'Store setup is already complete';
  end if;

  if exists (
    select 1
    from public.profiles
    where role = 'owner'
  ) then
    raise exception 'An owner account already exists';
  end if;

  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Owner account must be signed in before completing setup';
  end if;

  v_business_name := trim(coalesce(p_business_name, ''));
  if length(v_business_name) = 0 then
    raise exception 'Business name is required';
  end if;

  if length(trim(coalesce(p_editor_password, ''))) < 6 then
    raise exception 'Site Editor password must be at least 6 characters';
  end if;

  v_primary_color := trim(coalesce(p_primary_color, '#1F6F5C'));
  if v_primary_color !~ '^#[0-9A-Fa-f]{6}$' then
    v_primary_color := '#1F6F5C';
  end if;

  select email into v_auth_email from auth.users where id = v_uid;
  v_owner_email := coalesce(nullif(trim(v_auth_email), ''), nullif(trim(p_owner_email), ''));
  if v_owner_email is null then
    raise exception 'Valid owner email is required';
  end if;
  v_owner_name := coalesce(nullif(trim(p_owner_name), ''), v_owner_email);

  insert into public.profiles (id, email, full_name, role, updated_at)
  values (v_uid, lower(v_owner_email), v_owner_name, 'owner', now())
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        role = 'owner',
        updated_at = now();

  insert into public.site_settings (
    id, key, business_name, primary_color, industry, logo_url,
    upi_payee_name, seo_title, updated_at
  )
  values (
    'default', 'store_config', v_business_name, v_primary_color,
    coalesce(trim(p_industry), ''), p_logo_url,
    v_business_name, v_business_name, now()
  )
  on conflict (id) do update
    set key = 'store_config',
        business_name = excluded.business_name,
        primary_color = excluded.primary_color,
        industry = excluded.industry,
        logo_url = excluded.logo_url,
        upi_payee_name = excluded.upi_payee_name,
        seo_title = excluded.seo_title,
        updated_at = now();

  insert into public.editor_credentials (id, password_hash, updated_at)
  values ('default', crypt(p_editor_password, gen_salt('bf', 10)), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  insert into public.site_settings (id, key, value, updated_at)
  values ('setup_complete', 'setup_complete', 'true'::jsonb, now())
  on conflict (id) do update
    set key = 'setup_complete',
        value = 'true'::jsonb,
        updated_at = now();

  return jsonb_build_object(
    'setup_complete', true,
    'owner_id', v_uid,
    'owner_email', lower(v_owner_email),
    'owner_name', v_owner_name,
    'business_name', v_business_name
  );
end;
$$;

revoke all on function public.complete_setup(text, text, text, text, text, text, text) from public;
grant execute on function public.complete_setup(text, text, text, text, text, text, text) to authenticated;

-- 8f. Backfill setup_complete = true if an owner already exists in this database
insert into public.site_settings (id, key, value, updated_at)
select 'setup_complete', 'setup_complete', 'true'::jsonb, now()
where exists (select 1 from public.profiles where role = 'owner')
on conflict (id) do update
  set key = 'setup_complete',
      value = 'true'::jsonb,
      updated_at = now();

