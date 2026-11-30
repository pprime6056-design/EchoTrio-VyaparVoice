-- VyaparVoice: customer fields and secure transaction recording

-- 1. Add the fields required by the existing customer form.
alter table public.customers
  add column if not exists business_type text not null default 'General',
  add column if not exists city text not null default '';

-- Preserve the existing column-level permission model.
grant insert (shop_id, name, phone, notes, business_type, city)
  on public.customers to authenticated;

grant update (name, phone, notes, archived_at, business_type, city)
  on public.customers to authenticated;


-- 2. Secure transaction recording.
create or replace function public.record_shop_transaction(
  p_shop_id uuid,
  p_customer_id uuid,
  p_transaction_type text,
  p_amount_paise bigint,
  p_description text default null,
  p_entry_method text default 'voice',
  p_idempotency_key uuid default null
)
returns public.transactions
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_key uuid;
  v_transaction public.transactions;
begin
  v_user_id := auth.uid();

  if v_user_id is null then
    raise exception using
      errcode = '42501',
      message = 'Authentication required.';
  end if;

  if not private.is_shop_member(p_shop_id) then
    raise exception using
      errcode = '42501',
      message = 'You are not a member of this shop.';
  end if;

  if p_transaction_type not in ('CREDIT', 'PAYMENT', 'SALE', 'EXPENSE') then
    raise exception using
      errcode = '22023',
      message = 'Invalid transaction type.';
  end if;

  if p_amount_paise is null or p_amount_paise <= 0 then
    raise exception using
      errcode = '22023',
      message = 'Transaction amount must be positive.';
  end if;

  if p_transaction_type in ('CREDIT', 'PAYMENT')
     and p_customer_id is null then
    raise exception using
      errcode = '22023',
      message = 'A customer is required for credit and payment.';
  end if;

  if p_entry_method not in ('manual', 'voice', 'import') then
    raise exception using
      errcode = '22023',
      message = 'Invalid entry method.';
  end if;

  if p_description is not null and char_length(p_description) > 1000 then
    raise exception using
      errcode = '22023',
      message = 'Description is too long.';
  end if;

  v_key := coalesce(p_idempotency_key, gen_random_uuid());

  insert into public.transactions (
    shop_id,
    customer_id,
    transaction_type,
    amount_paise,
    description,
    entry_method,
    idempotency_key,
    created_by
  )
  values (
    p_shop_id,
    p_customer_id,
    p_transaction_type,
    p_amount_paise,
    p_description,
    p_entry_method,
    v_key,
    v_user_id
  )
  on conflict (shop_id, idempotency_key) do nothing
  returning * into v_transaction;

  -- Return the original record if this request was already submitted.
  if v_transaction.id is null then
    select *
    into v_transaction
    from public.transactions
    where shop_id = p_shop_id
      and idempotency_key = v_key;
  end if;

  return v_transaction;
end;
$function$;

revoke all on function public.record_shop_transaction(
  uuid, uuid, text, bigint, text, text, uuid
) from public, anon, authenticated;

grant execute on function public.record_shop_transaction(
  uuid, uuid, text, bigint, text, text, uuid
) to authenticated;