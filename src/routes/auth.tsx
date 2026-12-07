import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Logo } from "@/components/campus/Logo";
import { safeRedirect } from "@/lib/campus";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({ redirect: typeof s["redirect"] === "string" ? safeRedirect(s["redirect"]) : "/explore" }),
  head: () => ({ meta: [
    { title: "Sign in or register | CampusSwap" },
    { name: "description", content: "Sign in or register to trade affordable study materials with students at your college." },
    { property: "og:title", content: "Sign in or register | CampusSwap" },
    { property: "og:description", content: "Sign in or register to trade affordable study materials with students at your college." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect: redirectTo } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [fullName, setFullName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [branch, setBranch] = useState("");
  const [semester, setSemester] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (mode === "signup") {
        if (fullName.trim().length < 2 || fullName.trim().length > 100) throw new Error("Enter your full name.");
        if (collegeName.trim().length < 2 || collegeName.trim().length > 160) throw new Error("Enter your college name.");
        if (branch.trim().length < 2 || branch.trim().length > 100) throw new Error("Enter your course or branch.");
        if (!semester) throw new Error("Choose your semester.");
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}${redirectTo === "/explore" ? "" : redirectTo}`,
            data: { full_name: fullName.trim(), branch: branch.trim(), semester, college_name: collegeName.trim() },
          },
        });
        if (error) throw error;
        if (data.session) {
          await navigate({ to: redirectTo });
        } else {
          setCheckEmail(true);
        }
      } else {
        window.sessionStorage.removeItem("campusswap:signup-college");
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
        await navigate({ to: redirectTo });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't complete sign in.");
    } finally {
      setBusy(false);
    }
  };

  const signInGoogle = async () => {
    setBusy(true);
    try {
      if (mode === "signup") {
        if (collegeName.trim().length < 2 || collegeName.trim().length > 160) throw new Error("Enter your college name.");
        window.sessionStorage.setItem("campusswap:signup-college", collegeName.trim());
      }
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) {
        window.sessionStorage.removeItem("campusswap:signup-college");
        throw result.error;
      }
      if (!result.redirected) {
        window.sessionStorage.removeItem("campusswap:signup-college");
        await navigate({ to: redirectTo });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Google sign in didn't work.");
    } finally { setBusy(false); }
  };
  const signInLovable = async () => {
    setBusy(true);
    try {
      if (mode === "signup") {
        if (collegeName.trim().length < 2 || collegeName.trim().length > 160) throw new Error("Enter your college name.");
        window.sessionStorage.setItem("campusswap:signup-college", collegeName.trim());
      }
      const result = await lovable.auth.signInWithOAuth("lovable", { redirect_uri: window.location.origin });
      if (result.error) {
        window.sessionStorage.removeItem("campusswap:signup-college");
        throw result.error;
      }
      if (!result.redirected) {
        window.sessionStorage.removeItem("campusswap:signup-college");
        await navigate({ to: redirectTo });
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sign in with Lovable didn't work.");
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto grid min-h-[calc(100vh-12rem)] max-w-5xl items-center gap-8 lg:grid-cols-2">
      <aside className="hero-panel hidden min-h-[34rem] flex-col justify-between rounded-2xl p-8 lg:flex">
        <Logo />
        <div>
          <GraduationCap className="mb-5 h-10 w-10 text-primary-foreground/80" />
          <h1 className="text-3xl font-bold text-primary-foreground">Good things stay on campus.</h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-primary-foreground/75">A trusted place for college students to pass on books, share notes and find their next semester essentials.</p>
        </div>
        <p className="text-xs text-primary-foreground/60">A marketplace for every college community</p>
      </aside>
      <section className="surface mx-auto w-full max-w-md p-6 sm:p-8">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4" /> Back to CampusSwap</Link>
        {checkEmail ? (
          <div className="py-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success"><GraduationCap /></div>
            <h1 className="mt-4 text-2xl font-bold">Check your inbox</h1>
            <p className="mt-2 text-sm text-muted-foreground">We sent a confirmation link to <strong>{email}</strong>. Confirm your email, then sign in to join your college's marketplace.</p>
            <Button className="mt-6" variant="outline" onClick={() => { setCheckEmail(false); setMode("signin"); }}>Back to sign in</Button>
          </div>
        ) : (
          <>
            <p className="text-xs font-bold uppercase text-brand">College students</p>
            <h1 className="mt-1 text-2xl font-bold">{mode === "signup" ? "Join CampusSwap" : "Welcome back"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{mode === "signup" ? "Create your student account to get started." : "Sign in to continue to your campus marketplace."}</p>
            <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
              {mode === "signup" && <>
                <div className="space-y-2"><Label htmlFor="fullName">Full name</Label><Input id="fullName" required maxLength={100} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your name" /></div>
                <div className="space-y-2"><Label htmlFor="collegeName">College name</Label><Input id="collegeName" required maxLength={160} autoComplete="organization" value={collegeName} onChange={(e) => setCollegeName(e.target.value)} placeholder="Enter your college" /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2"><Label htmlFor="signup-branch">Course or branch</Label><Input id="signup-branch" required maxLength={100} autoComplete="organization-title" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="e.g. Computer Science" /></div>
                  <div className="space-y-2"><Label>Semester</Label><Select value={semester} onValueChange={setSemester}><SelectTrigger aria-label="Your semester"><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{[1,2,3,4,5,6,7,8].map((s) => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}</SelectContent></Select></div>
                </div>
              </>}
              <div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" required type="email" autoComplete="email" maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
              <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">Password</Label>{mode === "signin" && <Link to="/forgot-password" search={{ reset: false }} className="text-xs font-semibold text-brand">Forgot password?</Link>}</div><div className="relative"><Input id="password" required type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="pr-10" /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"><Eye className="h-4 w-4 data-[hidden=true]:hidden" data-hidden={showPassword} /><EyeOff className="hidden h-4 w-4 data-[hidden=true]:block" data-hidden={showPassword} /></button></div></div>
              <Button type="submit" variant="brand" size="lg" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{mode === "signup" ? "Create student account" : "Sign in"}</Button>
            </form>
            <div className="my-5 flex items-center gap-3"><div className="h-px flex-1 bg-border" /><span className="text-xs text-muted-foreground">or continue with</span><div className="h-px flex-1 bg-border" /></div>
            <div className="space-y-2">
              <Button type="button" variant="google" className="w-full" disabled={busy} onClick={signInGoogle}><GoogleMark /> Continue with Google</Button>
              <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={signInLovable}><LovableMark /> Continue with Lovable</Button>
            </div>
            <p className="mt-5 text-center text-sm text-muted-foreground">{mode === "signup" ? "Already a member?" : "New to CampusSwap?"} <button type="button" className="font-bold text-brand" onClick={() => setMode(mode === "signup" ? "signin" : "signup")}>{mode === "signup" ? "Sign in" : "Create account"}</button></p>
            <p className="mt-5 text-center text-xs text-muted-foreground">Use your college name to join. No administrator approval is required.</p>
          </>
        )}
      </section>
    </div>
  );
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}
