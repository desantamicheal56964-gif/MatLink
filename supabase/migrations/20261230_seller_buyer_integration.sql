-- ============================================================================
-- MATLINK: SELLER-TO-BUYER INTEGRATION MIGRATION
-- Run in Supabase Dashboard -> SQL Editor on project: jfclkwimnpixijyfrihs
-- Safe & idempotent: preserves existing tables and adds new fields,
-- foreign keys, strict RLS ownership policies, Storage bucket, and Realtime.
-- ============================================================================

-- 1. PROFILES: Add business location, address, and optional ratings
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS business_address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 2);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS review_count INT DEFAULT 0;

-- Do not force unverified signups to verified = true on new trigger runs
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_phone TEXT;
  v_user_type TEXT;
  v_company TEXT;
  v_location TEXT;
BEGIN
  v_full_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));
  v_phone := NEW.raw_user_meta_data->>'phone_number';
  v_user_type := COALESCE(NEW.raw_user_meta_data->>'user_type', 'both');
  IF v_user_type NOT IN ('seller', 'buyer', 'both') THEN
    v_user_type := 'both';
  END IF;
  v_company := NEW.raw_user_meta_data->>'company_name';
  v_location := NEW.raw_user_meta_data->>'location';

  INSERT INTO public.profiles (
    id, email, full_name, phone_number, user_type, company_name, location, is_verified, last_sign_in_at, created_at, updated_at
  )
  VALUES (
    NEW.id, NEW.email, v_full_name, v_phone, v_user_type, v_company, v_location, FALSE, NOW(), NOW(), NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    phone_number = COALESCE(EXCLUDED.phone_number, public.profiles.phone_number),
    user_type = COALESCE(EXCLUDED.user_type, public.profiles.user_type),
    company_name = COALESCE(EXCLUDED.company_name, public.profiles.company_name),
    location = COALESCE(EXCLUDED.location, public.profiles.location),
    last_sign_in_at = NOW(),
    updated_at = NOW();

  INSERT INTO public.sign_in_logs (
    user_id, email, full_name, phone_number, user_type, company_name, action_type, signed_in_at
  )
  VALUES (
    NEW.id, NEW.email, v_full_name, v_phone, v_user_type, v_company, 'signup', NOW()
  );

  RETURN NEW;
END;
$$;

-- Prevent users from self-escalating to admin or self-verifying
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND (
      user_type = (SELECT p.user_type FROM public.profiles p WHERE p.id = auth.uid())
      OR user_type IN ('seller', 'buyer', 'both')
    )
    AND is_verified = (SELECT p.is_verified FROM public.profiles p WHERE p.id = auth.uid())
  );

-- 2. MATERIALS: Add complete seller publishing fields
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS subcategory TEXT;
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS price_negotiable BOOLEAN DEFAULT FALSE;
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS site_address TEXT;
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'Pune';
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS state TEXT DEFAULT 'Maharashtra';
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS pin_code TEXT;
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS available_from DATE;
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS transportation_available TEXT DEFAULT 'Buyer Self-Pickup Only';
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS min_order_quantity NUMERIC(12, 2) DEFAULT 1;
ALTER TABLE public.materials ADD COLUMN IF NOT EXISTS seller_instructions TEXT;

-- Relax original_market_price check so optional market price (0) is allowed
ALTER TABLE public.materials DROP CONSTRAINT IF EXISTS materials_original_market_price_check;
ALTER TABLE public.materials ADD CONSTRAINT materials_original_market_price_check
  CHECK (original_market_price >= 0);

-- Expand unit & condition checks while preserving all existing values
ALTER TABLE public.materials DROP CONSTRAINT IF EXISTS materials_unit_check;
ALTER TABLE public.materials ADD CONSTRAINT materials_unit_check
  CHECK (unit IN (
    'Bags', 'Pieces', 'kg', 'Tons', 'tonnes', 'cubic feet',
    'Sq. Ft', 'Meters', 'Liters', 'Truckloads', 'Units'
  ));

ALTER TABLE public.materials DROP CONSTRAINT IF EXISTS materials_condition_check;
ALTER TABLE public.materials ADD CONSTRAINT materials_condition_check
  CHECK (condition IN (
    'New', 'Like New', 'Good Condition', 'Used', 'Requires Inspection',
    'Excellent', 'Good', 'Average', 'Poor'
  ));

