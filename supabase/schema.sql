-- ============================================================================
-- Reusable Mobile-First Ecommerce Storefront + Admin Panel
-- Complete Supabase PostgreSQL Schema, RLS Policies, Storage Buckets, RPCs, Seed
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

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

create table if not exists public.admin_accounts (
  id uuid primary key default gen_random_uuid(),
  login_id text unique not null,
  full_name text not null default '',
  role public.user_role not null check (role in ('owner', 'editor', 'staff')),
  password_hash text not null,
  active boolean not null default true,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_accounts_login_id_normalized
    check (login_id = lower(trim(login_id)) and length(login_id) > 0)
);

create table if not exists public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admin_accounts(id) on delete cascade,
  token_hash text unique not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '12 hours'),
  revoked boolean not null default false
);

create index if not exists admin_sessions_admin_id_idx
  on public.admin_sessions (admin_id);

create table if not exists public.editor_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.admin_accounts(id) on delete cascade,
  user_id uuid,
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_name text not null default '[User]',
  action_summary text not null,
  entity_type text not null,
  previous_snapshot jsonb,
  reverted boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. HELPER FUNCTIONS FOR RLS

create or replace function public.current_admin_id()
returns uuid
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_headers_raw text;
  v_token text;
  v_token_hash text;
  v_admin_id uuid;
begin
  v_headers_raw := current_setting('request.headers', true);
  if v_headers_raw is null or length(trim(v_headers_raw)) = 0 then
    return null;
  end if;

  begin
    v_token := nullif(trim(v_headers_raw::json ->> 'x-admin-token'), '');
  exception when others then
    return null;
  end;

  if v_token is null then
    return null;
  end if;

  v_token_hash := encode(extensions.digest(convert_to(v_token, 'utf8'), 'sha256'), 'hex');

  select s.admin_id into v_admin_id
  from public.admin_sessions s
  join public.admin_accounts a on a.id = s.admin_id
  where s.token_hash = v_token_hash
    and s.revoked = false
    and s.expires_at > now()
    and a.active = true
  limit 1;

  return v_admin_id;
end;
$$;

create or replace function public.current_admin_role()
returns public.user_role
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_admin_id uuid;
  v_role public.user_role;
begin
  v_admin_id := public.current_admin_id();
  if v_admin_id is null then
    return null;
  end if;

  select a.role into v_role
  from public.admin_accounts a
  where a.id = v_admin_id
    and a.active = true;

  return v_role;
end;
$$;

create or replace function public.current_user_role()
returns public.user_role
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_admin_role public.user_role;
begin
  v_admin_role := public.current_admin_role();
  if v_admin_role is not null then
    return v_admin_role;
  end if;

  if auth.uid() is not null then
    return 'customer'::public.user_role;
  end if;

  return null;
end;
$$;

create or replace function public.has_active_editor_session()
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    public.current_admin_role() in ('owner', 'editor')
    and exists (
      select 1
      from public.editor_sessions es
      where es.admin_id = public.current_admin_id()
        and es.expires_at > now()
    );
$$;

-- 4. ROW LEVEL SECURITY (RLS)

alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.editor_credentials enable row level security;
alter table public.admin_accounts enable row level security;
alter table public.admin_sessions enable row level security;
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

-- Lock down private tables so no public or client role can ever read/write them directly
revoke all on table public.editor_credentials from public, anon, authenticated;
revoke all on table public.admin_accounts from public, anon, authenticated;
revoke all on table public.admin_sessions from public, anon, authenticated;

-- Auto-create customer profile on auth signup (customers only)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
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
to anon, authenticated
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

-- Editor Sessions: Admin reads own sessions only (created via unlock_editor RPC)
drop policy if exists "Users read own editor sessions" on public.editor_sessions;
create policy "Users read own editor sessions" on public.editor_sessions for select
using (admin_id = public.current_admin_id());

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

