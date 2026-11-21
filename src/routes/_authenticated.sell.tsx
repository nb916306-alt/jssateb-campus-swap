import { createFileRoute, useSearch } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Info } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { ListingForm, type ExistingListing } from "@/components/campus/ListingForm";
import { ApprovedOnly } from "@/components/campus/ApprovedOnly";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const editListing = (id: string) => queryOptions({
  queryKey: ["edit-listing", id],
  queryFn: async () => {
    const { data, error } = await supabase.from("listings").select("id,title,category_id,branch,semester,subject_name,description,condition,price,original_price,image_paths").eq("id", id).single();
    if (error) throw error;
    return data as ExistingListing;
  },
});

export const Route = createFileRoute("/_authenticated/sell")({
  validateSearch: (s: Record<string, unknown>) => ({ listingId: typeof s.listingId === "string" ? s.listingId : undefined }),
  loaderDeps: ({ search: { listingId } }) => ({ listingId }),
  loader: ({ context, deps }) => deps.listingId ? context.queryClient.ensureQueryData(editListing(deps.listingId)) : null,
  head: () => ({ meta: [
    { title: "Sell an item | CampusSwap" },
    { name: "description", content: "List your used textbooks, notes and college essentials on CampusSwap." },
    { property: "og:title", content: "Sell an item | CampusSwap" },
    { property: "og:description", content: "List your used textbooks, notes and college essentials on CampusSwap." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: SellPage,
});

function SellPage() {
  const { listingId } = Route.useSearch();
  const { data: existing } = useQuery({ ...editListing(listingId ?? ""), enabled: !!listingId });
  return <ApprovedOnly>
    <div className="mx-auto max-w-4xl space-y-5">
      <Button asChild variant="ghost" size="sm"><Link to="/dashboard"><ArrowLeft /> Back to my account</Link></Button>
      <div><p className="text-xs font-bold uppercase text-brand">Share the next good find</p><h1 className="mt-1 text-2xl font-bold">{existing ? "Edit your listing" : "Sell an item"}</h1><p className="mt-1 text-sm text-muted-foreground">Help another JSSATEB student spend less on their next semester.</p></div>
      <div className="flex gap-3 rounded-xl border border-brand/20 bg-brand-soft p-4 text-sm text-primary"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>Payments and collection are arranged directly between you and the buyer. CampusSwap never processes payment.</p></div>
      <ListingForm existing={existing} />
    </div>
  </ApprovedOnly>;
}
