import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BRANCHES, CONDITIONS, IMAGE_BUCKET, MAX_IMAGES, SEMESTERS, listingSchema, validateImages } from "@/lib/campus";
import { categoriesQuery } from "@/lib/queries";
import { useSignedUrls } from "./storage";

export interface ExistingListing {
  id: string;
  title: string;
  category_id: string;
  branch: string;
  semester: number;
  subject_name: string | null;
  description: string;
  condition: string;
  price: number;
  original_price: number | null;
  image_paths: string[];
}

export function ListingForm({ existing }: { existing?: ExistingListing }) {
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const { data: categories = [] } = useQuery(categoriesQuery);
  const [values, setValues] = useState({
    title: existing?.title ?? "",
    category_id: existing?.category_id ?? "",
    branch: existing?.branch ?? profile?.branch ?? "",
    semester: String(existing?.semester ?? profile?.semester ?? ""),
    subject_name: existing?.subject_name ?? "",
    description: existing?.description ?? "",
    condition: existing?.condition ?? "Good",
    price: existing ? String(existing.price) : "",
    original_price: existing?.original_price ? String(existing.original_price) : "",
  });
  const [keptPaths, setKeptPaths] = useState<string[]>(existing?.image_paths ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const { data: urls } = useSignedUrls(existing?.image_paths);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);

  const set = (k: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [k]: v }));

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const err = validateImages(incoming, keptPaths.length + files.length);
    if (err) {
      toast.error(err);
      return;
    }
    setFiles((f) => [...f, ...incoming]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || !profile?.college_id) return;
    const parsed = listingSchema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[String(i.path[0])] ??= i.message));
      setErrors(errs);
      return;
    }
    if (keptPaths.length + files.length === 0) {
      setErrors({ images: "Add at least one photo of the item." });
      return;
    }
    setErrors({});
    setSaving(true);
    const d = parsed.data;
    const fields = {
      title: d.title,
      category_id: d.category_id,
      branch: d.branch,
      semester: d.semester,
      subject_name: d.subject_name || null,
      description: d.description,
      condition: d.condition,
      price: d.price,
      original_price: d.original_price,
    };
    try {
      let id = existing?.id;
      if (!id) {
        const { data, error } = await supabase
          .from("listings")
          .insert({ ...fields, seller_id: session.user.id, college_id: profile.college_id })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id;
      }
      const uploaded: string[] = [];
      for (const f of files) {
        const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
        const path = `${session.user.id}/${id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, f, { contentType: f.type });
        if (error) throw error;
        uploaded.push(path);
      }
      const removed = (existing?.image_paths ?? []).filter((p) => !keptPaths.includes(p));
      if (removed.length) await supabase.storage.from(IMAGE_BUCKET).remove(removed);
      const { error } = await supabase
        .from("listings")
        .update({ ...fields, image_paths: [...keptPaths, ...uploaded] })
        .eq("id", id);
      if (error) throw error;
      toast.success(existing ? "Listing updated" : "Your item is live on CampusSwap");
      void navigate({ to: "/listing/$id", params: { id } });
    } catch (err) {
      const e = err as { code?: string; message?: string };
      toast.error(
        e.code === "23505"
          ? "You already have an active listing with this title in this category."
          : e.message ?? "Something went wrong. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const field = (name: string) => errors[name] && <p className="text-xs font-medium text-destructive">{errors[name]}</p>;
  const total = keptPaths.length + files.length;

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_340px]" noValidate>
      <div className="surface space-y-5 p-5 sm:p-6">
        <div className="space-y-2">
          <Label>Photos ({total}/{MAX_IMAGES})</Label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {keptPaths.map((p) => (
              <Thumb key={p} src={urls?.[p]} onRemove={() => setKeptPaths((k) => k.filter((x) => x !== p))} />
            ))}
            {previews.map((src, i) => (
              <Thumb key={src} src={src} onRemove={() => setFiles((f) => f.filter((_, j) => j !== i))} />
            ))}
            {total < MAX_IMAGES && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-input text-xs text-muted-foreground hover:border-brand hover:text-brand">
                <ImagePlus className="h-5 w-5" aria-hidden />
                Add photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          <p className="text-xs text-muted-foreground">JPG, PNG or WebP · up to 5 MB each</p>
          {field("images")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" maxLength={120} value={values.title} onChange={(e) => set("title")(e.target.value)} placeholder="e.g. Engineering Mathematics III by B.S. Grewal" />
          {field("title")}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={values.category_id} onValueChange={set("category_id")}>
              <SelectTrigger aria-label="Category"><SelectValue placeholder="Choose category" /></SelectTrigger>
              <SelectContent>
                {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {field("category_id")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="subject">Subject (optional)</Label>
            <Input id="subject" maxLength={120} value={values.subject_name} onChange={(e) => set("subject_name")(e.target.value)} placeholder="e.g. Data Structures" />
          </div>
          <div className="space-y-2">
            <Label>Branch</Label>
            <Select value={values.branch} onValueChange={set("branch")}>
              <SelectTrigger aria-label="Branch"><SelectValue placeholder="Choose branch" /></SelectTrigger>
              <SelectContent>{BRANCHES.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
            </Select>
            {field("branch")}
          </div>
          <div className="space-y-2">
            <Label>Semester</Label>
            <Select value={values.semester} onValueChange={set("semester")}>
              <SelectTrigger aria-label="Semester"><SelectValue placeholder="Choose semester" /></SelectTrigger>
              <SelectContent>{SEMESTERS.map((s) => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}</SelectContent>
            </Select>
            {field("semester")}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={5} maxLength={2000} value={values.description} onChange={(e) => set("description")(e.target.value)} placeholder="Edition, markings, missing pages, what's included…" />
          {field("description")}
        </div>
      </div>
      <div className="space-y-4">
        <div className="surface space-y-5 p-5">
          <div className="space-y-2">
            <Label>Condition</Label>
            <div className="grid grid-cols-3 gap-2">
              {CONDITIONS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => set("condition")(c)}
                  aria-pressed={values.condition === c}
                  className={`rounded-lg border px-2 py-2 text-sm font-medium ${values.condition === c ? "border-brand bg-brand-soft text-primary" : "border-input text-muted-foreground hover:bg-muted"}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="price">Selling price (₹)</Label>
            <Input id="price" type="number" inputMode="numeric" min={0} value={values.price} onChange={(e) => set("price")(e.target.value)} placeholder="250" />
            {field("price")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="original">Original price (₹, optional)</Label>
            <Input id="original" type="number" inputMode="numeric" min={0} value={values.original_price} onChange={(e) => set("original_price")(e.target.value)} placeholder="650" />
            {field("original_price")}
          </div>
          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={saving}>
            {saving && <Loader2 className="animate-spin" />} {existing ? "Save changes" : "Publish listing"}
          </Button>
        </div>
        <p className="px-1 text-xs text-muted-foreground">
          Only list items you own and describe them honestly. Duplicate or misleading listings will be removed. CampusSwap does not process payments.
        </p>
      </div>
    </form>
  );
}

function Thumb({ src, onRemove }: { src?: string | undefined; onRemove: () => void }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
      {src && <img src={src} alt="" className="h-full w-full object-cover" />}
      <button type="button" onClick={onRemove} aria-label="Remove photo" className="absolute right-1 top-1 rounded-full bg-card p-1 shadow">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
