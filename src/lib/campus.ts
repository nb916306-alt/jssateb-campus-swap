import { z } from "zod";

export const BRANCHES = [
  "Computer Science & Engineering",
  "CSE (AI & ML)",
  "Information Science & Engineering",
  "Electronics & Communication Engineering",
  "Electronics & Instrumentation Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Robotics and Automation",
  "Industrial Engineering & Management",
  "First Year (Common)",
] as const;

export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export const CONDITIONS = ["Like New", "Good", "Used"] as const;
export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const IMAGE_BUCKET = "campus-marketplace-images";

export const REPORT_REASONS = [
  { value: "misleading", label: "Misleading or fake" },
  { value: "duplicate", label: "Duplicate listing" },
  { value: "prohibited", label: "Not allowed on CampusSwap" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "other", label: "Something else" },
] as const;

export function hasMarketplaceAccess(status: string | null | undefined): boolean {
  return status !== null && status !== undefined && status !== "rejected" && status !== "suspended";
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
export function formatINR(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  return inr.format(Number.isFinite(n) ? n : 0);
}

export function discountPercent(price: number, original?: number | null): number | null {
  if (!original || original <= price || original <= 0) return null;
  return Math.round(((original - price) / original) * 100);
}

/** Returns an error message for the first invalid file, or null if all are acceptable. */
export function validateImages(files: { type: string; size: number }[], existingCount = 0): string | null {
  if (files.length + existingCount > MAX_IMAGES) return `You can add up to ${MAX_IMAGES} photos.`;
  for (const f of files) {
    if (!ALLOWED_IMAGE_TYPES.includes(f.type)) return "Photos must be JPG, PNG or WebP.";
    if (f.size > MAX_IMAGE_BYTES) return "Each photo must be 5 MB or smaller.";
  }
  return null;
}

export const listingSchema = z
  .object({
    title: z.string().trim().min(4, "Title must be at least 4 characters").max(120),
    category_id: z.string().uuid("Choose a category"),
    branch: z.enum(BRANCHES, { errorMap: () => ({ message: "Choose a branch" }) }),
    semester: z.coerce.number().int().min(1).max(8),
    subject_name: z.string().trim().max(120).optional().or(z.literal("")),
    description: z.string().trim().min(10, "Describe the item in at least 10 characters").max(2000),
    condition: z.enum(CONDITIONS),
    price: z.coerce.number({ invalid_type_error: "Enter a price" }).min(0).max(1000000),
    original_price: z
      .union([z.literal(""), z.coerce.number().min(0).max(1000000)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
  })
  .refine((d) => d.original_price === null || d.original_price >= d.price, {
    message: "Original price can't be lower than the selling price",
    path: ["original_price"],
  });
export type ListingInput = z.infer<typeof listingSchema>;

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(100),
  branch: z.enum(BRANCHES),
  semester: z.coerce.number().int().min(1).max(8),
});

export function safeRedirect(path: unknown): string {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : "/explore";
}
