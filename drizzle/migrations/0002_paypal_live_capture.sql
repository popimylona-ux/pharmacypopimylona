CREATE TABLE public.paypal_checkouts (
  paypal_order_id text PRIMARY KEY,
  user_id uuid NOT NULL,
  amount_cents bigint NOT NULL,
  lines jsonb NOT NULL,
  shipping jsonb NOT NULL,
  shop_order_id uuid REFERENCES public.orders(id),
  capture_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.paypal_checkouts TO authenticated;
GRANT ALL ON public.paypal_checkouts TO service_role;
ALTER TABLE public.paypal_checkouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own paypal checkout read" ON public.paypal_checkouts FOR SELECT TO authenticated USING (user_id = auth.uid());
ALTER TABLE public.orders ADD COLUMN payment_status text NOT NULL DEFAULT 'unpaid';
ALTER TABLE public.orders ADD COLUMN paypal_capture_id text UNIQUE;
CREATE OR REPLACE FUNCTION public.finalize_paypal_checkout(p_paypal_order_id text, p_user_id uuid, p_capture_id text, p_amount_cents bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE checkout public.paypal_checkouts%ROWTYPE; saved_id uuid;
BEGIN
  SELECT * INTO checkout FROM public.paypal_checkouts WHERE paypal_order_id = p_paypal_order_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Checkout not found'; END IF;
  IF checkout.amount_cents <> p_amount_cents OR p_capture_id IS NULL THEN RAISE EXCEPTION 'Invalid capture'; END IF;
  IF checkout.shop_order_id IS NOT NULL THEN RETURN checkout.shop_order_id; END IF;
  INSERT INTO public.orders(user_id, total, full_name, phone, address, city, postal_code, notes, payment_method, payment_status, paypal_capture_id)
  VALUES (p_user_id, checkout.amount_cents::numeric / 100, checkout.shipping->>'full_name', checkout.shipping->>'phone', checkout.shipping->>'address', checkout.shipping->>'city', checkout.shipping->>'postal_code', checkout.shipping->>'notes', 'paypal', 'paid', p_capture_id) RETURNING id INTO saved_id;
  INSERT INTO public.order_items(order_id, product_id, name, price, quantity)
  SELECT saved_id, (line->>'product_id')::uuid, line->>'name', (line->>'price')::numeric, (line->>'quantity')::integer FROM jsonb_array_elements(checkout.lines) AS line;
  UPDATE public.paypal_checkouts SET shop_order_id = saved_id, capture_id = p_capture_id WHERE paypal_order_id = p_paypal_order_id;
  RETURN saved_id;
END $$;
REVOKE ALL ON FUNCTION public.finalize_paypal_checkout(text, uuid, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_paypal_checkout(text, uuid, text, bigint) TO service_role;
CREATE OR REPLACE FUNCTION public.protect_order_payment() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' AND (NEW.payment_status <> 'unpaid' OR NEW.paypal_capture_id IS NOT NULL OR NEW.payment_method = 'paypal') THEN RAISE EXCEPTION 'Payment must be verified by merchant service'; END IF;
    IF TG_OP = 'UPDATE' AND (NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.paypal_capture_id IS DISTINCT FROM OLD.paypal_capture_id OR NEW.payment_method IS DISTINCT FROM OLD.payment_method) THEN RAISE EXCEPTION 'Payment fields cannot be edited'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_order_payment BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.protect_order_payment();