import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  validateSearch: (search: Record<string, unknown>) => ({ reset: search["reset"] === "1" }),
  head: () => ({
    meta: [
      { title: "Reset your password | CampusSwap" },
      { name: "description", content: "Request a password reset or choose a new password for your CampusSwap account." },
      { property: "og:title", content: "Reset your password | CampusSwap" },
      { property: "og:description", content: "Request a password reset or choose a new password for your CampusSwap account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { reset } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [sent, setSent] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (reset) {
        if (password.length < 8 || password.length > 128) {
          throw new Error("Choose a password between 8 and 128 characters.");
        }
        if (password !== confirmation) throw new Error("The passwords don't match.");
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        setUpdated(true);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: `${window.location.origin}/forgot-password?reset=1`,
        });
        if (error) throw error;
        setSent(true);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update your password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center">
      <section className="surface w-full p-6 sm:p-8">
        <Link to="/auth" search={{ redirect: "/explore" }} className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
        {updated ? (
          <div className="py-7 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
            <h1 className="mt-4 text-2xl font-bold">Password updated</h1>
            <p className="mt-2 text-sm text-muted-foreground">Your CampusSwap password has been changed.</p>
            <Button asChild variant="brand" className="mt-6">
              <Link to="/auth" search={{ redirect: "/explore" }}>Continue</Link>
            </Button>
          </div>
        ) : sent ? (
          <div className="py-7 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
            <h1 className="mt-4 text-2xl font-bold">Check your inbox</h1>
            <p className="mt-2 text-sm text-muted-foreground">If an account exists for {email}, we sent a link to reset its password.</p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/auth" search={{ redirect: "/explore" }}>Back to sign in</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand"><KeyRound className="h-5 w-5" /></div>
            <h1 className="text-2xl font-bold">{reset ? "Choose a new password" : "Reset your password"}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{reset ? "Enter and confirm your new password below." : "We'll email you a secure link to choose a new password."}</p>
            <form onSubmit={submit} className="mt-6 space-y-4">
              {reset ? (
                <>
                  <div className="space-y-2"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
                  <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><Input id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
                </>
              ) : (
                <div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" autoComplete="email" maxLength={255} required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
              )}
              <Button type="submit" variant="brand" size="lg" className="w-full" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}{reset ? "Update password" : "Send reset link"}
              </Button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}