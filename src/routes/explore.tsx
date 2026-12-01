import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListingGrid, type ListingSummary } from "@/components/campus/ListingCard";
import { ApprovedOnly } from "@/components/campus/ApprovedOnly";
import { useSignedUrls } from "@/components/campus/storage";
import { supabase } from "@/integrations/supabase/client";
import { BRANCHES, CONDITIONS } from "@/lib/campus";
import { cleanSearch, LISTING_CARD_FIELDS, categoriesQuery, collegesQuery } from "@/lib/queries";
import { useQuery as useRQ } from "@tanstack/react-query";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  college: z.string().uuid().optional().catch(undefined),
  branch: z.string().optional().catch(undefined),
  semester: z.coerce.number().int().min(1).max(8).optional().catch(undefined),
  condition: z.enum(CONDITIONS).optional().catch(undefined),
  min: z.coerce.number().min(0).optional().catch(undefined),
  max: z.coerce.number().min(0).optional().catch(undefined),
  sort: z.enum(["newest", "price-low", "price-high"]).catch("newest").default("newest"),
});

export const Route = createFileRoute("/explore")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Explore Listings | CampusSwap" },
      { name: "description", content: "Search college student listings by campus, category, branch, semester, condition and price." },
      { property: "og:title", content: "Explore Listings | CampusSwap" },
      { property: "og:description", content: "Search college student listings by campus, category, branch, semester, condition and price." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExplorePage,
});

function ExplorePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { data: categories = [] } = useRQ(categoriesQuery);
  const { data: colleges = [] } = useRQ(collegesQuery);
  const [qInput, setQInput] = useState(search.q ?? "");
  const deferredQ = useDeferredValue(qInput);
  const filters = { ...search, q: deferredQ.trim() || undefined };
  const listings = useQuery({
    queryKey: ["explore", filters],
    staleTime: 15_000,
    queryFn: async () => {
      let req = supabase.from("listings").select(LISTING_CARD_FIELDS, { count: "exact" }).eq("status", "available");
      if (filters.q) {
        const term = cleanSearch(filters.q);
        if (term) req = req.or(`title.ilike.%${term}%,subject_name.ilike.%${term}%,description.ilike.%${term}%`);
      }
      if (filters.branch) req = req.eq("branch", filters.branch);
      if (filters.college) req = req.eq("college_id", filters.college);
      if (filters.semester) req = req.eq("semester", filters.semester);
      if (filters.condition) req = req.eq("condition", filters.condition);
      if (filters.min !== undefined) req = req.gte("price", filters.min);
      if (filters.max !== undefined) req = req.lte("price", filters.max);
      if (filters.category) {
        const cat = categories.find((c) => c.slug === filters.category);
        if (cat) req = req.eq("category_id", cat.id);
      }
      req = filters.sort === "price-low" ? req.order("price") : filters.sort === "price-high" ? req.order("price", { ascending: false }) : req.order("created_at", { ascending: false });
      const { data, error, count } = await req.limit(60);
      if (error) throw error;
      return { items: (data ?? []) as unknown as ListingSummary[], total: count ?? 0 };
    },
  });
  const items = listings.data?.items ?? [];
  const paths = useMemo(() => items.flatMap((l) => l.image_paths.slice(0, 1)), [items]);
  const { data: urls } = useSignedUrls(paths);
  const activeCount = [filters.category, filters.college, filters.branch, filters.semester, filters.condition, filters.min, filters.max].filter((x) => x !== undefined).length;
  const update = (patch: Partial<typeof search>) => void navigate({ to: "/explore", search: (prev) => ({ ...prev, ...patch }), replace: true });
  const clear = () => { setQInput(""); void navigate({ to: "/explore", search: { sort: "newest" }, replace: true }); };

  return (
    <ApprovedOnly>
      <div className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase text-brand">The college marketplace</p>
          <h1 className="mt-1 text-2xl font-bold">Explore listings</h1>
          <p className="mt-1 text-sm text-muted-foreground">Find what you need from students at colleges everywhere.</p>
        </div>
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input aria-label="Search listings" className="pl-10" value={qInput} maxLength={100} onChange={(e) => { setQInput(e.target.value); update({ q: e.target.value || undefined }); }} placeholder="Search books, subjects, notes…" />
          </div>
          <Select value={search.sort} onValueChange={(v) => update({ sort: v as "newest" | "price-low" | "price-high" })}>
            <SelectTrigger className="w-full md:w-48" aria-label="Sort listings"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="price-low">Price: low to high</SelectItem>
              <SelectItem value="price-high">Price: high to low</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="surface space-y-4 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal className="h-4 w-4 text-brand" /> Filters {activeCount > 0 && <Badge variant="secondary">{activeCount}</Badge>}</div>
            {activeCount > 0 && <Button variant="ghost" size="sm" onClick={clear}><X className="h-4 w-4" /> Clear all</Button>}
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            <Select value={search.category ?? "all"} onValueChange={(v) => update({ category: v === "all" ? undefined : v })}>
              <SelectTrigger aria-label="Filter by category"><SelectValue placeholder="Category" /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{categories.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={search.college ?? "all"} onValueChange={(v) => update({ college: v === "all" ? undefined : v })}>
              <SelectTrigger aria-label="Filter by college"><SelectValue placeholder="All colleges" /></SelectTrigger><SelectContent><SelectItem value="all">All colleges</SelectItem>{colleges.map((college) => <SelectItem key={college.id} value={college.id}>{college.name}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={search.branch ?? "all"} onValueChange={(v) => update({ branch: v === "all" ? undefined : v })}>
              <SelectTrigger aria-label="Filter by branch"><SelectValue placeholder="Branch" /></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{BRANCHES.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={search.semester ? String(search.semester) : "all"} onValueChange={(v) => update({ semester: v === "all" ? undefined : Number(v) })}>
              <SelectTrigger aria-label="Filter by semester"><SelectValue placeholder="Semester" /></SelectTrigger><SelectContent><SelectItem value="all">All semesters</SelectItem>{[1,2,3,4,5,6,7,8].map((s) => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={search.condition ?? "all"} onValueChange={(v) => update({ condition: v === "all" ? undefined : v as typeof search.condition })}>
              <SelectTrigger aria-label="Filter by condition"><SelectValue placeholder="Condition" /></SelectTrigger><SelectContent><SelectItem value="all">Any condition</SelectItem>{CONDITIONS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
            <Input aria-label="Minimum price in rupees" type="number" min={0} placeholder="Min ₹" value={search.min ?? ""} onChange={(e) => update({ min: e.target.value ? Number(e.target.value) : undefined })} />
            <Input aria-label="Maximum price in rupees" type="number" min={0} placeholder="Max ₹" value={search.max ?? ""} onChange={(e) => update({ max: e.target.value ? Number(e.target.value) : undefined })} />
          </div>
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{listings.isFetching ? "Finding listings…" : `${listings.data?.total ?? 0} listings`}</span>
          {search.q && <span>Results for “{search.q}”</span>}
        </div>
        {listings.isError ? <div role="alert" className="surface p-6 text-sm text-destructive">We couldn't load listings. Please try again.</div> : items.length ? <ListingGrid listings={items} urls={urls} /> : <div className="surface py-14 text-center"><Filter className="mx-auto h-7 w-7 text-muted-foreground" /><h2 className="mt-3 font-bold">No listings match those filters.</h2><p className="mt-1 text-sm text-muted-foreground">Try a different search or clear a filter.</p><Button variant="outline" size="sm" className="mt-4" onClick={clear}>Clear filters</Button></div>}
      </div>
    </ApprovedOnly>
  );
}
