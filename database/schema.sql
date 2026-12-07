-- ============================================================================
-- AppLapak Database Schema (PostgreSQL / Supabase)
-- Platform Marketplace Aplikasi Web Interaktif (Try-Before-You-Buy)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'buyer')
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. APPS
CREATE TABLE IF NOT EXISTS public.apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  app_type TEXT NOT NULL DEFAULT 'hosted_web' CHECK (app_type IN ('hosted_web', 'external_gated')),
  app_entry_url TEXT NOT NULL,
  demo_limits JSONB NOT NULL DEFAULT '{
    "mode": "feature_gated",
    "max_trial_sessions": 99,
    "preview_duration_seconds": 0,
    "locked_features": [],
    "demo_banner_text": "Kamu sedang mencoba Mode Demo gratis. Progres tersimpan otomatis."
  }'::jsonb,
  feature_comparison JSONB NOT NULL DEFAULT '[]'::jsonb,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  discount_price NUMERIC(12, 2) CHECK (discount_price IS NULL OR discount_price >= 0),
  billing_type TEXT NOT NULL DEFAULT 'one_time' CHECK (billing_type IN ('one_time', 'monthly', 'yearly')),
  version TEXT NOT NULL DEFAULT '1.0.0',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  total_sales INT NOT NULL DEFAULT 0,
  average_rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PROMO CODES
CREATE TABLE IF NOT EXISTS public.promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  max_uses INT NOT NULL DEFAULT 1000,
  used_count INT NOT NULL DEFAULT 0,
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ORDERS (100% Produk Digital — Tanpa kolom alamat fisik / kurir)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE RESTRICT,
  promo_code_id UUID REFERENCES public.promo_codes(id) ON DELETE SET NULL,
  amount_subtotal NUMERIC(12, 2) NOT NULL,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  amount_total NUMERIC(12, 2) NOT NULL,
  payment_method TEXT NOT NULL,
  payment_gateway_ref TEXT,
  payment_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'expired', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. USER LICENSES
CREATE TABLE IF NOT EXISTS public.user_licenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  order_id UUID UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  license_key TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  expires_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, app_id)
);

-- 6. TRIAL USAGE LOGS
CREATE TABLE IF NOT EXISTS public.trial_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  guest_device_id TEXT NOT NULL,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  sessions_used INT NOT NULL DEFAULT 1,
  seconds_used INT NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. REVIEWS
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, app_id)
);

-- 8. USER APP DATA (Progres Demo -> Full Version)
CREATE TABLE IF NOT EXISTS public.user_app_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL DEFAULT 'default_state',
  data_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, app_id, storage_key)
);

-- 9. ACTIVE APP SESSIONS (Maksimal 2 perangkat aktif per lisensi)
CREATE TABLE IF NOT EXISTS public.active_app_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  device_fingerprint TEXT NOT NULL,
  launch_token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_ping_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. APP CHANGELOGS
CREATE TABLE IF NOT EXISTS public.app_changelogs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  release_notes TEXT NOT NULL,
  released_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_app_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.active_app_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_changelogs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Profiles policies
CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Apps policies
CREATE POLICY "Public read published apps" ON public.apps
  FOR SELECT USING (is_published = TRUE OR public.is_admin());
CREATE POLICY "Admin manage apps" ON public.apps
  FOR ALL USING (public.is_admin());

-- Promo codes policies
CREATE POLICY "Public read active promo codes" ON public.promo_codes
  FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Admin manage promo codes" ON public.promo_codes
  FOR ALL USING (public.is_admin());

-- Orders policies
CREATE POLICY "Buyers read own orders" ON public.orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Licenses policies
CREATE POLICY "Buyers read own licenses" ON public.user_licenses
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Reviews policies
CREATE POLICY "Public read reviews" ON public.reviews
  FOR SELECT USING (TRUE);
