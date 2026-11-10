ALTER TABLE public.orders ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.orders ADD COLUMN guest_email text;
CREATE TABLE public.guest_checkouts (
 token_hash text PRIMARY KEY, amount_cents bigint NOT NULL CHECK (amount_cents > 0), lines jsonb NOT NULL, shipping jsonb NOT NULL, paypal_order_id text UNIQUE, shop_order_id uuid REFERENCES public.orders(id), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.guest_checkouts TO service_role;
ALTER TABLE public.guest_checkouts ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.finalize_guest_checkout(p_token_hash text, p_capture_id text DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.guest_checkouts%ROWTYPE; saved uuid;
BEGIN
 SELECT * INTO c FROM public.guest_checkouts WHERE token_hash=p_token_hash FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Checkout not found'; END IF;
 IF c.shop_order_id IS NOT NULL THEN RETURN c.shop_order_id; END IF;
 IF c.paypal_order_id IS NOT NULL AND p_capture_id IS NULL THEN RAISE EXCEPTION 'Capture required'; END IF;
 INSERT INTO public.orders(user_id,total,full_name,phone,address,city,postal_code,notes,payment_method,payment_status,paypal_capture_id,delivery_method,guest_email)
 VALUES(NULL,c.amount_cents::numeric/100,c.shipping->>'full_name',c.shipping->>'phone',c.shipping->>'address',c.shipping->>'city',c.shipping->>'postal_code',c.shipping->>'notes',CASE WHEN c.paypal_order_id IS NULL THEN 'cash_on_delivery' ELSE 'paypal' END,CASE WHEN c.paypal_order_id IS NULL THEN 'pending' ELSE 'paid' END,p_capture_id,c.shipping->>'delivery_method',c.shipping->>'email') RETURNING id INTO saved;
 INSERT INTO public.order_items(order_id,product_id,name,price,quantity) SELECT saved,(l->>'product_id')::uuid,l->>'name',(l->>'price')::numeric,(l->>'quantity')::integer FROM jsonb_array_elements(c.lines) l;
 UPDATE public.guest_checkouts SET shop_order_id=saved WHERE token_hash=p_token_hash;
 RETURN saved;
END $$;
REVOKE ALL ON FUNCTION public.finalize_guest_checkout(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_guest_checkout(text,text) TO service_role;