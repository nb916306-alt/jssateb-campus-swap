import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  staleTime: 60 * 60 * 1000,
  queryFn: async () => {
    const { data, error } = await supabase.from("product_categories").select("id, slug, name, position").order("position");
    if (error) throw error;
    return data;
  },
});

export const collegesQuery = queryOptions({
  queryKey: ["colleges"],
  staleTime: 60 * 60 * 1000,
  queryFn: async () => {
    const { data, error } = await supabase.from("colleges").select("id, name").eq("is_active", true).order("name");
    if (error) throw error;
    return data;
  },
});

export const LISTING_CARD_FIELDS =
  "id, title, price, original_price, condition, semester, branch, status, image_paths, created_at, product_categories(name), colleges(name)";

/** Escape characters that would break a PostgREST or() filter. */
export function cleanSearch(q: string) {
  return q.replace(/[,()*%\\]/g, " ").trim().slice(0, 100);
}
