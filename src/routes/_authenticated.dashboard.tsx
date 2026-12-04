import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, BookOpen, Heart, Inbox, LayoutDashboard, Loader2, LogOut, MessageSquare, PackageCheck, Pencil, Send, Settings, Trash2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ApprovedOnly } from "@/components/campus/ApprovedOnly";
import { ListingGrid, type ListingSummary } from "@/components/campus/ListingCard";
import { useSignedUrls } from "@/components/campus/storage";
import { useAuth } from "@/hooks/use-auth";
import { profileSchema } from "@/lib/campus";
import { LISTING_CARD_FIELDS } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
    { title: "My CampusSwap | Student dashboard" },
    { name: "description", content: "Manage your CampusSwap profile, listings, saved items and student inquiries." },
    { property: "og:title", content: "My CampusSwap | Student dashboard" },
    { property: "og:description", content: "Manage your CampusSwap profile, listings, saved items and student inquiries." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { session, profile, hasMarketplaceAccess, signOut, refresh } = useAuth();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [branch, setBranch] = useState(profile?.branch ?? "");
  const [semester, setSemester] = useState(profile?.semester ? String(profile.semester) : "");
  const [collegeName, setCollegeName] = useState<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  const college = useQuery({
    queryKey: ["my-college", profile?.college_id],
    enabled: !!profile?.college_id,
    queryFn: async () => {
      const { data, error } = await supabase.from("colleges").select("name").eq("id", profile?.college_id ?? "").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => setCollegeName(college.data?.name ?? ""), [college.data?.name]);

  const listings = useQuery({
    queryKey: ["my-listings", session?.user.id], enabled: hasMarketplaceAccess,
    queryFn: async () => { const { data, error } = await supabase.from("listings").select(LISTING_CARD_FIELDS).eq("seller_id", session?.user.id ?? "").order("created_at", { ascending: false }); if (error) throw error; return data as unknown as ListingSummary[]; },
  });
  const wishlist = useQuery({
    queryKey: ["wishlist"], enabled: hasMarketplaceAccess,
    queryFn: async () => { const { data, error } = await supabase.from("wishlist").select(`listing:listing_id(${LISTING_CARD_FIELDS})`).order("created_at", { ascending: false }); if (error) throw error; return (data ?? []).flatMap((r) => r.listing ? [r.listing as unknown as ListingSummary] : []); },
  });
  const inquiries = useQuery({
    queryKey: ["inquiries"], enabled: hasMarketplaceAccess,
    queryFn: async () => {
      const { data, error } = await supabase.from("inquiries").select("*, listing:listing_id(id,title,price,image_paths), buyer:buyer_id(full_name), seller:seller_id(full_name)").or(`buyer_id.eq.${session?.user.id},seller_id.eq.${session?.user.id}`).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const imagePaths = [
    ...(listings.data ?? []).flatMap((x) => x.image_paths.slice(0, 1)),
    ...(wishlist.data ?? []).flatMap((x) => x.image_paths.slice(0, 1)),
    ...(inquiries.data ?? []).flatMap((i) => i.listing?.image_paths?.slice(0, 1) ?? []),
  ];
  const { data: urls } = useSignedUrls(imagePaths);
  const active = listings.data?.filter((l) => l.status === "available") ?? [];
  const sold = listings.data?.filter((l) => l.status === "sold") ?? [];

  const updateProfile = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = profileSchema.safeParse({ full_name: fullName, branch, semester });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your profile details.");
      return;
    }
    const cleanCollegeName = (collegeName ?? college.data?.name ?? "").trim();
    if (cleanCollegeName.length < 2 || cleanCollegeName.length > 160) {
      toast.error("Enter a college name between 2 and 160 characters.");
      return;
    }
    setProfileBusy(true);
    if (cleanCollegeName !== (college.data?.name ?? "")) {
      const { error: collegeError } = await supabase.auth.updateUser({ data: { college_name: cleanCollegeName } });
      if (collegeError) {
        setProfileBusy(false);
        toast.error(collegeError.message);
        return;
      }
    }
    const { error } = await supabase.from("profiles").update({ ...parsed.data }).eq("id", session?.user.id ?? "");
    setProfileBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    await refresh();
    toast.success("Profile updated");
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8 || newPassword.length > 128) {
      toast.error("Use a password between 8 and 128 characters.");
      return;
    }
    setPasswordBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword, current_password: currentPassword });
    setPasswordBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCurrentPassword(""); setNewPassword("");
    toast.success("Password updated");
  };

  const closeInquiry = async (id: string) => {
    const { error } = await supabase.from("inquiries").update({ status: "closed" }).eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["inquiries"] });
  };

  return <div className="mx-auto max-w-5xl space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-xs font-bold uppercase text-brand">Your campus shelf</p><h1 className="mt-1 text-2xl font-bold">Hi, {profile?.full_name?.split(" ")[0] || "there"}</h1><p className="mt-1 text-sm text-muted-foreground">Your CampusSwap activity and account.</p></div>
      <div className="flex gap-2"><Button asChild variant="brand"><Link to="/sell" search={{ listingId: undefined }}><BookOpen /> Sell an item</Link></Button><Button variant="outline" onClick={() => void signOut()} aria-label="Sign out"><LogOut /></Button></div>
    </div>
    {!hasMarketplaceAccess ? <div className="surface p-5"><Badge variant="secondary">{profile?.account_status ?? "unavailable"}</Badge><h2 className="mt-3 font-bold">Account access is unavailable.</h2><p className="mt-1 text-sm text-muted-foreground">Contact CampusSwap if you think this is a mistake.</p></div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat icon={BookOpen} label="Active listings" value={active.length} /><Stat icon={PackageCheck} label="Items sold" value={sold.length} /><Stat icon={Heart} label="Saved items" value={wishlist.data?.length ?? 0} /><Stat icon={Inbox} label="Inquiries" value={inquiries.data?.length ?? 0} /></div>}
    <Tabs defaultValue="listings" className="space-y-4">
      <TabsList className="grid h-auto w-full grid-cols-3 sm:grid-cols-5">
        <TabsTrigger value="listings"><BookOpen className="mr-1.5 h-4 w-4" />Listings</TabsTrigger>
        <TabsTrigger value="wishlist"><Heart className="mr-1.5 h-4 w-4" />Wishlist</TabsTrigger>
        <TabsTrigger value="inquiries"><MessageSquare className="mr-1.5 h-4 w-4" />Inquiries</TabsTrigger>
        <TabsTrigger value="profile"><UserRound className="mr-1.5 h-4 w-4" />Profile</TabsTrigger>
        <TabsTrigger value="settings"><Settings className="mr-1.5 h-4 w-4" />Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="listings" className="space-y-6">
        {active.length ? <section><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">My listings</h2><Badge variant="secondary">{active.length} active</Badge></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{active.map((l) => <div key={l.id} className="relative"><ListingGrid listings={[l]} urls={urls} /><Button asChild variant="outline" size="icon" className="absolute right-2 top-2 bg-card" aria-label={`Edit ${l.title}`}><Link to="/sell" search={{ listingId: l.id }}><Pencil /></Link></Button></div>)}</div></section> : <Empty title="No listings yet" body="Share a book or set of notes with another student." action="Sell your first item" to="/sell" />}
        {sold.length > 0 && <section><h2 className="mb-3 font-bold">My sales</h2><ListingGrid listings={sold} urls={urls} /></section>}
      </TabsContent>
      <TabsContent value="wishlist">{wishlist.data?.length ? <ListingGrid listings={wishlist.data} urls={urls} /> : <Empty title="Your wishlist is empty" body="Save useful listings and find them here." action="Explore listings" to="/explore" />}</TabsContent>
      <TabsContent value="inquiries" className="space-y-3">{inquiries.data?.length ? inquiries.data.map((i) => <Inquiry key={i.id} inquiry={i} isSeller={i.seller_id === session?.user.id} imageUrl={i.listing?.image_paths?.[0] ? urls?.[i.listing.image_paths[0]] : undefined} onClose={() => void closeInquiry(i.id)} />) : <Empty title="No inquiries yet" body="Your messages to buyers and sellers will appear here." action="Find something" to="/explore" />}</TabsContent>
      <TabsContent value="profile"><form onSubmit={updateProfile} className="surface max-w-xl space-y-4 p-5"><div><h2 className="font-bold">Student profile</h2><p className="text-sm text-muted-foreground">Your college appears with your listings.</p></div><div className="space-y-2"><Label htmlFor="profile-name">Full name</Label><Input id="profile-name" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} /></div><div className="space-y-2"><Label>Email address</Label><Input value={profile?.email ?? ""} readOnly disabled /></div><div className="space-y-2"><Label htmlFor="profile-college">College name</Label><Input id="profile-college" maxLength={160} value={collegeName ?? college.data?.name ?? ""} onChange={(e) => setCollegeName(e.target.value)} /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="profile-branch">Course or branch</Label><Input id="profile-branch" maxLength={100} value={branch} onChange={(e) => setBranch(e.target.value)} /></div><div className="space-y-2"><Label>Semester</Label><Select value={semester} onValueChange={setSemester}><SelectTrigger aria-label="Profile semester"><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{[1,2,3,4,5,6,7,8].map((s) => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}</SelectContent></Select></div></div><Button type="submit" variant="brand" disabled={profileBusy}>{profileBusy && <Loader2 className="animate-spin" />} Save profile</Button></form></TabsContent>
      <TabsContent value="settings" className="space-y-4">
        <form onSubmit={changePassword} className="surface max-w-xl space-y-4 p-5"><div><h2 className="font-bold">Change password</h2><p className="text-sm text-muted-foreground">Confirm your current password before choosing a new one.</p></div><div className="space-y-2"><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" autoComplete="current-password" maxLength={128} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div><Button type="submit" variant="brand" disabled={passwordBusy}>{passwordBusy && <Loader2 className="animate-spin" />} Update password</Button></form>
        <div className="surface flex items-center justify-between gap-4 p-5"><div><h2 className="font-bold">Sign out</h2><p className="text-sm text-muted-foreground">Sign out of your CampusSwap account on this device.</p></div><Button variant="outline" onClick={() => void signOut()}><LogOut /> Sign out</Button></div>
      </TabsContent>
    </Tabs>
  </div>;
}

