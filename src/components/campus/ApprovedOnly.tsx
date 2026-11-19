import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Clock, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function PageLoading() {
  return <div className="py-24 text-center text-sm text-muted-foreground">Loading…</div>;
}

/** Marketplace content is only for approved JSSATEB students. Database rules enforce this too. */
export function ApprovedOnly({ children }: { children: ReactNode }) {
  const { ready, profile, isApproved } = useAuth();
  if (!ready) return <PageLoading />;
  if (isApproved) return <>{children}</>;
  const status = profile?.account_status ?? "pending";
  const blocked = status === "rejected" || status === "suspended";
  return (
    <div className="surface mx-auto max-w-lg p-8 text-center">
      <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${blocked ? "bg-destructive/10 text-destructive" : "bg-warning-soft text-warning"}`}>
        {blocked ? <ShieldAlert aria-hidden /> : <Clock aria-hidden />}
      </div>
      <h1 className="text-xl font-bold">
        {status === "suspended" ? "Your account is suspended" : status === "rejected" ? "Registration not approved" : "Waiting for approval"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {blocked
          ? "Please contact the CampusSwap administrator at JSSATEB if you think this is a mistake."
          : "An administrator checks every registration to keep CampusSwap JSSATEB-only. You'll get access as soon as you're approved."}
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Button asChild variant="outline"><Link to="/dashboard">Edit my profile</Link></Button>
      </div>
    </div>
  );
}
