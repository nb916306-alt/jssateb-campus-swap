CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'student');

CREATE TABLE public.colleges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.colleges TO anon, authenticated;
GRANT ALL ON public.colleges TO service_role;
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active colleges are visible" ON public.colleges FOR SELECT TO anon, authenticated USING (is_active);

CREATE TABLE public.product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  position SMALLINT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.product_categories TO anon, authenticated;
GRANT ALL ON public.product_categories TO service_role;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories are visible" ON public.product_categories FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  branch TEXT,
  semester SMALLINT CHECK (semester IS NULL OR semester BETWEEN 1 AND 8),
  avatar_path TEXT,
  account_status TEXT NOT NULL DEFAULT 'pending' CHECK (account_status IN ('pending', 'approved', 'rejected', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, branch, semester, avatar_path, updated_at) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN _user_id IS NULL OR auth.uid() IS NULL THEN false
    WHEN _user_id <> auth.uid() AND NOT EXISTS (SELECT 1 FROM public.user_roles viewer_role WHERE viewer_role.user_id = auth.uid() AND viewer_role.role = 'admin') THEN false
    ELSE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = _role)
  END
$$;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_approved_student(_user_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.account_status = 'approved')
$$;
GRANT EXECUTE ON FUNCTION public.is_approved_student(UUID) TO authenticated;

CREATE POLICY "Students view their own profile and admins review profiles" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Students update their own profile and admins update profiles" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin')) WITH CHECK (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Students view their own roles and admins manage roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage user roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update user roles" ON public.user_roles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins remove user roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.verified_email_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  domain TEXT NOT NULL UNIQUE CHECK (domain = lower(domain) AND position('@' in domain) = 0 AND length(domain) BETWEEN 3 AND 253),
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.verified_email_domains TO authenticated;
GRANT ALL ON public.verified_email_domains TO service_role;
ALTER TABLE public.verified_email_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage verified student domains" ON public.verified_email_domains FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.sync_student_profile()
RETURNS TRIGGER LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_college_id UUID;
  v_domain TEXT;
  v_full_name TEXT;
  v_branch TEXT;
  v_semester SMALLINT;
  v_approved BOOLEAN;
BEGIN
  v_domain := lower(split_part(coalesce(NEW.email, ''), '@', 2));
  v_full_name := coalesce(nullif(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''), nullif(btrim(NEW.raw_user_meta_data ->> 'name'), ''), '');
  v_branch := nullif(btrim(NEW.raw_user_meta_data ->> 'branch'), '');
  IF coalesce(NEW.raw_user_meta_data ->> 'semester', '') ~ '^[1-8]$' THEN v_semester := (NEW.raw_user_meta_data ->> 'semester')::SMALLINT; ELSE v_semester := NULL; END IF;
  SELECT id INTO v_college_id FROM public.colleges WHERE slug = 'jssateb' AND is_active LIMIT 1;
  SELECT EXISTS (SELECT 1 FROM public.verified_email_domains d WHERE d.college_id = v_college_id AND d.domain = v_domain) AND NEW.email_confirmed_at IS NOT NULL INTO v_approved;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.profiles (id, college_id, email, full_name, branch, semester, account_status)
    VALUES (NEW.id, v_college_id, lower(NEW.email), v_full_name, v_branch, v_semester, CASE WHEN v_approved THEN 'approved' ELSE 'pending' END)
    ON CONFLICT (id) DO NOTHING;
  ELSE
    UPDATE public.profiles p SET email = lower(NEW.email), account_status = CASE WHEN p.account_status = 'pending' AND v_approved THEN 'approved' ELSE p.account_status END, updated_at = now() WHERE p.id = NEW.id;
    IF NOT FOUND THEN
      INSERT INTO public.profiles (id, college_id, email, full_name, branch, semester, account_status)
      VALUES (NEW.id, v_college_id, lower(NEW.email), v_full_name, v_branch, v_semester, CASE WHEN v_approved THEN 'approved' ELSE 'pending' END)
      ON CONFLICT (id) DO NOTHING;
    END IF;
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student') ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_synced_student_profile AFTER INSERT OR UPDATE OF email, email_confirmed_at, raw_user_meta_data ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sync_student_profile();

