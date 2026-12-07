import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Heart, MessageCircle, ShieldCheck, Flag, Loader2, ImageOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ApprovedOnly } from "@/components/campus/ApprovedOnly";
import { useSignedUrls } from "@/components/campus/storage";
import { discountPercent, formatINR, REPORT_REASONS } from "@/lib/campus";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const detailQuery = (id: string) => queryOptions({
  queryKey: ["listing", id],
  queryFn: async () => {
    const { data, error } = await supabase.from("listings").select("*, product_categories(name), colleges(name), seller_directory(id,full_name,branch,semester,college_id,avatar_path)").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) throw notFound();
    return data;
  },
});

export const Route = createFileRoute("/_authenticated/listing/$id")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(detailQuery(params.id)),
  head: ({ params }) => ({ meta: [
    { title: "Campus listing | CampusSwap" },
    { name: "description", content: "A college student listing on CampusSwap." },
    { property: "og:title", content: "Campus listing | CampusSwap" },
    { property: "og:description", content: "A college student listing on CampusSwap." },
    { property: "og:type", content: "product" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ListingDetail,
  notFoundComponent: () => <div className="surface mx-auto max-w-lg p-8 text-center"><h1 className="text-xl font-bold">Listing not found</h1><p className="mt-2 text-sm text-muted-foreground">This item may have been removed or sold.</p><Button className="mt-5" onClick={() => history.back()}>Go back</Button></div>,
  errorComponent: ({ error }) => <div role="alert" className="surface mx-auto max-w-lg p-8 text-center"><h1 className="text-xl font-bold">Couldn't load this listing</h1><p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : "Please try again."}</p><Button className="mt-5" onClick={() => window.location.reload()}>Try again</Button></div>,
});

function ListingDetail() {
  const { id } = Route.useParams();
  const { data: listing } = useSuspenseQuery(detailQuery(id));
  const { session, isAdmin } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [contactOpen, setContactOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const paths = listing.image_paths ?? [];
  const { data: urls } = useSignedUrls(paths);
  const currentPhotoPath = paths[photoIndex];
  const currentPhotoUrl = currentPhotoPath ? urls?.[currentPhotoPath] : undefined;
  const isSeller = session?.user.id === listing.seller_id;
  const seller = listing.seller_directory as { full_name: string; branch: string | null; semester: number | null } | null;
  const { data: saved = false } = useQuery({
    queryKey: ["saved", id, session?.user.id],
    enabled: !!session && !isSeller,
    queryFn: async () => {
      const { data, error } = await supabase.from("wishlist").select("id").eq("listing_id", id).maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
  const discount = discountPercent(Number(listing.price), listing.original_price ? Number(listing.original_price) : null);
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(listing.created_at));

  const toggleSave = async (): Promise<void> => {
    if (saved) {
      const { error } = await supabase.from("wishlist").delete().eq("listing_id", id);
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Removed from wishlist");
    } else {
      const { error } = await supabase.from("wishlist").insert({ listing_id: id, user_id: session?.user.id ?? "" });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Saved to your wishlist");
    }
    await queryClient.invalidateQueries({ queryKey: ["saved", id] });
    await queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    await queryClient.invalidateQueries({ queryKey: ["popular-listings"] });
  };

  const sendInquiry = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!session || message.trim().length < 5 || message.trim().length > 1000) {
      toast.error("Write a message between 5 and 1,000 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("inquiries").insert({ listing_id: id, buyer_id: session.user.id, seller_id: listing.seller_id, message: message.trim() });
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "You already have an open inquiry for this listing." : error.message);
      return;
    }
    toast.success("Your inquiry was sent privately to the seller.");
    setContactOpen(false);
    setMessage("");
    await queryClient.invalidateQueries({ queryKey: ["inquiries"] });
  };

  const sendReport = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!reportReason || reportDetails.length > 1000) {
      toast.error("Choose a reason and keep details under 1,000 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("reports").insert({ reporter_id: session?.user.id ?? "", listing_id: id, reason: reportReason, details: reportDetails.trim() || null });
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "You've already reported this listing." : error.message);
      return;
    }
    toast.success("Thanks. The CampusSwap team will review this listing.");
    setReportOpen(false);
    setReportDetails("");
  };

  const markSold = async (): Promise<void> => {
    const { error } = await supabase.from("listings").update({ status: listing.status === "sold" ? "available" : "sold" }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(listing.status === "sold" ? "Listing marked available" : "Marked as sold");
    await queryClient.invalidateQueries({ queryKey: ["listing", id] });
    await queryClient.invalidateQueries({ queryKey: ["my-listings"] });
  };

  const deleteListing = async (): Promise<void> => {
    const { error } = await supabase.from("listings").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (paths.length) await supabase.storage.from("campus-marketplace-images").remove(paths);
    toast.success("Listing deleted");
    await queryClient.invalidateQueries();
    await navigate({ to: "/dashboard" });
  };

  return <ApprovedOnly>
    <div className="mx-auto max-w-5xl space-y-5">
      <Button asChild variant="ghost" size="sm"><a href="/explore"><ArrowLeft /> Back to listings</a></Button>
      <div className="grid gap-7 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
            {currentPhotoUrl ? <img src={currentPhotoUrl} alt={listing.title} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-10 w-10" /></div>}
            {paths.length > 1 && <><Button variant="outline" size="icon" className="absolute left-3 top-1/2 -translate-y-1/2 bg-card/90" aria-label="Previous photo" onClick={() => setPhotoIndex((i) => (i + paths.length - 1) % paths.length)}><ChevronLeft /></Button><Button variant="outline" size="icon" className="absolute right-3 top-1/2 -translate-y-1/2 bg-card/90" aria-label="Next photo" onClick={() => setPhotoIndex((i) => (i + 1) % paths.length)}><ChevronRight /></Button></>}
          </div>
          {paths.length > 1 && <div className="grid grid-cols-5 gap-2">{paths.map((p, i) => <button key={p} type="button" onClick={() => setPhotoIndex(i)} className={`aspect-square overflow-hidden rounded-lg bg-muted ${i === photoIndex ? "ring-2 ring-brand" : "opacity-75"}`}><img src={urls?.[p]} alt={`${listing.title}, photo ${i + 1}`} className="h-full w-full object-cover" /></button>)}</div>}
        </div>
        <div className="space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2"><Badge variant="secondary">{listing.product_categories?.name}</Badge><Badge variant="outline">{listing.condition}</Badge>{listing.status === "sold" && <Badge variant="destructive">Sold</Badge>}</div>
            <h1 className="text-2xl font-bold sm:text-3xl">{listing.title}</h1>
            <div className="flex flex-wrap items-baseline gap-2"><span className="font-display text-3xl font-bold text-primary">{formatINR(listing.price)}</span>{listing.original_price && <span className="text-sm text-muted-foreground line-through">{formatINR(listing.original_price)}</span>}{discount && <Badge className="bg-success text-brand-foreground">{discount}% off</Badge>}</div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" /> Posted {date}</div>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/60 p-4 text-sm"><div><p className="text-xs text-muted-foreground">Branch</p><p className="mt-1 font-semibold">{listing.branch}</p></div><div><p className="text-xs text-muted-foreground">Semester</p><p className="mt-1 font-semibold">{listing.semester}</p></div>{listing.subject_name && <div className="col-span-2"><p className="text-xs text-muted-foreground">Subject</p><p className="mt-1 font-semibold">{listing.subject_name}</p></div>}</div>
          <div><h2 className="text-sm font-bold">About this item</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{listing.description}</p></div>
          <div className="flex items-center gap-3 border-y py-4"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">{seller?.full_name?.slice(0, 1) || "S"}</div><div><p className="text-sm font-semibold">{seller?.full_name || "CampusSwap student"}</p><p className="text-xs text-muted-foreground">{seller?.branch ?? "Student"}{seller?.semester ? ` · Semester ${seller.semester}` : ""}{listing.colleges?.name ? ` · ${listing.colleges.name}` : ""}</p></div></div>
          {isSeller ? <div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => void navigate({ to: "/sell", search: { listingId: id } })}>Edit listing</Button><Button variant={listing.status === "sold" ? "secondary" : "brand"} onClick={markSold}>{listing.status === "sold" ? "Mark available" : "Mark as sold"}</Button><Button variant="destructive" className="col-span-2" onClick={deleteListing}>Delete listing</Button></div> : <div className="grid gap-2"><Button variant="brand" size="lg" disabled={listing.status === "sold"} onClick={() => setContactOpen(true)}><MessageCircle /> Contact seller</Button><Button variant="outline" onClick={toggleSave}><Heart className={saved ? "fill-current text-brand" : ""} />{saved ? "Saved to wishlist" : "Save to wishlist"}</Button><Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setReportOpen(true)}><Flag /> Report listing</Button></div>}
          <p className="rounded-lg bg-warning-soft p-3 text-xs leading-relaxed text-foreground">CampusSwap does not process payments. Arrange payment and collection directly with the seller, on campus.</p>
        </div>
      </div>
      <Dialog open={contactOpen} onOpenChange={setContactOpen}><DialogContent><DialogHeader><DialogTitle>Contact {seller?.full_name || "the seller"}</DialogTitle><DialogDescription>Your message is private. The seller can reply through CampusSwap; personal contact details are never shown publicly.</DialogDescription></DialogHeader><form onSubmit={sendInquiry} className="space-y-4"><div className="space-y-2"><Label htmlFor="inquiry">Your message</Label><Textarea id="inquiry" rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hi! Is this still available?" /></div><p className="text-xs text-muted-foreground">You'll arrange payment and collection directly with the seller.</p><DialogFooter><Button type="button" variant="outline" onClick={() => setContactOpen(false)}>Cancel</Button><Button type="submit" variant="brand" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Send inquiry</Button></DialogFooter></form></DialogContent></Dialog>
      <Dialog open={reportOpen} onOpenChange={setReportOpen}><DialogContent><DialogHeader><DialogTitle>Report this listing</DialogTitle><DialogDescription>Reports are reviewed privately by the CampusSwap administrator.</DialogDescription></DialogHeader><form onSubmit={sendReport} className="space-y-4"><div className="space-y-2"><Label>Reason</Label><Select value={reportReason} onValueChange={setReportReason}><SelectTrigger aria-label="Report reason"><SelectValue placeholder="Choose a reason" /></SelectTrigger><SelectContent>{REPORT_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="reportDetails">Details (optional)</Label><Input id="reportDetails" maxLength={1000} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Anything else we should know?" /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button><Button type="submit" variant="destructive" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Send report</Button></DialogFooter></form></DialogContent></Dialog>
    </div>
  </ApprovedOnly>;
}
