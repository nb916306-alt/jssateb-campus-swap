import { Link } from "@tanstack/react-router";
import { ImageOff } from "lucide-react";
import { discountPercent, formatINR } from "@/lib/campus";

export interface ListingSummary {
  id: string;
  title: string;
  price: number;
  original_price: number | null;
  condition: string;
  semester: number;
  branch: string;
  status: string;
  image_paths: string[];
  product_categories?: { name: string } | null;
  colleges?: { name: string } | null;
}

export function ListingCard({ listing, imageUrl }: { listing: ListingSummary; imageUrl?: string | undefined }) {
  const off = discountPercent(Number(listing.price), listing.original_price ? Number(listing.original_price) : null);
  return (
    <Link
      to="/listing/$id"
      params={{ id: listing.id }}
      className="group surface flex flex-col overflow-hidden transition-shadow hover:shadow-[var(--shadow-lift)]"
    >
      <div className="relative aspect-[4/3] bg-muted">
        {imageUrl ? (
          <img src={imageUrl} alt={listing.title} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="h-6 w-6" aria-hidden />
          </div>
        )}
        {listing.status === "sold" && (
          <span className="absolute left-2 top-2 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
            Sold
          </span>
        )}
        {off && listing.status !== "sold" && (
          <span className="absolute left-2 top-2 rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-brand-foreground">
            {off}% off
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-xs font-medium text-muted-foreground">{listing.product_categories?.name}</p>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground">{listing.title}</h3>
        <p className="line-clamp-1 text-xs text-muted-foreground" title={listing.colleges?.name}>{listing.colleges?.name ?? "College"}</p>
        <div className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="font-display text-lg font-bold text-primary">{formatINR(listing.price)}</span>
          {listing.original_price && (
            <span className="text-xs text-muted-foreground line-through">{formatINR(listing.original_price)}</span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {listing.condition} · Sem {listing.semester}
        </p>
      </div>
    </Link>
  );
}

export function ListingGrid({ listings, urls }: { listings: ListingSummary[]; urls?: Record<string, string> | undefined }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
      {listings.map((l) => (
        <ListingCard key={l.id} listing={l} imageUrl={l.image_paths[0] ? urls?.[l.image_paths[0]] : undefined} />
      ))}
    </div>
  );
}
