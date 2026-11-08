ALTER TABLE public.orders ADD COLUMN tracking_number text;
ALTER TABLE public.orders ADD CONSTRAINT orders_tracking_number_length CHECK (tracking_number IS NULL OR char_length(tracking_number) <= 100);
COMMENT ON COLUMN public.orders.tracking_number IS 'Carrier voucher entered by pharmacy administrator; carrier website is derived from delivery_method.';