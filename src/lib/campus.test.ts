import { describe, expect, it } from "vitest";
import { discountPercent, formatINR, hasMarketplaceAccess, listingSchema, profileSchema, validateImages } from "./campus";

const base = {
  title: "Engineering Maths Vol 1",
  category_id: "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  branch: "Civil Engineering",
  semester: 3,
  description: "Clean copy with a few highlights.",
  condition: "Good",
  price: 250,
};

describe("CampusSwap rules", () => {
  it("lets pending students use the marketplace without admin approval", () => {
    expect(hasMarketplaceAccess("pending")).toBe(true);
    expect(hasMarketplaceAccess("approved")).toBe(true);
    expect(hasMarketplaceAccess("rejected")).toBe(false);
    expect(hasMarketplaceAccess("suspended")).toBe(false);
    expect(hasMarketplaceAccess(null)).toBe(false);
  });

  it("accepts course names beyond the original engineering-only list", () => {
    expect(listingSchema.safeParse({ ...base, branch: "English Literature" }).success).toBe(true);
    expect(profileSchema.safeParse({ full_name: "Alex Student", branch: "Fine Arts", semester: 2 }).success).toBe(true);
  });

  it("shows prices in Indian Rupees", () => {
    expect(formatINR(1500)).toBe("₹1,500");
  });
  it("allows at most 5 photos", () => {
    const img = { type: "image/jpeg", size: 1000 };
    expect(validateImages([img, img], 3)).toBeNull();
    expect(validateImages([img, img, img], 3)).toMatch(/up to 5/);
  });
  it("rejects non-image uploads and files over 5 MB", () => {
    expect(validateImages([{ type: "application/pdf", size: 10 }])).toMatch(/JPG/);
    expect(validateImages([{ type: "image/png", size: 6 * 1024 * 1024 }])).toMatch(/5 MB/);
  });
  it("rejects an original price lower than the selling price", () => {
    expect(listingSchema.safeParse({ ...base, original_price: 100 }).success).toBe(false);
    expect(listingSchema.safeParse({ ...base, original_price: 600 }).success).toBe(true);
  });
  it("computes the discount from the original price", () => {
    expect(discountPercent(250, 500)).toBe(50);
    expect(discountPercent(250, null)).toBeNull();
  });
});
