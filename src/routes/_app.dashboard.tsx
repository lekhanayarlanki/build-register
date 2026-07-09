import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { HardHat, Users, ClipboardCheck, Wallet, Ruler, Receipt, FileText, Camera, BarChart3, Shield } from "lucide-react";
import { SpeakButton, LangSelect } from "@/lib/voice";

export const Route = createFileRoute("/_app/dashboard")({ component: Dashboard });

const tiles = [
  { to: "/sites", icon: HardHat, label: "Sites", color: "bg-orange-500/10 text-orange-600" },
  { to: "/workers", icon: Users, label: "Workers", color: "bg-blue-500/10 text-blue-600" },
  { to: "/attendance", icon: ClipboardCheck, label: "Attendance", color: "bg-green-500/10 text-green-600" },
  { to: "/payments", icon: Wallet, label: "Payments", color: "bg-emerald-500/10 text-emerald-600" },
  { to: "/measurements", icon: Ruler, label: "Measurements", color: "bg-purple-500/10 text-purple-600" },
  { to: "/expenses", icon: Receipt, label: "Expenses", color: "bg-rose-500/10 text-rose-600" },
  { to: "/quotations", icon: FileText, label: "Quotations", color: "bg-indigo-500/10 text-indigo-600" },
  { to: "/progress", icon: Camera, label: "Progress", color: "bg-cyan-500/10 text-cyan-600" },
  { to: "/reports", icon: BarChart3, label: "Reports", color: "bg-amber-500/10 text-amber-600" },
] as const;

function Dashboard() {
  const { profile, isAdmin } = useAuth();
  return (
    <AppShell title={`Hello, ${profile?.name?.split(" ")[0] ?? ""}`} back={false}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Choose what you want to manage today.</p>
        <LangSelect />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.to} className="relative">
            <Link
              to={t.to}
              className="group flex flex-col items-center justify-center rounded-2xl border bg-card p-6 shadow-sm transition hover:border-primary hover:shadow-md"
            >
              <div className={`grid h-14 w-14 place-items-center rounded-xl ${t.color}`}>
                <t.icon className="h-7 w-7" />
              </div>
              <div className="mt-3 text-center text-sm font-semibold">{t.label}</div>
            </Link>
            <div className="absolute right-2 top-2"><SpeakButton text={t.label} /></div>
          </div>
        ))}
        {isAdmin && (
          <Link
            to="/admin"
            className="group flex flex-col items-center justify-center rounded-2xl border-2 border-primary bg-primary/5 p-6 shadow-sm transition hover:shadow-md"
          >
            <div className="grid h-14 w-14 place-items-center rounded-xl bg-primary/15 text-primary">
              <Shield className="h-7 w-7" />
            </div>
            <div className="mt-3 text-center text-sm font-semibold">Admin</div>
          </Link>
        )}
      </div>
    </AppShell>
  );
}
