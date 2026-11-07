ALTER TABLE public.orders ADD COLUMN delivery_method text CHECK (delivery_method IN ('pharmacy_pickup', 'speedex', 'geniki_taxydromiki'));
CREATE OR REPLACE FUNCTION public.finalize_paypal_checkout(p_paypal_order_id text, p_user_id uuid, p_capture_id text, p_amount_cents bigint)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE checkout public.paypal_checkouts%ROWTYPE; saved_id uuid;
BEGIN
  SELECT * INTO checkout FROM public.paypal_checkouts WHERE paypal_order_id = p_paypal_order_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Checkout not found'; END IF;
  IF checkout.amount_cents <> p_amount_cents OR p_capture_id IS NULL THEN RAISE EXCEPTION 'Invalid capture'; END IF;
  IF checkout.shop_order_id IS NOT NULL THEN RETURN checkout.shop_order_id; END IF;
  INSERT INTO public.orders(user_id, total, full_name, phone, address, city, postal_code, notes, payment_method, payment_status, paypal_capture_id, delivery_method)
  VALUES (p_user_id, checkout.amount_cents::numeric / 100, checkout.shipping->>'full_name', checkout.shipping->>'phone', checkout.shipping->>'address', checkout.shipping->>'city', checkout.shipping->>'postal_code', checkout.shipping->>'notes', 'paypal', 'paid', p_capture_id, checkout.shipping->>'delivery_method') RETURNING id INTO saved_id;
  INSERT INTO public.order_items(order_id, product_id, name, price, quantity)
  SELECT saved_id, (line->>'product_id')::uuid, line->>'name', (line->>'price')::numeric, (line->>'quantity')::integer FROM jsonb_array_elements(checkout.lines) AS line;
  UPDATE public.paypal_checkouts SET shop_order_id = saved_id, capture_id = p_capture_id WHERE paypal_order_id = p_paypal_order_id;
  RETURN saved_id;
END $function$;
REVOKE ALL ON FUNCTION public.finalize_paypal_checkout(text, uuid, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_paypal_checkout(text, uuid, text, bigint) TO service_role;