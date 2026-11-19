import { Link } from "@tanstack/react-router";
import { Repeat2 } from "lucide-react";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="CampusSwap home">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Repeat2 className="h-4 w-4" aria-hidden />
      </span>
      <span className="font-display text-lg font-bold tracking-tight text-primary">
        Campus<span className="text-brand">Swap</span>
      </span>
    </Link>
  );
}
