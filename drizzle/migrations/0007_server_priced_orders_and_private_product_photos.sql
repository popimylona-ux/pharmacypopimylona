CREATE OR REPLACE FUNCTION public.place_cash_order(p_items jsonb, p_shipping jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  saved uuid;
  n_lines int;
  n_found int;
  total_cents bigint;
  dm text := p_shipping->>'delivery_method';
  v_name text := left(btrim(coalesce(p_shipping->>'full_name','')), 200);
  v_phone text := left(btrim(coalesce(p_shipping->>'phone','')), 100);
  v_address text := left(btrim(coalesce(p_shipping->>'address','')), 500);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid cart';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_items) l
    WHERE jsonb_typeof(l->'quantity') IS DISTINCT FROM 'number'
       OR coalesce(l->>'quantity','') !~ '^[0-9]{1,3}$'
       OR coalesce(l->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) THEN RAISE EXCEPTION 'Invalid cart'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) l WHERE (l->>'quantity')::int < 1) THEN
    RAISE EXCEPTION 'Invalid cart';
  END IF;
  IF dm IS NULL OR v_name = '' OR v_phone = '' OR (dm <> 'pharmacy_pickup' AND v_address = '') THEN
    RAISE EXCEPTION 'Missing shipping details';
  END IF;

  WITH c AS (
    SELECT (l->>'id')::uuid AS id, sum((l->>'quantity')::int) AS q
    FROM jsonb_array_elements(p_items) l GROUP BY 1
  )
  SELECT count(*), count(p.id), coalesce(sum(round(p.price * 100)::bigint * c.q), 0)
    INTO n_lines, n_found, total_cents
  FROM c LEFT JOIN public.products p ON p.id = c.id;
  IF n_found <> n_lines THEN RAISE EXCEPTION 'Product not found'; END IF;
  IF total_cents <= 0 THEN RAISE EXCEPTION 'Invalid cart total'; END IF;

  INSERT INTO public.orders(user_id, status, total, full_name, phone, address, city, postal_code, notes, payment_method, delivery_method)
  VALUES (uid, 'pending', total_cents::numeric / 100, v_name, v_phone, v_address,
          left(btrim(coalesce(p_shipping->>'city','')), 200),
          left(btrim(coalesce(p_shipping->>'postal_code','')), 50),
          left(btrim(coalesce(p_shipping->>'notes','')), 500),
          'cash_on_delivery', dm)
  RETURNING id INTO saved;

  INSERT INTO public.order_items(order_id, product_id, name, price, quantity)
  SELECT saved, p.id, p.name_el, p.price, c.q
  FROM (
    SELECT (l->>'id')::uuid AS id, sum((l->>'quantity')::int)::int AS q
    FROM jsonb_array_elements(p_items) l GROUP BY 1
  ) c JOIN public.products p ON p.id = c.id;

  RETURN saved;
END $$;

REVOKE EXECUTE ON FUNCTION public.place_cash_order(jsonb, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.place_cash_order(jsonb, jsonb) TO authenticated, service_role;

DROP POLICY IF EXISTS "items insert" ON public.order_items;
DROP POLICY IF EXISTS "own orders insert" ON public.orders;
REVOKE INSERT ON public.order_items FROM anon, authenticated;
REVOKE INSERT ON public.orders FROM anon, authenticated;

DROP POLICY IF EXISTS "Product photos readable by visitors" ON storage.objects;
CREATE POLICY "Admins read product photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'product-images' AND (select public.has_role((select auth.uid()), 'admin')));