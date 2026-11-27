-- ============================================================================
-- Additive Migration: Custom Admin Authentication (admin_accounts + admin_sessions)
-- ============================================================================
-- Replaces Supabase Auth for admin accounts (owner, editor, staff) ONLY.
-- Customers continue using Supabase Auth, public.profiles (role = 'customer'),
-- create_order, get_order, and guest checkout unchanged.
--
-- Safe to run on an existing Supabase database. Does NOT delete anything from auth.users.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- 1. Tables: public.admin_accounts and public.admin_sessions
-- ----------------------------------------------------------------------------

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

-- Lock down both tables completely: RLS enabled with ZERO policies + REVOKE ALL
alter table public.admin_accounts enable row level security;
alter table public.admin_sessions enable row level security;
revoke all on table public.admin_accounts from public, anon, authenticated;
revoke all on table public.admin_sessions from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Helper functions: current_admin_id(), current_admin_role(),
--    redefined current_user_role() and has_active_editor_session()
-- ----------------------------------------------------------------------------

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

-- Redefine current_user_role(): never reads owner/editor/staff from public.profiles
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

-- ----------------------------------------------------------------------------
-- 3. Update editor_sessions and audit_log foreign keys + site_settings update role
-- ----------------------------------------------------------------------------

alter table public.editor_sessions
  add column if not exists admin_id uuid references public.admin_accounts(id) on delete cascade;

alter table public.editor_sessions
  alter column user_id drop not null;

-- Drop foreign key from editor_sessions.user_id -> auth.users (keep column nullable)
do $$
declare
  v_constraint text;
begin
  for v_constraint in
    select tc.constraint_name
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu
      on tc.constraint_name = kcu.constraint_name
     and tc.table_schema = kcu.table_schema
    where tc.table_schema = 'public'
      and tc.table_name = 'editor_sessions'
      and tc.constraint_type = 'FOREIGN KEY'
      and kcu.column_name = 'user_id'
  loop
    execute format('alter table public.editor_sessions drop constraint %I', v_constraint);
  end loop;
end $$;

-- Drop foreign key from audit_log.actor_id -> auth.users (stores admin_accounts.id)
do $$
declare
  v_constraint text;
begin
  for v_constraint in
    select tc.constraint_name
    from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu
      on tc.constraint_name = kcu.constraint_name
     and tc.table_schema = kcu.table_schema
    where tc.table_schema = 'public'
      and tc.table_name = 'audit_log'
      and tc.constraint_type = 'FOREIGN KEY'
      and kcu.column_name = 'actor_id'
  loop
    execute format('alter table public.audit_log drop constraint %I', v_constraint);
  end loop;
end $$;

-- Redefine has_active_editor_session() using current_admin_id()/current_admin_role()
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

-- Replace editor_sessions SELECT policy to match admin_id = current_admin_id()
drop policy if exists "Users read own editor sessions" on public.editor_sessions;
create policy "Users read own editor sessions"
on public.editor_sessions for select
using (admin_id = public.current_admin_id());

-- Ensure site_settings UPDATE policy also applies to anon requests carrying x-admin-token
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

-- Ensure anon role has table DML grants so RLS (via current_user_role/has_active_editor_session) gates admin requests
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

-- ----------------------------------------------------------------------------
-- 4. Update Site Editor RPCs to use current_admin_id() / current_admin_role()
-- ----------------------------------------------------------------------------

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

-- ----------------------------------------------------------------------------
-- 5. New Admin Authentication & Account Management RPCs
-- ----------------------------------------------------------------------------

-- admin_login returns jsonb with ok=true + { token, expires_at, role, full_name, id, login_id }
-- or ok=false + { error } so failed_attempts / locked_until updates commit instead of rolling back.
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

  -- Password verified: reset failure counters and issue a fresh 32-byte random token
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

  -- Revoke all other sessions for this admin account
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