function Stat({ icon: Icon, label, value }: { icon: typeof BookOpen; label: string; value: number }) {
  return <div className="surface p-4"><Icon className="h-4 w-4 text-brand" /><p className="mt-3 font-display text-2xl font-bold">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>;
}
function Empty({ title, body, action, to }: { title: string; body: string; action: string; to: "/sell" | "/explore" }) {
  return <div className="surface flex flex-col items-center py-12 text-center"><BookOpen className="h-7 w-7 text-muted-foreground" /><h2 className="mt-3 font-bold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{body}</p><Button asChild variant="brand" size="sm" className="mt-4">{to === "/sell" ? <Link to="/sell" search={{ listingId: undefined }}>{action}</Link> : <Link to="/explore" search={{ sort: "newest" }}>{action}</Link>}</Button></div>;
}
function Inquiry({ inquiry, isSeller, imageUrl, onClose }: { inquiry: any; isSeller: boolean; imageUrl?: string | undefined; onClose: () => void }) {
  const [reply, setReply] = useState(inquiry.seller_response ?? "");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const submitReply = async (e: FormEvent) => {
    e.preventDefault();
    if (reply.trim().length < 1 || reply.length > 1000) {
      toast.error("Reply must be 1 to 1,000 characters.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("inquiries").update({ seller_response: reply.trim(), status: "responded" }).eq("id", inquiry.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Reply sent privately to the student.");
    await queryClient.invalidateQueries({ queryKey: ["inquiries"] });
  };
  return <div className="surface space-y-3 p-4">
    <div className="flex items-start gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted">{imageUrl && <img src={imageUrl} alt="" className="h-full w-full object-cover" />}</div><div className="min-w-0 flex-1"><Link to="/listing/$id" params={{ id: inquiry.listing_id }} className="font-semibold hover:text-brand">{inquiry.listing?.title ?? "Listing"}</Link><p className="text-xs text-muted-foreground">{isSeller ? `From ${inquiry.buyer?.full_name ?? "a student"}` : `To ${inquiry.seller?.full_name ?? "the seller"}`} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(inquiry.created_at))}</p></div><Badge variant={inquiry.status === "closed" ? "secondary" : "outline"}>{inquiry.status}</Badge></div>
    <p className="whitespace-pre-wrap text-sm">{inquiry.message}</p>
    {inquiry.seller_response && <div className="rounded-lg bg-brand-soft p-3 text-sm"><p className="mb-1 text-xs font-bold text-brand">Seller reply</p>{inquiry.seller_response}</div>}
    {isSeller && inquiry.status !== "closed" && <form onSubmit={submitReply} className="flex gap-2"><Textarea rows={2} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply privately…" aria-label="Reply to inquiry" /><Button type="submit" variant="brand" size="icon" aria-label="Send reply" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send />}</Button><Button type="button" variant="outline" size="icon" aria-label="Close inquiry" onClick={onClose}><X /></Button></form>}
  </div>;
}
