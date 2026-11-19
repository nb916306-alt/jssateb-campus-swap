import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent, type ReactNode } from "react";
import { Compass, Home, PlusCircle, Search, Shield, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { Logo } from "./Logo";

export function SearchBar({ initial = "", large = false }: { initial?: string; large?: boolean }) {
  const navigate = useNavigate();
  const [q, setQ] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void navigate({ to: "/explore", search: { q: q.trim() || undefined } });
  };
  return (
    <form onSubmit={submit} className="relative w-full" role="search">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        maxLength={100}
        placeholder="Search textbooks, notes, calculators…"
        aria-label="Search listings"
        className={large ? "h-12 rounded-xl bg-card pl-10 text-base text-foreground" : "h-10 rounded-xl bg-card pl-10"}
      />
    </form>
  );
}

const nav = [
  { to: "/", label: "Home", icon: Home },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/sell", label: "Sell", icon: PlusCircle },
  { to: "/dashboard", label: "Profile", icon: User },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { session, isAdmin } = useAuth();
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Logo />
          <div className="hidden flex-1 md:block">
            <div className="max-w-md">
              <SearchBar />
            </div>
          </div>
          <nav className="ml-auto hidden items-center gap-1 md:flex">
            {nav.slice(0, 2).map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                activeProps={{ className: "text-foreground bg-muted" }}
                activeOptions={{ exact: true }}
              >
                {n.label}
              </Link>
            ))}
            {isAdmin && (
              <Link to="/admin" className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                Admin
              </Link>
            )}
            {session ? (
              <Link to="/dashboard" className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                My account
              </Link>
            ) : (
              <Link to="/auth" className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                Sign in
              </Link>
            )}
            <Button asChild variant="brand" className="ml-2">
              <Link to="/sell">
                <PlusCircle /> Sell an item
              </Link>
            </Button>
          </nav>
          <div className="ml-auto md:hidden">
            {isAdmin ? (
              <Button asChild variant="ghost" size="icon" aria-label="Admin">
                <Link to="/admin"><Shield /></Link>
              </Button>
            ) : !session ? (
              <Button asChild variant="outline" size="sm"><Link to="/auth">Sign in</Link></Button>
            ) : null}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 md:py-8">{children}</main>
      <footer className="mx-auto hidden max-w-6xl px-4 pb-10 pt-4 text-xs text-muted-foreground md:block">
        CampusSwap is for JSSATEB students. CampusSwap does not process payments — buyers and sellers arrange payment and collection on campus.
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-card md:hidden" aria-label="Main">
        {nav.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground"
            activeProps={{ className: "text-brand" }}
            activeOptions={{ exact: n.to === "/" }}
          >
            <n.icon className="h-5 w-5" aria-hidden />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