-- Owner-only account management RPCs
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

  -- Revoke all sessions for the reset account
  update public.admin_sessions set revoked = true where admin_id = p_admin_id;
  delete from public.editor_sessions where admin_id = p_admin_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Rewrite complete_setup(...) to use admin_accounts (no auth.uid() / auth.users)
-- ----------------------------------------------------------------------------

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

  -- 1. Create owner in admin_accounts (bcrypt hash)
  insert into public.admin_accounts (login_id, full_name, role, password_hash, active)
  values (
    v_login_id,
    v_owner_name,
    'owner',
    extensions.crypt(p_owner_password, extensions.gen_salt('bf', 10)),
    true
  )
  returning id into v_owner_id;

  -- 2. Save branding settings in site_settings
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

  -- 3. Save hashed Site Editor password in private editor_credentials
  insert into public.editor_credentials (id, password_hash, updated_at)
  values ('default', extensions.crypt(p_editor_password, extensions.gen_salt('bf', 10)), now())
  on conflict (id) do update
    set password_hash = excluded.password_hash,
        updated_at = now();

  -- 4. Set setup_complete = true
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

-- ----------------------------------------------------------------------------
-- 7. Explicit EXECUTE grants (admin requests arrive as anon with x-admin-token)
-- ----------------------------------------------------------------------------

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

-- ----------------------------------------------------------------------------
-- 8. Migrate existing owner from auth.users + public.profiles into admin_accounts
--    Does NOT delete anything from auth.users.
-- ----------------------------------------------------------------------------

insert into public.admin_accounts (id, login_id, full_name, role, password_hash, active)
select
  p.id,
  lower(trim(u.email)),
  coalesce(nullif(trim(p.full_name), ''), lower(trim(u.email))),
  'owner'::public.user_role,
  u.encrypted_password,
  true
from public.profiles p
join auth.users u on u.id = p.id
where p.role = 'owner'
  and u.email is not null
  and u.encrypted_password is not null
  and length(trim(u.encrypted_password)) > 0
on conflict (login_id) do nothing;

-- Demote migrated owner profile to customer so old Supabase Auth login has no admin power
update public.profiles
set role = 'customer',
    updated_at = now()
where role = 'owner'
  and exists (
    select 1
    from public.admin_accounts a
    where a.id = public.profiles.id
      and a.role = 'owner'
  );

-- Ensure setup_complete = true if an owner now exists in admin_accounts
insert into public.site_settings (id, key, value, updated_at)
select 'setup_complete', 'setup_complete', 'true'::jsonb, now()
where exists (select 1 from public.admin_accounts where role = 'owner')
on conflict (id) do update
  set key = 'setup_complete',
      value = 'true'::jsonb,
      updated_at = now();

-- ============================================================================
-- COMMENTED-OUT ROLLBACK SECTION (Uncomment only if you need to revert)
-- ============================================================================
/*
-- 1. Restore owner role in public.profiles for migrated owner accounts that exist in auth.users
update public.profiles p
set role = 'owner', updated_at = now()
from public.admin_accounts a
where a.id = p.id
  and a.role = 'owner';

-- 2. Restore original current_user_role() and has_active_editor_session() backed by auth.uid()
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

-- 3. Restore editor_sessions policy
drop policy if exists "Users read own editor sessions" on public.editor_sessions;
create policy "Users read own editor sessions"
on public.editor_sessions for select
using (user_id = auth.uid());

-- 4. Drop custom admin auth RPCs and tables (optional — destroys custom-only accounts)
drop function if exists public.admin_login(text, text);
drop function if exists public.admin_logout();
drop function if exists public.admin_me();
drop function if exists public.admin_change_my_password(text, text);
drop function if exists public.admin_list_accounts();
drop function if exists public.admin_create_account(text, text, public.user_role, text);
drop function if exists public.admin_set_role(uuid, public.user_role);
drop function if exists public.admin_set_active(uuid, boolean);
drop function if exists public.admin_reset_password(uuid, text);
drop function if exists public.current_admin_role();
drop function if exists public.current_admin_id();
drop table if exists public.admin_sessions;
drop table if exists public.admin_accounts;
*/
