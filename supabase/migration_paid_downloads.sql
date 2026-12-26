-- ============================================
-- DubLK Paid Downloads Store Migration
-- Run this in Supabase SQL Editor
-- ============================================

CREATE TABLE IF NOT EXISTS public.download_inventory (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  film_id TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  type TEXT CHECK (type IN ('movie', 'tv_episode')) DEFAULT 'movie',
  edition_notes TEXT,
  poster_url TEXT,
  movie_id UUID REFERENCES public.movies(id) ON DELETE SET NULL,
  drive_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_download_inventory_film_id ON public.download_inventory(film_id);
CREATE INDEX IF NOT EXISTS idx_download_inventory_active ON public.download_inventory(is_active);

ALTER TABLE public.download_inventory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage download inventory" ON public.download_inventory;
CREATE POLICY "Admins can manage download inventory"
  ON public.download_inventory FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin = true
    )
  );

CREATE TABLE IF NOT EXISTS public.download_orders (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  item_ids UUID[] NOT NULL,
  items_snapshot JSONB DEFAULT '[]'::jsonb,
  item_count INTEGER NOT NULL,
  total_amount NUMERIC(10,2) NOT NULL,
  payment_method TEXT CHECK (payment_method IN ('bank_transfer', 'dialog_pay')) NOT NULL,
  proof_url TEXT,
  proof_path TEXT,
  status TEXT CHECK (status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
  is_read BOOLEAN DEFAULT false,
  user_viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_download_orders_user_id ON public.download_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_download_orders_status ON public.download_orders(status);
CREATE INDEX IF NOT EXISTS idx_download_orders_is_read ON public.download_orders(is_read);

ALTER TABLE public.download_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own download orders" ON public.download_orders;
CREATE POLICY "Users can view own download orders"
  ON public.download_orders FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own download orders" ON public.download_orders;
CREATE POLICY "Users can create own download orders"
  ON public.download_orders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage download orders" ON public.download_orders;
CREATE POLICY "Admins can manage download orders"
  ON public.download_orders FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin = true
    )
  );
