import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ShieldAlert, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function PageLoading() {
  return <div className="py-24 text-center text-sm text-muted-foreground">Loading…</div>;
}

/** Marketplace access is enforced by database rules as well as this display gate. */
export function ApprovedOnly({ children }: { children: ReactNode }) {
  const { ready, profile, session, hasMarketplaceAccess } = useAuth();
  if (!ready) return <PageLoading />;
  if (hasMarketplaceAccess) return <>{children}</>;
  const status = profile?.account_status;
  const blocked = !!session && (status === "rejected" || status === "suspended");
  return (
    <div className="surface mx-auto max-w-lg p-8 text-center">
      <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${blocked ? "bg-destructive/10 text-destructive" : "bg-brand-soft text-brand"}`}>
        {blocked ? <ShieldAlert aria-hidden /> : <UserRound aria-hidden />}
      </div>
      <h1 className="text-xl font-bold">
        {blocked ? "Account access is unavailable" : "Sign in to browse listings"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {blocked
          ? "This account cannot access the marketplace right now. Contact CampusSwap if you think this is a mistake."
          : "Join your college's marketplace to explore listings, save items and contact sellers."}
      </p>
      {!blocked && <div className="mt-6 flex justify-center gap-2"><Button asChild variant="brand"><Link to="/auth" search={{ redirect: "/explore" }}>Sign in or create an account</Link></Button></div>}
    </div>
  );
}
