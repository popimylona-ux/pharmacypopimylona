create or replace function public.update_my_order_address(_order_id uuid, _address text, _city text, _postal_code text, _phone text)
returns text language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = _order_id and user_id = auth.uid();
  if not found then return 'not_found'; end if;
  if o.status not in ('pending','confirmed') then return 'too_late'; end if;
  if length(coalesce(_address,'')) > 300 or length(coalesce(_city,'')) > 100 or length(coalesce(_postal_code,'')) > 20 or length(coalesce(_phone,'')) > 30 then return 'invalid'; end if;
  update orders set address = coalesce(nullif(trim(_address),''), address), city = coalesce(nullif(trim(_city),''), city),
    postal_code = coalesce(nullif(trim(_postal_code),''), postal_code), phone = coalesce(nullif(trim(_phone),''), phone)
  where id = _order_id;
  return 'ok';
end $$;
create or replace function public.cancel_my_order(_order_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = _order_id and user_id = auth.uid();
  if not found then return 'not_found'; end if;
  if o.status <> 'pending' or o.payment_method = 'paypal' then return 'not_allowed'; end if;
  update orders set status = 'cancelled' where id = _order_id;
  return 'ok';
end $$;
revoke all on function public.update_my_order_address(uuid,text,text,text,text) from public, anon;
revoke all on function public.cancel_my_order(uuid) from public, anon;
grant execute on function public.update_my_order_address(uuid,text,text,text,text) to authenticated;
grant execute on function public.cancel_my_order(uuid) to authenticated;