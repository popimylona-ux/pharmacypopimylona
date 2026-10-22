ALTER TABLE public.orders ADD COLUMN estimated_delivery date, ADD COLUMN delivered_at timestamptz;
CREATE OR REPLACE FUNCTION public.set_delivered_at() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN NEW.delivered_at := now(); END IF;
  IF NEW.status <> 'delivered' THEN NEW.delivered_at := NULL; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER orders_delivered_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_delivered_at();