CREATE OR REPLACE FUNCTION public.claim_initial_admin(_user_id UUID)
RETURNS BOOLEAN LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() <> 'service_role' OR _user_id IS NULL THEN RAISE EXCEPTION 'Not authorized'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('campusswap.initial_admin'));
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN RETURN false; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.profiles SET account_status = 'approved', updated_at = now() WHERE id = _user_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_initial_admin(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.set_student_status(_user_id UUID, _status TEXT)
RETURNS BOOLEAN LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() <> 'service_role' OR _user_id IS NULL OR _status NOT IN ('approved', 'rejected', 'suspended') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  UPDATE public.profiles SET account_status = _status, updated_at = now() WHERE id = _user_id;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.set_student_status(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_student_status(UUID, TEXT) TO service_role;

CREATE TABLE public.listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  college_id UUID NOT NULL REFERENCES public.colleges(id),
  category_id UUID NOT NULL REFERENCES public.product_categories(id),
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 4 AND 120),
  branch TEXT NOT NULL CHECK (length(btrim(branch)) BETWEEN 2 AND 100),
  semester SMALLINT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  subject_name TEXT CHECK (subject_name IS NULL OR length(btrim(subject_name)) <= 120),
  description TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 10 AND 2000),
  condition TEXT NOT NULL CHECK (condition IN ('Like New', 'Good', 'Used')),
  price NUMERIC(10,2) NOT NULL CHECK (price >= 0 AND price <= 1000000),
  original_price NUMERIC(10,2) CHECK (original_price IS NULL OR (original_price >= price AND original_price <= 1000000)),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  image_paths TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[] CHECK (cardinality(image_paths) <= 5),
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold', 'removed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.listings TO authenticated;
GRANT UPDATE (category_id, title, branch, semester, subject_name, description, condition, price, original_price, image_paths, status, updated_at) ON public.listings TO authenticated;
GRANT ALL ON public.listings TO service_role;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved students view active campus listings" ON public.listings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR (public.is_approved_student(auth.uid()) AND (status IN ('available', 'sold') OR seller_id = auth.uid())));
CREATE POLICY "Approved students create listings for their college" ON public.listings FOR INSERT TO authenticated WITH CHECK (seller_id = auth.uid() AND status = 'available' AND public.is_approved_student(auth.uid()) AND college_id = (SELECT p.college_id FROM public.profiles p WHERE p.id = auth.uid()));
CREATE POLICY "Sellers edit their own active listings" ON public.listings FOR UPDATE TO authenticated USING (seller_id = auth.uid() AND public.is_approved_student(auth.uid()) AND status <> 'removed') WITH CHECK (seller_id = auth.uid() AND public.is_approved_student(auth.uid()) AND status IN ('available', 'sold'));
CREATE POLICY "Admins moderate all listings" ON public.listings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Sellers delete their own listings and admins moderate" ON public.listings FOR DELETE TO authenticated USING (seller_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE UNIQUE INDEX listings_prevent_duplicate_active_idx ON public.listings (seller_id, category_id, lower(btrim(title))) WHERE status = 'available';
CREATE INDEX listings_college_status_created_idx ON public.listings (college_id, status, created_at DESC);
CREATE INDEX listings_category_created_idx ON public.listings (category_id, created_at DESC);
CREATE INDEX listings_branch_semester_idx ON public.listings (branch, semester);
CREATE INDEX listings_price_idx ON public.listings (price);