-- Table-level grants for anon/authenticated (row-level policies enforce all access rules)
grant select, insert, update, delete on
  public.site_settings,
  public.pages,
  public.homepage_sections,
  public.menus,
  public.categories,
  public.products,
  public.orders,
  public.coupons,
  public.banners,
  public.audit_log,
  public.profiles
to anon, authenticated;

grant select on public.editor_sessions to anon, authenticated;

-- 5. RPC FUNCTIONS

-- Unlock Site Editor with server-side bcrypt verification (pgcrypto)
create or replace function public.unlock_editor(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin_id uuid;
  v_role public.user_role;
  v_hash text;
  v_session_id uuid;
  v_expires timestamptz;
begin
  v_admin_id := public.current_admin_id();
  v_role := public.current_admin_role();

  if v_admin_id is null or v_role is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if v_role not in ('owner', 'editor') then
    raise exception 'Only Owner and Editor roles can unlock the Site Editor';
  end if;

  select password_hash into v_hash from public.editor_credentials where id = 'default';
  if v_hash is null or extensions.crypt(coalesce(p_password, ''), v_hash) <> v_hash then
    raise exception 'Invalid editor password';
  end if;

  delete from public.editor_sessions where admin_id = v_admin_id;

  v_expires := now() + interval '15 minutes';
  insert into public.editor_sessions (admin_id, user_id, last_activity_at, expires_at)
  values (v_admin_id, null, now(), v_expires)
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
set search_path = public, extensions
as $$
declare
  v_admin_id uuid;
  v_expires timestamptz;
begin
  v_admin_id := public.current_admin_id();
  if v_admin_id is null then
    raise exception 'Invalid or expired admin session';
  end if;

  v_expires := now() + interval '15 minutes';
  update public.editor_sessions
  set last_activity_at = now(), expires_at = v_expires
  where admin_id = v_admin_id and expires_at > now();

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
set search_path = public, extensions
as $$
declare
  v_admin_id uuid;
begin
  v_admin_id := public.current_admin_id();
  if v_admin_id is null then
    raise exception 'Invalid or expired admin session';
  end if;

  delete from public.editor_sessions where admin_id = v_admin_id;
end;
$$;

-- Change Site Editor password (Owner only)
create or replace function public.change_editor_password(p_current_password text, p_new_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  if public.current_admin_role() is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if public.current_admin_role() <> 'owner' then
    raise exception 'Only the Owner can change the editor password';
  end if;

  if length(trim(coalesce(p_new_password, ''))) < 6 then
    raise exception 'New password must be at least 6 characters';
  end if;

  select password_hash into v_hash from public.editor_credentials where id = 'default';
  if v_hash is not null and extensions.crypt(coalesce(p_current_password, ''), v_hash) <> v_hash then
    raise exception 'Current password is incorrect';
  end if;

  insert into public.editor_credentials (id, password_hash, updated_at)
  values ('default', extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  delete from public.editor_sessions;
end;
$$;

-- Custom Admin Authentication & Account Management RPCs
create or replace function public.admin_login(p_login_id text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_login text;
  v_acc public.admin_accounts%rowtype;
  v_next_attempts integer;
  v_token text;
  v_token_hash text;
  v_expires timestamptz;
begin
  v_login := lower(trim(coalesce(p_login_id, '')));
  if length(v_login) = 0 or length(coalesce(p_password, '')) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Invalid login ID or password');
  end if;

  select * into v_acc
  from public.admin_accounts
  where login_id = v_login
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Invalid login ID or password');
  end if;

  if not v_acc.active then
    return jsonb_build_object('ok', false, 'error', 'Account is deactivated. Ask the owner for help.');
  end if;

  if v_acc.locked_until is not null and v_acc.locked_until > now() then
    return jsonb_build_object(
      'ok', false,
      'error', 'Too many failed attempts. Account is locked for 15 minutes.'
    );
  end if;

  if extensions.crypt(p_password, v_acc.password_hash) <> v_acc.password_hash then
    v_next_attempts := v_acc.failed_attempts + 1;
    if v_next_attempts >= 5 then
      update public.admin_accounts
      set failed_attempts = v_next_attempts,
          locked_until = now() + interval '15 minutes',
          updated_at = now()
      where id = v_acc.id;
    else
      update public.admin_accounts
      set failed_attempts = v_next_attempts,
          updated_at = now()
      where id = v_acc.id;
    end if;

    return jsonb_build_object('ok', false, 'error', 'Invalid login ID or password');
  end if;

  update public.admin_accounts
  set failed_attempts = 0,
      locked_until = null,
      updated_at = now()
  where id = v_acc.id;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(convert_to(v_token, 'utf8'), 'sha256'), 'hex');
  v_expires := now() + interval '12 hours';

  insert into public.admin_sessions (admin_id, token_hash, created_at, last_seen_at, expires_at, revoked)
  values (v_acc.id, v_token_hash, now(), now(), v_expires, false);

  return jsonb_build_object(
    'ok', true,
    'id', v_acc.id,
    'login_id', v_acc.login_id,
    'token', v_token,
    'expires_at', v_expires,
    'role', v_acc.role,
    'full_name', v_acc.full_name
  );
end;
$$;

create or replace function public.admin_logout()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_headers_raw text;
  v_token text;
  v_token_hash text;
  v_admin_id uuid;
begin
  v_headers_raw := current_setting('request.headers', true);
  if v_headers_raw is null then
    return;
  end if;

  begin
    v_token := nullif(trim(v_headers_raw::json ->> 'x-admin-token'), '');
  exception when others then
    return;
  end;

  if v_token is null then
    return;
  end if;

  v_token_hash := encode(extensions.digest(convert_to(v_token, 'utf8'), 'sha256'), 'hex');

  update public.admin_sessions
  set revoked = true
  where token_hash = v_token_hash
  returning admin_id into v_admin_id;

  if v_admin_id is not null then
    delete from public.editor_sessions where admin_id = v_admin_id;
  end if;
end;
$$;

create or replace function public.admin_me()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_headers_raw text;
  v_token text;
  v_token_hash text;
  v_session_id uuid;
  v_expires timestamptz;
  v_acc public.admin_accounts%rowtype;
  v_editor_expires timestamptz;
begin
  v_headers_raw := current_setting('request.headers', true);
  if v_headers_raw is null or length(trim(v_headers_raw)) = 0 then
    raise exception 'Invalid or expired admin session';
  end if;

  begin
    v_token := nullif(trim(v_headers_raw::json ->> 'x-admin-token'), '');
  exception when others then
    raise exception 'Invalid or expired admin session';
  end;

  if v_token is null then
    raise exception 'Invalid or expired admin session';
  end if;

  v_token_hash := encode(extensions.digest(convert_to(v_token, 'utf8'), 'sha256'), 'hex');

  select s.id, s.expires_at, a.*
  into v_session_id, v_expires, v_acc
  from public.admin_sessions s
  join public.admin_accounts a on a.id = s.admin_id
  where s.token_hash = v_token_hash
    and s.revoked = false
    and s.expires_at > now()
    and a.active = true
  limit 1;

  if not found then
    raise exception 'Invalid or expired admin session';
  end if;

  update public.admin_sessions
  set last_seen_at = now()
  where id = v_session_id;

  select es.expires_at into v_editor_expires
  from public.editor_sessions es
  where es.admin_id = v_acc.id
    and es.expires_at > now()
  order by es.expires_at desc
  limit 1;

  return jsonb_build_object(
    'id', v_acc.id,
    'login_id', v_acc.login_id,
    'full_name', v_acc.full_name,
    'role', v_acc.role,
    'expires_at', v_expires,
    'editor_expires_at', v_editor_expires
  );
end;
$$;

create or replace function public.admin_change_my_password(p_old_password text, p_new_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_admin_id uuid;
  v_hash text;
  v_token text;
  v_token_hash text;
begin
  v_admin_id := public.current_admin_id();
  if v_admin_id is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if length(trim(coalesce(p_new_password, ''))) < 8 then
    raise exception 'New password must be at least 8 characters';
  end if;

  select password_hash into v_hash
  from public.admin_accounts
  where id = v_admin_id and active = true;

  if v_hash is null or extensions.crypt(coalesce(p_old_password, ''), v_hash) <> v_hash then
    raise exception 'Current password is incorrect';
  end if;

  update public.admin_accounts
  set password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
      updated_at = now()
  where id = v_admin_id;

  begin
    v_token := nullif(trim(current_setting('request.headers', true)::json ->> 'x-admin-token'), '');
    if v_token is not null then
      v_token_hash := encode(extensions.digest(convert_to(v_token, 'utf8'), 'sha256'), 'hex');
      update public.admin_sessions
      set revoked = true
      where admin_id = v_admin_id and token_hash <> v_token_hash;
    end if;
  exception when others then
    null;
  end;
end;
$$;

create or replace function public.admin_list_accounts()
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_result jsonb;
begin
  if public.current_admin_role() is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if public.current_admin_role() <> 'owner' then
    raise exception 'Only the Owner can view admin accounts';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'login_id', a.login_id,
        'full_name', a.full_name,
        'role', a.role,
        'active', a.active,
        'locked_until', a.locked_until,
        'created_at', a.created_at,
        'updated_at', a.updated_at
      )
      order by
        case a.role when 'owner' then 1 when 'editor' then 2 else 3 end,
        a.created_at asc
    ),
    '[]'::jsonb
  )
  into v_result
  from public.admin_accounts a;

  return v_result;
end;
$$;

create or replace function public.admin_create_account(
  p_login_id text,
  p_full_name text,
  p_role public.user_role,
  p_temp_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_login text;
  v_name text;
  v_created public.admin_accounts%rowtype;
begin
  if public.current_admin_role() is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if public.current_admin_role() <> 'owner' then
    raise exception 'Only the Owner can create admin accounts';
  end if;

  v_login := lower(trim(coalesce(p_login_id, '')));
  if length(v_login) < 3 then
    raise exception 'Login ID must be at least 3 characters';
  end if;

  if p_role not in ('owner', 'editor', 'staff') then
    raise exception 'Role must be owner, editor, or staff';
  end if;

  if length(trim(coalesce(p_temp_password, ''))) < 8 then
    raise exception 'Temporary password must be at least 8 characters';
  end if;

  if exists (select 1 from public.admin_accounts where login_id = v_login) then
    raise exception 'An admin account with this login ID already exists';
  end if;

  v_name := coalesce(nullif(trim(p_full_name), ''), v_login);

  insert into public.admin_accounts (login_id, full_name, role, password_hash, active)
  values (
    v_login,
    v_name,
    p_role,
    extensions.crypt(p_temp_password, extensions.gen_salt('bf', 10)),
    true
  )
  returning * into v_created;

  return jsonb_build_object(
    'id', v_created.id,
    'login_id', v_created.login_id,
    'full_name', v_created.full_name,
    'role', v_created.role,
    'active', v_created.active,
    'locked_until', v_created.locked_until,
    'created_at', v_created.created_at,
    'updated_at', v_created.updated_at
  );
end;
$$;

create or replace function public.admin_set_role(p_admin_id uuid, p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_current_role public.user_role;
  v_active_owners integer;
begin
  if public.current_admin_role() is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if public.current_admin_role() <> 'owner' then
    raise exception 'Only the Owner can change account roles';
  end if;

  if p_role not in ('owner', 'editor', 'staff') then
    raise exception 'Role must be owner, editor, or staff';
  end if;

  select role into v_current_role from public.admin_accounts where id = p_admin_id;
  if not found then
    raise exception 'Admin account not found';
  end if;

  if v_current_role = 'owner' and p_role <> 'owner' then
    select count(*) into v_active_owners
    from public.admin_accounts
    where role = 'owner' and active = true and id <> p_admin_id;

    if v_active_owners = 0 then
      raise exception 'Cannot demote the last active Owner account';
    end if;
  end if;

  update public.admin_accounts
  set role = p_role, updated_at = now()
  where id = p_admin_id;

  if p_role = 'staff' then
    delete from public.editor_sessions where admin_id = p_admin_id;
  end if;
end;
$$;

create or replace function public.admin_set_active(p_admin_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_target public.admin_accounts%rowtype;
  v_active_owners integer;
begin
  if public.current_admin_role() is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if public.current_admin_role() <> 'owner' then
    raise exception 'Only the Owner can change account status';
  end if;

  select * into v_target from public.admin_accounts where id = p_admin_id;
  if not found then
    raise exception 'Admin account not found';
  end if;

  if not p_active then
    if p_admin_id = public.current_admin_id() then
      raise exception 'You cannot deactivate your own active account';
    end if;

    if v_target.role = 'owner' then
      select count(*) into v_active_owners
      from public.admin_accounts
      where role = 'owner' and active = true and id <> p_admin_id;

      if v_active_owners = 0 then
        raise exception 'Cannot deactivate the last active Owner account';
      end if;
    end if;
  end if;

  update public.admin_accounts
  set active = p_active,
      updated_at = now()
  where id = p_admin_id;

  if not p_active then
    update public.admin_sessions set revoked = true where admin_id = p_admin_id;
    delete from public.editor_sessions where admin_id = p_admin_id;
  end if;
end;
$$;

create or replace function public.admin_reset_password(p_admin_id uuid, p_new_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if public.current_admin_role() is null then
    raise exception 'Invalid or expired admin session';
  end if;

  if public.current_admin_role() <> 'owner' then
    raise exception 'Only the Owner can reset admin passwords';
  end if;

  if length(trim(coalesce(p_new_password, ''))) < 8 then
    raise exception 'New password must be at least 8 characters';
  end if;

  update public.admin_accounts
  set password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
      failed_attempts = 0,
      locked_until = null,
      updated_at = now()
  where id = p_admin_id;

  if not found then
    raise exception 'Admin account not found';
  end if;

  update public.admin_sessions set revoked = true where admin_id = p_admin_id;
  delete from public.editor_sessions where admin_id = p_admin_id;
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
set search_path = public, extensions
as $$
declare
  v_order_no text;
  v_order_id uuid;
begin
  if length(trim(p_customer_name)) = 0 or length(regexp_replace(p_customer_phone, '\D', '', 'g')) < 10 then
    raise exception 'Valid customer name and mobile number are required';
  end if;

  v_order_no := 'ORD-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 6));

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
-- Creates owner in admin_accounts, saves site_settings + editor_credentials, and sets setup_complete = true.
-- Refuses to run if setup_complete is already true OR if an owner already exists in admin_accounts.
drop function if exists public.bootstrap_store(text, text, text, text, text);
drop function if exists public.complete_setup(text, text, text, text, text, text, text);
drop function if exists public.complete_setup(text, text, text, text, text, text, text, text);

create or replace function public.complete_setup(
  p_business_name text,
  p_primary_color text,
  p_industry text default '',
  p_logo_url text default null,
  p_owner_login_id text default '',
  p_owner_name text default '',
  p_owner_password text default '',
  p_editor_password text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_business_name text;
  v_primary_color text;
  v_login_id text;
  v_owner_name text;
  v_owner_id uuid;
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
    from public.admin_accounts
    where role = 'owner'
  ) then
    raise exception 'An owner account already exists';
  end if;

  v_business_name := trim(coalesce(p_business_name, ''));
  if length(v_business_name) = 0 then
    raise exception 'Business name is required';
  end if;

  v_login_id := lower(trim(coalesce(p_owner_login_id, '')));
  if length(v_login_id) < 3 then
    raise exception 'Owner login ID must be at least 3 characters';
  end if;

  if length(trim(coalesce(p_owner_password, ''))) < 8 then
    raise exception 'Owner password must be at least 8 characters';
  end if;

  if length(trim(coalesce(p_editor_password, ''))) < 6 then
    raise exception 'Site Editor password must be at least 6 characters';
  end if;

  v_primary_color := trim(coalesce(p_primary_color, '#1F6F5C'));
  if v_primary_color !~ '^#[0-9A-Fa-f]{6}$' then
    v_primary_color := '#1F6F5C';
  end if;

  v_owner_name := coalesce(nullif(trim(p_owner_name), ''), v_login_id);

  insert into public.admin_accounts (login_id, full_name, role, password_hash, active)
  values (
    v_login_id,
    v_owner_name,
    'owner',
    extensions.crypt(p_owner_password, extensions.gen_salt('bf', 10)),
    true
  )
  returning id into v_owner_id;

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
  values ('default', extensions.crypt(p_editor_password, extensions.gen_salt('bf', 10)), now())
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
    'owner_id', v_owner_id,
    'login_id', v_login_id,
    'owner_name', v_owner_name,
    'business_name', v_business_name
  );
end;
$$;

-- Explicit EXECUTE grants for admin & setup RPCs (admin requests arrive as anon with x-admin-token)
revoke all on function public.current_admin_id() from public;
revoke all on function public.current_admin_role() from public;
revoke all on function public.current_user_role() from public;
revoke all on function public.has_active_editor_session() from public;
grant execute on function public.current_admin_id() to anon, authenticated;
grant execute on function public.current_admin_role() to anon, authenticated;
grant execute on function public.current_user_role() to anon, authenticated;
grant execute on function public.has_active_editor_session() to anon, authenticated;

revoke all on function public.unlock_editor(text) from public;
revoke all on function public.touch_editor_session() from public;
revoke all on function public.lock_editor() from public;
revoke all on function public.change_editor_password(text, text) from public;
grant execute on function public.unlock_editor(text) to anon, authenticated;
grant execute on function public.touch_editor_session() to anon, authenticated;
grant execute on function public.lock_editor() to anon, authenticated;
grant execute on function public.change_editor_password(text, text) to anon, authenticated;

revoke all on function public.admin_login(text, text) from public;
revoke all on function public.admin_logout() from public;
revoke all on function public.admin_me() from public;
revoke all on function public.admin_change_my_password(text, text) from public;
revoke all on function public.admin_list_accounts() from public;
revoke all on function public.admin_create_account(text, text, public.user_role, text) from public;
revoke all on function public.admin_set_role(uuid, public.user_role) from public;
revoke all on function public.admin_set_active(uuid, boolean) from public;
revoke all on function public.admin_reset_password(uuid, text) from public;
revoke all on function public.complete_setup(text, text, text, text, text, text, text, text) from public;

grant execute on function public.admin_login(text, text) to anon, authenticated;
grant execute on function public.admin_logout() to anon, authenticated;
grant execute on function public.admin_me() to anon, authenticated;
grant execute on function public.admin_change_my_password(text, text) to anon, authenticated;
grant execute on function public.admin_list_accounts() to anon, authenticated;
grant execute on function public.admin_create_account(text, text, public.user_role, text) to anon, authenticated;
grant execute on function public.admin_set_role(uuid, public.user_role) to anon, authenticated;
grant execute on function public.admin_set_active(uuid, boolean) to anon, authenticated;
grant execute on function public.admin_reset_password(uuid, text) to anon, authenticated;
grant execute on function public.complete_setup(text, text, text, text, text, text, text, text) to anon, authenticated;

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
-- 8. UPGRADING AN EXISTING DATABASE?
-- ============================================================================
-- For databases created with an earlier version of schema.sql, run
-- supabase/migrate_admin_auth.sql instead of re-running the full schema.


