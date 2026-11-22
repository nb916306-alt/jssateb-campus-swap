CREATE OR REPLACE FUNCTION public.sync_student_profile()
RETURNS TRIGGER LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_college_id UUID;
  v_college_name TEXT;
  v_college_slug TEXT;
  v_full_name TEXT;
  v_branch TEXT;
  v_semester SMALLINT;
BEGIN
  v_college_name := NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'college_name'), '');
  v_full_name := COALESCE(NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'name'), ''), '');
  v_branch := NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'branch'), '');
  IF COALESCE(NEW.raw_user_meta_data ->> 'semester', '') ~ '^[1-8]$' THEN
    v_semester := (NEW.raw_user_meta_data ->> 'semester')::SMALLINT;
  ELSE
    v_semester := NULL;
  END IF;

  IF v_college_name IS NOT NULL THEN
    SELECT id INTO v_college_id
    FROM public.colleges
    WHERE LOWER(name) = LOWER(v_college_name)
    LIMIT 1;
  ELSE
    SELECT college_id INTO v_college_id
    FROM public.profiles
    WHERE id = NEW.id;
  END IF;

  IF v_college_id IS NULL THEN
    v_college_name := COALESCE(v_college_name, 'Other College');
    v_college_slug := TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(v_college_name), '[^a-z0-9]+', '-', 'g'));
    IF v_college_slug = '' THEN
      v_college_slug := 'college-' || REPLACE(NEW.id::TEXT, '-', '');
    END IF;
    IF EXISTS (SELECT 1 FROM public.colleges WHERE slug = v_college_slug AND LOWER(name) <> LOWER(v_college_name)) THEN
      v_college_slug := v_college_slug || '-' || REPLACE(NEW.id::TEXT, '-', '');
    END IF;
    INSERT INTO public.colleges (name, slug, city, is_active)
    VALUES (v_college_name, v_college_slug, 'Other', TRUE)
    ON CONFLICT (slug) DO UPDATE SET is_active = TRUE
    RETURNING id INTO v_college_id;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.profiles (id, college_id, email, full_name, branch, semester, account_status)
    VALUES (NEW.id, v_college_id, LOWER(NEW.email), v_full_name, v_branch, v_semester, 'approved')
    ON CONFLICT (id) DO NOTHING;
  ELSE
    UPDATE public.profiles p
    SET college_id = COALESCE(v_college_id, p.college_id),
        email = LOWER(NEW.email),
        full_name = CASE WHEN v_full_name <> '' THEN v_full_name ELSE p.full_name END,
        branch = COALESCE(v_branch, p.branch),
        semester = COALESCE(v_semester, p.semester),
        account_status = CASE WHEN p.account_status = 'pending' THEN 'approved' ELSE p.account_status END,
        updated_at = now()
    WHERE p.id = NEW.id;
    IF NOT FOUND THEN
      INSERT INTO public.profiles (id, college_id, email, full_name, branch, semester, account_status)
      VALUES (NEW.id, v_college_id, LOWER(NEW.email), v_full_name, v_branch, v_semester, 'approved')
      ON CONFLICT (id) DO NOTHING;
    END IF;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_approved_student(_user_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = _user_id
      AND p.college_id IS NOT NULL
      AND p.account_status NOT IN ('rejected', 'suspended')
  )
$$;

CREATE OR REPLACE FUNCTION public.set_student_status(_user_id UUID, _status TEXT)
RETURNS BOOLEAN LANGUAGE PLPGSQL SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() <> 'service_role' OR _user_id IS NULL OR _status NOT IN ('rejected', 'suspended') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  UPDATE public.profiles SET account_status = _status, updated_at = now() WHERE id = _user_id;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE VIEW public.seller_directory AS
SELECT p.id, p.full_name, p.branch, p.semester, p.college_id, p.avatar_path
FROM public.profiles p
WHERE p.account_status NOT IN ('rejected', 'suspended')
  AND EXISTS (
    SELECT 1
    FROM public.profiles viewer
    WHERE viewer.id = auth.uid()
      AND viewer.account_status NOT IN ('rejected', 'suspended')
  );