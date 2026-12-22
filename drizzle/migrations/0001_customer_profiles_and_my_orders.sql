CREATE TABLE public.customer_profiles (
  user_id uuid PRIMARY KEY,
  name text NOT NULL DEFAULT '' CHECK (char_length(name) <= 100),
  phone text NOT NULL DEFAULT '' CHECK (char_length(phone) <= 20),
  zone_id uuid REFERENCES public.delivery_zones(id) ON DELETE SET NULL,
  address text NOT NULL DEFAULT '' CHECK (char_length(address) <= 300),
  landmark text NOT NULL DEFAULT '' CHECK (char_length(landmark) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_profiles_zone_id_idx ON public.customer_profiles (zone_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_profiles TO authenticated;
GRANT ALL ON public.customer_profiles TO service_role;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers read own saved address" ON public.customer_profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Customers add own saved address" ON public.customer_profiles FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Customers edit own saved address" ON public.customer_profiles FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Customers delete own saved address" ON public.customer_profiles FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER customer_profiles_touch BEFORE UPDATE ON public.customer_profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.orders ADD COLUMN customer_user_id uuid;
CREATE INDEX orders_customer_user_id_idx ON public.orders (customer_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.place_order(_business_slug text, _customer_name text, _customer_phone text, _zone_id uuid, _address text, _landmark text, _items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  b public.businesses;
  z public.delivery_zones;
  d public.dishes;
  o public.orders;
  item jsonb;
  qty integer;
  v_name text := btrim(coalesce(_customer_name, ''));
  v_phone text := regexp_replace(coalesce(_customer_phone, ''), '[\s\-()]', '', 'g');
  v_address text := btrim(coalesce(_address, ''));
  v_landmark text := btrim(coalesce(_landmark, ''));
  v_fee integer;
begin
  select * into b from public.businesses where slug = _business_slug;
  if not found then raise exception 'BUSINESS_NOT_FOUND'; end if;
  if not public.business_is_open(b.id) then raise exception 'SHOP_CLOSED'; end if;

  if char_length(v_name) not between 2 and 100 then raise exception 'INVALID_NAME'; end if;
  if v_phone !~ '^(\+?234|0)[789][01][0-9]{8}$' then raise exception 'INVALID_PHONE'; end if;
  if char_length(v_address) not between 5 and 300 then raise exception 'INVALID_ADDRESS'; end if;
  if char_length(v_landmark) not between 2 and 200 then raise exception 'INVALID_LANDMARK'; end if;

  select * into z from public.delivery_zones where id = _zone_id and business_id = b.id and is_active;
  if not found then raise exception 'INVALID_ZONE'; end if;

  if _items is null or jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) = 0 or jsonb_array_length(_items) > 50 then
    raise exception 'EMPTY_CART';
  end if;

  v_fee := b.base_delivery_fee + z.extra_fee;
  insert into public.orders (business_id, customer_name, customer_phone, zone_id, zone_name, address, landmark, subtotal, delivery_fee, total, customer_user_id)
  values (b.id, v_name, v_phone, z.id, z.name, v_address, v_landmark, 0, v_fee, v_fee, auth.uid())
  returning * into o;

  for item in select * from jsonb_array_elements(_items) loop
    if coalesce(item->>'quantity', '') !~ '^[0-9]{1,2}$' or coalesce(item->>'dish_id', '') !~ '^[0-9a-fA-F-]{36}$' then
      raise exception 'INVALID_ITEM';
    end if;
    qty := (item->>'quantity')::integer;
    if qty < 1 or qty > 50 then raise exception 'INVALID_ITEM'; end if;
    select * into d from public.dishes where id = (item->>'dish_id')::uuid and business_id = b.id;
    if not found or d.ready_until is null or d.ready_until <= now() then
      raise exception 'DISH_UNAVAILABLE:%', coalesce(d.name, 'A dish in your cart');
    end if;
    insert into public.order_items (order_id, dish_id, dish_name, unit_price, quantity)
    values (o.id, d.id, d.name, d.price, qty);
  end loop;

  return jsonb_build_object('tracking_token', o.tracking_token, 'order_number', o.order_number);
end $function$;

CREATE FUNCTION public.my_orders(_business_slug text, _tracking_tokens uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(s.entry order by s.created_at desc), '[]'::jsonb)
  from (
    select o.created_at, jsonb_build_object(
      'tracking_token', o.tracking_token,
      'order_number', o.order_number,
      'status', o.status,
      'total', o.total,
      'created_at', o.created_at,
      'summary', coalesce((
        select string_agg(i.quantity || ' × ' || i.dish_name, ', ' order by i.created_at, i.id)
        from public.order_items i where i.order_id = o.id), '')
    ) as entry
    from public.orders o join public.businesses b on b.id = o.business_id
    where b.slug = _business_slug
      and (
        ((select auth.uid()) is not null and o.customer_user_id = (select auth.uid()))
        or o.tracking_token = any (coalesce(_tracking_tokens[1:20], '{}'::uuid[]))
      )
    order by o.created_at desc
    limit 50
  ) s
$function$;
REVOKE EXECUTE ON FUNCTION public.my_orders(text, uuid[]) FROM public;
GRANT EXECUTE ON FUNCTION public.my_orders(text, uuid[]) TO anon, authenticated, service_role;