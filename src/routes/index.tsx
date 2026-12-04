import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Calculator, FileQuestion, FlaskConical, GraduationCap, Heart, NotebookPen, Package, PenTool, Sparkles, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/campus/AppShell";
import { ApprovedOnly } from "@/components/campus/ApprovedOnly";
import { ListingGrid, type ListingSummary } from "@/components/campus/ListingCard";
import { useSignedUrls } from "@/components/campus/storage";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { categoriesQuery, LISTING_CARD_FIELDS } from "@/lib/queries";

const homeListings = queryOptions({
  queryKey: ["home-listings"],
  staleTime: 30_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("listings").select(LISTING_CARD_FIELDS).eq("status", "available").order("created_at", { ascending: false }).limit(12);
    if (error) throw error;
    return data as unknown as ListingSummary[];
  },
});
const popularListings = queryOptions({
  queryKey: ["popular-listings"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data: counts, error: countError } = await supabase.rpc("listing_save_counts");
    if (countError) throw countError;
    const ids = (counts ?? []).map((c) => c.listing_id);
    if (!ids.length) return [] as ListingSummary[];
    const { data, error } = await supabase.from("listings").select(LISTING_CARD_FIELDS).in("id", ids).eq("status", "available").limit(8);
    if (error) throw error;
    const order = new Map(ids.map((id, i) => [id, i]));
    return ((data ?? []) as unknown as ListingSummary[]).sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
  },
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampusSwap — College Student Marketplace" },
      { name: "description", content: "Find affordable textbooks, notes and study essentials from students at colleges everywhere." },
      { property: "og:title", content: "CampusSwap — College Student Marketplace" },
      { property: "og:description", content: "Find affordable textbooks, notes and study essentials from students at colleges everywhere." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const categoryIcons = [BookOpen, NotebookPen, FileQuestion, FlaskConical, Calculator, PenTool, Package, GraduationCap];

function HomePage() {
  const { hasMarketplaceAccess, ready, session } = useAuth();
  const { data: categories = [] } = useQuery(categoriesQuery);
  const { data: recent = [] } = useQuery({ ...homeListings, enabled: hasMarketplaceAccess });
  const { data: popular = [] } = useQuery({ ...popularListings, enabled: hasMarketplaceAccess });
  const imagePaths = [...new Set([...recent, ...popular].flatMap((l) => l.image_paths.slice(0, 1)))];
  const { data: urls } = useSignedUrls(imagePaths);
  const deals = recent.filter((l) => l.original_price && Number(l.original_price) > Number(l.price)).slice(0, 4);

  return (
    <div className="space-y-10 md:space-y-12">
      <section className="hero-panel relative overflow-hidden rounded-2xl px-5 py-9 sm:px-9 sm:py-12 lg:px-12">
        <div className="relative z-10 max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1.5 text-xs font-semibold text-primary-foreground">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden /> For students at every college
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold leading-tight text-primary-foreground sm:text-4xl">Good finds. Better semesters.</h1>
            <p className="max-w-lg text-sm leading-relaxed text-primary-foreground/80 sm:text-base">
              Pass on what helped you. Find the notes, books and campus essentials your next semester needs.
            </p>
          </div>
          <div className="max-w-xl"><SearchBar large /></div>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button asChild variant="brand" size="lg"><Link to="/explore" search={{ sort: "newest" }}>Explore listings <ArrowRight /></Link></Button>
            <Button asChild variant="heroOutline" size="lg"><Link to="/sell" search={{ listingId: undefined }}>Sell an item</Link></Button>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-10 bottom-0 hidden h-full w-[36%] items-end justify-center opacity-25 lg:flex" aria-hidden>
          <div className="mb-[-5rem] flex h-[21rem] w-[17rem] rotate-[-8deg] items-start justify-center rounded-t-[2rem] border border-primary-foreground/35 bg-primary-foreground/10 p-7 shadow-[var(--shadow-lift)]">
            <BookOpen className="mt-8 h-32 w-32 stroke-[1.1]" />
          </div>
        </div>
      </section>

      <section aria-labelledby="categories-heading">
        <div className="mb-4 flex items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase text-brand">Browse the marketplace</p><h2 id="categories-heading" className="mt-1 text-xl font-bold">Shop by category</h2></div>
          <Link to="/explore" search={{ sort: "newest" }} className="flex items-center gap-1 text-sm font-semibold text-brand">View all <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {categories.map((c, i) => {
            const Icon = categoryIcons[i] ?? Package;
            return (
              <Link key={c.id} to="/explore" search={{ category: c.slug, sort: "newest" }} className="surface flex min-h-24 flex-col items-start justify-between gap-3 p-3 transition-colors hover:bg-brand-soft hover:text-brand">
                <Icon className="h-5 w-5 text-brand" aria-hidden />
                <span className="text-xs font-semibold leading-snug">{c.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <ApprovedOnly>
        <section aria-labelledby="recent-heading">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase text-brand">Just added</p><h2 id="recent-heading" className="mt-1 text-xl font-bold">Recently listed</h2></div>
            <Link to="/explore" search={{ sort: "newest" }} className="flex items-center gap-1 text-sm font-semibold text-brand">See all <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {ready && recent.length ? <ListingGrid listings={recent.slice(0, 8)} urls={urls} /> : <EmptyFeed />}
        </section>
        <section aria-labelledby="popular-heading" className="rounded-2xl bg-brand-soft p-5 sm:p-7">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div><p className="flex items-center gap-1 text-xs font-bold uppercase text-brand"><Sparkles className="h-3.5 w-3.5" /> Student favourites</p><h2 id="popular-heading" className="mt-1 text-xl font-bold">Popular listings</h2></div>
            <Link to="/explore" search={{ sort: "newest" }} className="flex items-center gap-1 text-sm font-semibold text-brand">Explore <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {popular.length ? <ListingGrid listings={popular.slice(0, 4)} urls={urls} /> : <EmptyFeed compact />}
        </section>
        <section aria-labelledby="deals-heading">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div><p className="flex items-center gap-1 text-xs font-bold uppercase text-success"><Tag className="h-3.5 w-3.5" /> More for less</p><h2 id="deals-heading" className="mt-1 text-xl font-bold">Student deals</h2></div>
          </div>
          {deals.length ? <ListingGrid listings={deals} urls={urls} /> : <EmptyFeed compact />}
        </section>
      </ApprovedOnly>

      {!hasMarketplaceAccess && ready && !session && (
        <section className="surface flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div><h2 className="text-lg font-bold">Your next great find is waiting.</h2><p className="mt-1 text-sm text-muted-foreground">Join with your college name to browse and trade with students.</p></div>
          <Button asChild variant="brand"><Link to="/auth" search={{ redirect: "/explore" }}>Join CampusSwap <ArrowRight /></Link></Button>
        </section>
      )}
      <section className="flex flex-col items-center gap-3 border-t py-6 text-center text-xs text-muted-foreground">
        <p className="flex items-center gap-2"><Heart className="h-4 w-4 text-brand" /> Made for students, by students</p>
        <p>CampusSwap does not process payments. Buyers and sellers arrange payment and collection themselves.</p>
      </section>
    </div>
  );
}

function EmptyFeed({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`surface flex flex-col items-center justify-center px-4 text-center ${compact ? "py-8" : "py-12"}`}>
      <BookOpen className="h-7 w-7 text-muted-foreground" aria-hidden />
      <p className="mt-3 text-sm font-semibold">The first find is yours to post.</p>
      <p className="mt-1 text-xs text-muted-foreground">No listings yet — add something useful for your classmates.</p>
      <Button asChild variant="brand" size="sm" className="mt-4"><Link to="/sell" search={{ listingId: undefined }}>Sell an item</Link></Button>
    </div>
  );
}
