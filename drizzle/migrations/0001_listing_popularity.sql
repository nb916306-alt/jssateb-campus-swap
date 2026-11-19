CREATE OR REPLACE FUNCTION public.listing_save_counts()
RETURNS TABLE (listing_id UUID, saves BIGINT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT w.listing_id, count(*) FROM public.wishlist w
  JOIN public.listings l ON l.id = w.listing_id AND l.status = 'available'
  WHERE public.is_approved_student(auth.uid())
  GROUP BY w.listing_id ORDER BY count(*) DESC LIMIT 50
$$;
REVOKE ALL ON FUNCTION public.listing_save_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listing_save_counts() TO authenticated;