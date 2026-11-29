
-- ============================================================
-- VYAPARVOICE
-- Migration 2: Secure Shop Onboarding
-- ============================================================

-- Create a shop and automatically assign its creator as owner.
--
-- This function is SECURITY DEFINER because authenticated users
-- do not have direct INSERT permission on shops or shop_members.
--
-- The caller's identity is always obtained from Supabase Auth.
-- The caller cannot provide another user's ID or choose their role.


create or replace function public.create_shop(
    p_shop_name text
)
returns table (
    shop_id uuid,
    shop_name text,
    member_role text
)
language plpgsql
security definer
set search_path = ''
as $function$

declare
    v_user_id uuid;
    v_shop_id uuid;
    v_shop_name text;

begin

    -- 1. Identify the authenticated user.
    v_user_id := auth.uid();

    if v_user_id is null then
        raise exception
            using
                errcode = '42501',
                message = 'Authentication required to create a shop.';
    end if;


    -- 2. Normalize and validate the shop name.
    v_shop_name := nullif(btrim(p_shop_name), '');

    if v_shop_name is null
       or char_length(v_shop_name) > 120 then

        raise exception
            using
                errcode = '22023',
                message = 'Shop name must contain between 1 and 120 characters.';

    end if;


    -- 3. Create the shop.
    -- The creator is taken from the authenticated session.

    insert into public.shops (
        name,
        created_by
    )
    values (
        v_shop_name,
        v_user_id
    )
    returning
        id,
        name
    into
        v_shop_id,
        v_shop_name;


    -- 4. Assign the creator as the shop owner.

    insert into public.shop_members (
        shop_id,
        user_id,
        role
    )
    values (
        v_shop_id,
        v_user_id,
        'owner'
    );


    -- 5. Return the newly created shop details.

    return query
    select
        v_shop_id,
        v_shop_name,
        'owner'::text;

end;

$function$;


-- ============================================================
-- 6. RESTRICT FUNCTION EXECUTION
-- Only authenticated users can execute this function.
-- ============================================================

revoke all on function public.create_shop(text)
    from public, anon, authenticated;

grant execute on function public.create_shop(text)
    to authenticated;


-- ============================================================
-- END OF MIGRATION 2
-- ============================================================
