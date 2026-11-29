
-- ============================================================
-- VYAPARVOICE
-- Migration 1: Core accounting database
-- ============================================================

-- 1. PRIVATE SCHEMA FOR INTERNAL SECURITY FUNCTIONS
-- This schema should not be exposed through the Supabase API.

create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;


-- ============================================================
-- 2. PROFILES
-- Each authenticated Supabase user has one profile.
-- ============================================================

create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text,
    phone text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);


-- ============================================================
-- 3. SHOPS
-- Each shop is an independent business account.
-- ============================================================

create table public.shops (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    created_by uuid not null references auth.users(id) on delete restrict,
    created_at timestamptz not null default now(),

    constraint shops_name_valid
        check (
            char_length(btrim(name)) between 1 and 120
        )
);


-- ============================================================
-- 4. SHOP MEMBERS
-- Supports multiple users in one shop.
-- Roles: owner, manager, staff
-- ============================================================

create table public.shop_members (
    shop_id uuid not null
        references public.shops(id) on delete cascade,

    user_id uuid not null
        references auth.users(id) on delete cascade,

    role text not null
        check (role in ('owner', 'manager', 'staff')),

    created_at timestamptz not null default now(),

    primary key (shop_id, user_id)
);


-- ============================================================
-- 5. CUSTOMERS
-- Customers belong to individual shops.
-- ============================================================

create table public.customers (
    id uuid primary key default gen_random_uuid(),

    shop_id uuid not null
        references public.shops(id) on delete restrict,

    name text not null,
    phone text,
    notes text,

    created_by uuid not null
        default auth.uid()
        references auth.users(id) on delete restrict,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    archived_at timestamptz,

    constraint customers_name_valid
        check (
            char_length(btrim(name)) between 1 and 120
        ),

    constraint customers_shop_id_id_unique
        unique (shop_id, id)
);


-- ============================================================
-- 6. TRANSACTIONS
-- Stores CREDIT, PAYMENT, SALE and EXPENSE records.
--
-- Money is stored in paise, not floating-point rupees.
-- Example: Rs. 500 = 50000 paise.
-- ============================================================

create table public.transactions (
    id uuid primary key default gen_random_uuid(),

    shop_id uuid not null
        references public.shops(id) on delete restrict,

    customer_id uuid,

    transaction_type text not null
        check (
            transaction_type in (
                'CREDIT',
                'PAYMENT',
                'SALE',
                'EXPENSE'
            )
        ),

    amount_paise bigint not null
        check (amount_paise > 0),

    description text,

    occurred_at timestamptz not null default now(),

    entry_method text not null default 'manual'
        check (
            entry_method in ('manual', 'voice', 'import')
        ),

    idempotency_key uuid,

    created_by uuid not null
        default auth.uid()
        references auth.users(id) on delete restrict,

    created_at timestamptz not null default now(),

    constraint transactions_customer_same_shop_fk
        foreign key (shop_id, customer_id)
        references public.customers (shop_id, id)
        on delete restrict,

    
constraint transactions_customer_requirement
    check (
        (
            transaction_type in ('CREDIT', 'PAYMENT')
            and customer_id is not null
        )
        or transaction_type in ('SALE', 'EXPENSE')
    ),


    constraint transactions_description_length
        check (
            description is null
            or char_length(description) <= 1000
        ),

    constraint transactions_idempotency_unique
        unique (shop_id, idempotency_key)
);


-- ============================================================
-- 7. INDEXES
-- Improve common customer and ledger queries.
-- ============================================================

create index shop_members_user_id_idx
    on public.shop_members (user_id);

create index customers_shop_name_idx
    on public.customers (shop_id, lower(name))
    where archived_at is null;

create index transactions_shop_date_idx
    on public.transactions (shop_id, occurred_at desc);

create index transactions_customer_date_idx
    on public.transactions (
        shop_id,
        customer_id,
        occurred_at desc
    );

create index transactions_type_date_idx
    on public.transactions (
        shop_id,
        transaction_type,
        occurred_at desc
    );


-- ============================================================
-- 8. SECURITY HELPER FUNCTIONS
-- These functions check shop membership and permissions.
-- SECURITY DEFINER is used to safely inspect membership rows
-- without causing recursive RLS checks.
-- ============================================================

