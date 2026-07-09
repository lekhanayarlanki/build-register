ALTER TABLE public.owner_payments ADD COLUMN IF NOT EXISTS payment_method text;
ALTER TABLE public.progress_photos ADD COLUMN IF NOT EXISTS title text;