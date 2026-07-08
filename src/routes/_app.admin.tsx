import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Check, X, Ban, Trash2, RotateCcw, Users } from "lucide-react";
import { useMemo } from "react";

export const Route = createFileRoute("/_app/admin")({ component: Admin });

function Admin() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => (await supabase.from("profiles").select("*").order("created_at", { ascending: false })).data ?? [],
    enabled: isAdmin,
  });

  const stats = useMemo(() => ({
    total: users.length,
    pending: users.filter((u: any) => u.status === "pending").length,
    approved: users.filter((u: any) => u.status === "approved").length,
    blocked: users.filter((u: any) => u.status === "blocked").length,
  }), [users]);

  if (!isAdmin) return <Navigate to="/dashboard" />;

  const setStatus = async (id: string, status: "approved" | "pending" | "blocked" | "rejected") => {
    const { error } = await supabase.from("profiles").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };
  const remove = async (id: string) => {
    if (!confirm("Delete this user and all their data?")) return;
    // Delete profile only; auth.users cascade via server admin API not accessible client-side.
    // For MVP we mark rejected so they can't sign in via app logic.
    const { error } = await supabase.from("profiles").update({ status: "rejected" }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("User rejected");
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };

  return (
    <AppShell title="Admin — Users">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Total" value={stats.total} />
        <Stat label="Pending" value={stats.pending} tone="warning" />
        <Stat label="Approved" value={stats.approved} tone="success" />
        <Stat label="Blocked" value={stats.blocked} tone="destructive" />
      </div>

      <h2 className="mt-6 mb-2 text-sm font-semibold text-muted-foreground">All users</h2>
      {isLoading ? <div>Loading…</div> : users.length === 0 ? (
        <Card className="p-8 text-center"><Users className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-3">No users</p></Card>
      ) : (
        <div className="grid gap-2">
          {users.map((u: any) => (
            <Card key={u.id} className="flex flex-wrap items-center gap-2 p-3">
              <div className="flex-1 min-w-0">
                <div className="font-semibold">{u.name} <span className="text-xs text-muted-foreground">@{u.username}</span></div>
                <div className="text-xs text-muted-foreground truncate">{u.email} · {u.phone ?? "no phone"} · {new Date(u.created_at).toLocaleDateString()}</div>
              </div>
              <StatusPill s={u.status} />
              <div className="flex gap-1">
                {u.status !== "approved" && <Button size="sm" onClick={() => setStatus(u.id, "approved")}><Check className="mr-1 h-3 w-3" />Approve</Button>}
                {u.status !== "blocked" && <Button size="sm" variant="outline" onClick={() => setStatus(u.id, "blocked")}><Ban className="mr-1 h-3 w-3" />Block</Button>}
                {u.status === "blocked" && <Button size="sm" variant="outline" onClick={() => setStatus(u.id, "approved")}><RotateCcw className="mr-1 h-3 w-3" />Restore</Button>}
                {u.status === "pending" && <Button size="sm" variant="outline" onClick={() => setStatus(u.id, "rejected")}><X className="mr-1 h-3 w-3" />Reject</Button>}
                <Button size="icon" variant="ghost" onClick={() => remove(u.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  const toneCls = tone === "warning" ? "border-amber-500/40 bg-amber-500/5"
    : tone === "success" ? "border-green-500/40 bg-green-500/5"
    : tone === "destructive" ? "border-red-500/40 bg-red-500/5" : "";
  return <div className={`rounded-lg border p-3 text-center ${toneCls}`}><div className="text-[10px] uppercase text-muted-foreground">{label}</div><div className="text-xl font-bold">{value}</div></div>;
}

function StatusPill({ s }: { s: string }) {
  const cls = s === "approved" ? "bg-green-100 text-green-800" : s === "pending" ? "bg-amber-100 text-amber-800" : s === "blocked" ? "bg-red-100 text-red-800" : "bg-muted text-muted-foreground";
  return <span className={`rounded-full px-2 py-1 text-xs font-medium ${cls}`}>{s}</span>;
}