CREATE POLICY "Licensed users insert own review" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = user_id AND EXISTS (
      SELECT 1 FROM public.user_licenses ul
      WHERE ul.user_id = auth.uid() AND ul.app_id = reviews.app_id AND ul.status = 'active'
    )
  );

-- User app data policies
CREATE POLICY "Buyers manage own app data" ON public.user_app_data
  FOR ALL USING (auth.uid() = user_id OR public.is_admin());

-- Active sessions policies
CREATE POLICY "Buyers read own active sessions" ON public.active_app_sessions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Changelogs policies
CREATE POLICY "Public read changelogs" ON public.app_changelogs
  FOR SELECT USING (TRUE);
CREATE POLICY "Admin manage changelogs" ON public.app_changelogs
  FOR ALL USING (public.is_admin());

-- ============================================================================
-- STORED PROCEDURE ATOMIK: fulfill_paid_order
-- ============================================================================
CREATE OR REPLACE FUNCTION public.fulfill_paid_order(
  p_invoice_number TEXT,
  p_gateway_ref TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_app public.apps%ROWTYPE;
  v_existing_license public.user_licenses%ROWTYPE;
  v_license_key TEXT;
  v_expires_at TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE invoice_number = p_invoice_number
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % tidak ditemukan', p_invoice_number;
  END IF;

  -- Idempotensi: jika sudah paid, kembalikan lisensi yang sudah terbit
  IF v_order.status = 'paid' THEN
    SELECT * INTO v_existing_license
    FROM public.user_licenses
    WHERE user_id = v_order.user_id AND app_id = v_order.app_id;

    RETURN jsonb_build_object(
      'already_paid', TRUE,
      'invoice_number', v_order.invoice_number,
      'license_key', v_existing_license.license_key,
      'expires_at', v_existing_license.expires_at
    );
  END IF;

  SELECT * INTO v_app FROM public.apps WHERE id = v_order.app_id;

  IF v_app.billing_type = 'monthly' THEN
    v_expires_at := NOW() + INTERVAL '30 days';
  ELSIF v_app.billing_type = 'yearly' THEN
    v_expires_at := NOW() + INTERVAL '365 days';
  ELSE
    v_expires_at := NULL;
  END IF;

  v_license_key := 'FULL-' || upper(substr(md5(random()::text), 1, 4)) || '-' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 4));

  UPDATE public.orders
  SET status = 'paid',
      paid_at = NOW(),
      payment_gateway_ref = COALESCE(p_gateway_ref, payment_gateway_ref)
  WHERE id = v_order.id;

  INSERT INTO public.user_licenses (user_id, app_id, order_id, license_key, status, expires_at, activated_at)
  VALUES (v_order.user_id, v_order.app_id, v_order.id, v_license_key, 'active', v_expires_at, NOW())
  ON CONFLICT (user_id, app_id) DO UPDATE
    SET order_id = EXCLUDED.order_id,
        status = 'active',
        expires_at = CASE
          WHEN EXCLUDED.expires_at IS NULL THEN NULL
          WHEN public.user_licenses.expires_at IS NOT NULL AND public.user_licenses.expires_at > NOW()
            THEN public.user_licenses.expires_at + (EXCLUDED.expires_at - NOW())
          ELSE EXCLUDED.expires_at
        END,
        activated_at = NOW()
  RETURNING license_key, expires_at INTO v_license_key, v_expires_at;

  UPDATE public.apps
  SET total_sales = total_sales + 1,
      updated_at = NOW()
  WHERE id = v_order.app_id;

  IF v_order.promo_code_id IS NOT NULL THEN
    UPDATE public.promo_codes
    SET used_count = used_count + 1
    WHERE id = v_order.promo_code_id;
  END IF;

  RETURN jsonb_build_object(
    'already_paid', FALSE,
    'invoice_number', v_order.invoice_number,
    'license_key', v_license_key,
    'expires_at', v_expires_at,
    'user_id', v_order.user_id,
    'app_id', v_order.app_id
  );
END;
$$;