-- 3. MATERIAL IMAGES: Strictly bind image inserts/deletes to listing owner
DROP POLICY IF EXISTS "Sellers can add material images" ON public.material_images;
CREATE POLICY "Sellers can add material images" ON public.material_images
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = material_id AND m.seller_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Sellers can delete own material images" ON public.material_images;
CREATE POLICY "Sellers can delete own material images" ON public.material_images
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = material_id AND m.seller_id = auth.uid()
    )
  );

-- 4. PURCHASE REQUESTS: Add contact preference & strict authorization
ALTER TABLE public.purchase_requests ADD COLUMN IF NOT EXISTS contact_preference TEXT DEFAULT 'In-Platform Message';

CREATE INDEX IF NOT EXISTS idx_requests_material ON public.purchase_requests(material_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON public.purchase_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_created ON public.purchase_requests(created_at DESC);

DROP POLICY IF EXISTS "Buyers can create purchase requests" ON public.purchase_requests;
CREATE POLICY "Buyers can create purchase requests" ON public.purchase_requests
  FOR INSERT WITH CHECK (
    auth.uid() = buyer_id
    AND buyer_id <> seller_id
    AND EXISTS (
      SELECT 1 FROM public.materials m
      WHERE m.id = purchase_requests.material_id
        AND m.seller_id = purchase_requests.seller_id
        AND m.status = 'available'
    )
  );

DROP POLICY IF EXISTS "Participants can update purchase requests" ON public.purchase_requests;
CREATE POLICY "Sellers can accept or reject requests" ON public.purchase_requests
  FOR UPDATE
  USING (auth.uid() = seller_id)
  WITH CHECK (auth.uid() = seller_id AND status IN ('accepted', 'rejected', 'completed'));

CREATE POLICY "Buyers can cancel own pending requests" ON public.purchase_requests
  FOR UPDATE
  USING (auth.uid() = buyer_id AND status = 'pending')
  WITH CHECK (auth.uid() = buyer_id AND status = 'cancelled');

-- 5. NOTIFICATIONS: Add sender, request, and material references
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS request_id UUID REFERENCES public.purchase_requests(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS material_id UUID REFERENCES public.materials(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS requested_quantity NUMERIC(12, 2);
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS requested_unit TEXT;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS request_status TEXT;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'request_received', 'request_accepted', 'request_rejected', 'request_cancelled',
    'buyer_message', 'listing_sold', 'transaction_completed', 'system'
  ));

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_request ON public.notifications(request_id);

DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;
CREATE POLICY "Authenticated users can insert notifications" ON public.notifications
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND (sender_id IS NULL OR auth.uid() = sender_id)
  );

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 6. TRANSACTIONS: Scope SELECT to buyer/seller participants for privacy
DROP POLICY IF EXISTS "Transactions are viewable for platform metrics" ON public.transactions;
DROP POLICY IF EXISTS "Transaction participants can view transactions" ON public.transactions;
CREATE POLICY "Transaction participants can view transactions" ON public.transactions
  FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- 7. PUBLIC COUNTS FUNCTION (Allows marketplace stats without exposing private tx rows)
CREATE OR REPLACE FUNCTION public.get_seller_public_stats(target_seller_id UUID)
RETURNS TABLE (
  total_published BIGINT,
  active_listings BIGINT,
  completed_transactions BIGINT
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.materials m WHERE m.seller_id = target_seller_id),
    (SELECT COUNT(*) FROM public.materials m WHERE m.seller_id = target_seller_id AND m.status = 'available'),
    (SELECT COUNT(*) FROM public.transactions t WHERE t.seller_id = target_seller_id AND t.status = 'completed');
$$;

-- 8. STORAGE BUCKET FOR MATERIAL & PROFILE IMAGES
INSERT INTO storage.buckets (id, name, public)
VALUES ('material-images', 'material-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read material images" ON storage.objects;
CREATE POLICY "Public read material images" ON storage.objects
  FOR SELECT USING (bucket_id = 'material-images');

DROP POLICY IF EXISTS "Authenticated upload own material images" ON storage.objects;
CREATE POLICY "Authenticated upload own material images" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'material-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Owner delete own material images" ON storage.objects;
CREATE POLICY "Owner delete own material images" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'material-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 9. ENABLE REALTIME REPLICATION
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.materials;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.material_images;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.purchase_requests;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