CREATE TABLE public.wishlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, listing_id)
);
GRANT SELECT, INSERT, DELETE ON public.wishlist TO authenticated;
GRANT ALL ON public.wishlist TO service_role;
ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students view their own saved items" ON public.wishlist FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Approved students save available listings" ON public.wishlist FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_approved_student(auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.status = 'available'));
CREATE POLICY "Students remove their own saved items" ON public.wishlist FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL CHECK (length(btrim(message)) BETWEEN 5 AND 1000),
  seller_response TEXT CHECK (seller_response IS NULL OR length(btrim(seller_response)) <= 1000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'responded', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.inquiries TO authenticated;
GRANT UPDATE (seller_response, status, updated_at) ON public.inquiries TO authenticated;
GRANT ALL ON public.inquiries TO service_role;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Involved students and admins view inquiries" ON public.inquiries FOR SELECT TO authenticated USING (buyer_id = auth.uid() OR seller_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Approved buyers contact another student about an available listing" ON public.inquiries FOR INSERT TO authenticated WITH CHECK (buyer_id = auth.uid() AND buyer_id <> seller_id AND status = 'pending' AND public.is_approved_student(auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.seller_id = seller_id AND l.status = 'available'));
CREATE POLICY "Sellers respond to their own inquiries" ON public.inquiries FOR UPDATE TO authenticated USING (seller_id = auth.uid()) WITH CHECK (seller_id = auth.uid());
CREATE POLICY "Admins moderate inquiries" ON public.inquiries FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE UNIQUE INDEX inquiries_one_pending_per_buyer_listing_idx ON public.inquiries (buyer_id, listing_id) WHERE status = 'pending';
CREATE INDEX inquiries_seller_created_idx ON public.inquiries (seller_id, created_at DESC);
CREATE INDEX inquiries_buyer_created_idx ON public.inquiries (buyer_id, created_at DESC);

CREATE TABLE public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_id UUID REFERENCES public.listings(id) ON DELETE SET NULL,
  reported_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('misleading', 'prohibited', 'duplicate', 'inappropriate', 'other')),
  details TEXT CHECK (details IS NULL OR length(btrim(details)) <= 1000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (listing_id IS NOT NULL OR reported_user_id IS NOT NULL)
);
GRANT SELECT, INSERT, UPDATE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students submit reports and admins review reports" ON public.reports FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Approved students report a listing or user" ON public.reports FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid() AND status = 'open' AND public.is_approved_student(auth.uid()) AND (listing_id IS NULL OR EXISTS (SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.status = 'available')));
CREATE POLICY "Admins resolve reports" ON public.reports FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX reports_status_created_idx ON public.reports (status, created_at DESC);
CREATE UNIQUE INDEX reports_one_open_listing_per_reporter_idx ON public.reports (reporter_id, listing_id) WHERE listing_id IS NOT NULL AND status = 'open';
CREATE INDEX profiles_status_college_idx ON public.profiles (account_status, college_id);

CREATE OR REPLACE VIEW public.seller_directory AS
SELECT p.id, p.full_name, p.branch, p.semester, p.college_id, p.avatar_path
FROM public.profiles p
WHERE p.account_status = 'approved'
  AND EXISTS (SELECT 1 FROM public.profiles viewer WHERE viewer.id = auth.uid() AND viewer.account_status = 'approved');
GRANT SELECT ON public.seller_directory TO authenticated;

CREATE OR REPLACE FUNCTION public.touch_marketplace_updated_at()
RETURNS TRIGGER LANGUAGE PLPGSQL SET search_path = public AS $$ BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;
CREATE TRIGGER touch_listing_updated_at BEFORE UPDATE ON public.listings FOR EACH ROW EXECUTE FUNCTION public.touch_marketplace_updated_at();
CREATE TRIGGER touch_inquiry_updated_at BEFORE UPDATE ON public.inquiries FOR EACH ROW EXECUTE FUNCTION public.touch_marketplace_updated_at();

CREATE POLICY "Students view their own images and approved listing images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'campus-marketplace-images' AND ((storage.foldername(name))[1] = auth.uid()::text OR (public.is_approved_student(auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id::text = (storage.foldername(name))[2] AND l.status IN ('available', 'sold')))));
CREATE POLICY "Approved sellers upload images to their own listings" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'campus-marketplace-images' AND (storage.foldername(name))[1] = auth.uid()::text AND public.is_approved_student(auth.uid()) AND EXISTS (SELECT 1 FROM public.listings l WHERE l.id::text = (storage.foldername(name))[2] AND l.seller_id = auth.uid() AND l.status IN ('available', 'sold')));
CREATE POLICY "Sellers and admins delete marketplace images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'campus-marketplace-images' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(), 'admin')));