import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { HardHat, Users, ClipboardCheck, Wallet, Ruler, Receipt, FileText, Camera } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { session, loading, profile } = useAuth();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (session && profile?.status === "approved") {
    return <Navigate to="/dashboard" />;
  }
  if (session && profile?.status !== "approved") {
    return <Navigate to="/pending" />;
  }

  const features = [
    { icon: HardHat, label: "Sites" },
    { icon: Users, label: "Workers" },
    { icon: ClipboardCheck, label: "Attendance" },
    { icon: Wallet, label: "Payments" },
    { icon: Ruler, label: "Measurements" },
    { icon: Receipt, label: "Expenses" },
    { icon: FileText, label: "Quotations" },
    { icon: Camera, label: "Progress" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-md bg-primary font-bold text-primary-foreground">B</div>
            <span className="text-lg font-bold">BuildTrack</span>
          </div>
          <div className="flex gap-2">
            <Link to="/auth"><Button variant="ghost">Sign in</Button></Link>
            <Link to="/auth" search={{ mode: "signup" } as any}><Button>Sign up</Button></Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-16 text-center">
        <div className="inline-flex items-center rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          Smart construction site management
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">
          Your construction register,<br />now digital.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
          Replace paper books with a simple app. Track sites, workers, attendance, wages,
          expenses and measurements — from your phone.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/auth" search={{ mode: "signup" } as any}>
            <Button size="lg" className="h-12 px-8 text-base">Get started free</Button>
          </Link>
          <Link to="/auth">
            <Button size="lg" variant="outline" className="h-12 px-8 text-base">I have an account</Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-24">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {features.map((f) => (
            <div key={f.label} className="rounded-xl border bg-card p-5 text-center">
              <f.icon className="mx-auto h-8 w-8 text-primary" />
              <div className="mt-3 text-sm font-medium">{f.label}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