create or replace function private.is_shop_member(
    p_shop_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
    select exists (
        select 1
        from public.shop_members as sm
        where sm.shop_id = p_shop_id
          and sm.user_id = (select auth.uid())
    );
$function$;


create or replace function private.has_shop_role(
    p_shop_id uuid,
    p_allowed_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
    select exists (
        select 1
        from public.shop_members as sm
        where sm.shop_id = p_shop_id
          and sm.user_id = (select auth.uid())
          and sm.role = any(p_allowed_roles)
    );
$function$;


revoke all on function private.is_shop_member(uuid)
    from public, anon;

revoke all on function private.has_shop_role(uuid, text[])
    from public, anon;

grant execute on function private.is_shop_member(uuid)
    to authenticated;

grant execute on function private.has_shop_role(uuid, text[])
    to authenticated;


-- ============================================================
-- 9. AUTOMATIC UPDATED_AT TIMESTAMP
-- ============================================================

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
    new.updated_at = now();
    return new;
end;
$function$;


revoke all on function private.touch_updated_at()
    from public, anon, authenticated;


create trigger profiles_updated_at
before update on public.profiles
for each row
execute function private.touch_updated_at();


create trigger customers_updated_at
before update on public.customers
for each row
execute function private.touch_updated_at();


-- ============================================================
-- 10. AUTOMATIC PROFILE CREATION ON SIGNUP
-- A profile is created when a new Supabase Auth user registers.
-- ============================================================

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
    insert into public.profiles (id, display_name)
    values (
        new.id,
        coalesce(
            nullif(new.raw_user_meta_data ->> 'full_name', ''),
            nullif(new.raw_user_meta_data ->> 'name', '')
        )
    )
    on conflict (id) do nothing;

    return new;
end;
$function$;


revoke all on function private.handle_new_user()
    from public, anon, authenticated;


create trigger vyaparvoice_on_auth_user_created
after insert on auth.users
for each row
execute function private.handle_new_user();


-- ============================================================
-- 11. ENABLE ROW LEVEL SECURITY
-- Every public business table must be protected.
-- ============================================================

alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.customers enable row level security;
alter table public.transactions enable row level security;


-- ============================================================
-- 12. RESTRICT DATABASE GRANTS
-- RLS policies and SQL grants work together.
-- ============================================================

revoke all on table
    public.profiles,
    public.shops,
    public.shop_members,
    public.customers,
    public.transactions
from public, anon, authenticated;


-- Profiles: read own profile and update permitted fields.
grant select on public.profiles to authenticated;
grant update (display_name, phone)
    on public.profiles to authenticated;


-- Shops and shop memberships: read-only through direct API access.
grant select on public.shops to authenticated;
grant select on public.shop_members to authenticated;


-- Customers: read, create and update.
-- No direct hard deletion.
grant select on public.customers to authenticated;

grant insert (shop_id, name, phone, notes)
    on public.customers to authenticated;

grant update (name, phone, notes, archived_at)
    on public.customers to authenticated;


-- Transactions: read-only through direct API access.
-- Writes will be performed through validated database functions.
grant select on public.transactions to authenticated;


-- ============================================================
-- 13. PROFILES RLS POLICIES
-- Users can only access their own profile.
-- ============================================================

create policy "Users can read their own profile"
on public.profiles
for select
to authenticated
using (
    id = (select auth.uid())
);


create policy "Users can update their own profile"
on public.profiles
for update
to authenticated
using (
    id = (select auth.uid())
)
with check (
    id = (select auth.uid())
);


-- ============================================================
-- 14. SHOPS RLS POLICIES
-- Only shop members can read their shop.
-- ============================================================

create policy "Members can read their shops"
on public.shops
for select
to authenticated
using (
    (select private.is_shop_member(id))
);


-- ============================================================
-- 15. SHOP MEMBERS RLS POLICIES
-- A user can only read memberships for shops they belong to.
-- ============================================================

create policy "Members can read their shop memberships"
on public.shop_members
for select
to authenticated
using (
    (select private.is_shop_member(shop_id))
);


-- ============================================================
-- 16. CUSTOMERS RLS POLICIES
-- Only members of the relevant shop can access customers.
-- ============================================================

create policy "Shop members can read customers"
on public.customers
for select
to authenticated
using (
    (select private.is_shop_member(shop_id))
);


create policy "Shop members can create customers"
on public.customers
for insert
to authenticated
with check (
    (select private.has_shop_role(
        shop_id,
        array['owner', 'manager', 'staff']::text[]
    ))
);


create policy "Shop members can update customers"
on public.customers
for update
to authenticated
using (
    (select private.has_shop_role(
        shop_id,
        array['owner', 'manager', 'staff']::text[]
    ))
)
with check (
    (select private.has_shop_role(
        shop_id,
        array['owner', 'manager', 'staff']::text[]
    ))
);


-- ============================================================
-- 17. TRANSACTIONS RLS POLICIES
-- All shop members can read their shop's transactions.
-- Direct writes are intentionally not granted.
-- ============================================================

create policy "Shop members can read transactions"
on public.transactions
for select
to authenticated
using (
    (select private.is_shop_member(shop_id))
);


-- ============================================================
-- END OF MIGRATION 1
-- ============================================================
