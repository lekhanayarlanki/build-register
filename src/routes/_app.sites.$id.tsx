import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Users, Receipt, Ruler, Wallet, Camera, Pencil } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SpeakButton } from "@/lib/voice";

export const Route = createFileRoute("/_app/sites/$id")({ component: SiteDetail });

function SiteDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [contract, setContract] = useState("");

  const { data: site } = useQuery({
    queryKey: ["site", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("sites").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: stats } = useQuery({
    queryKey: ["site-stats", id],
    queryFn: async () => {
      const [workers, expenses, owner, measurements] = await Promise.all([
        supabase.from("workers").select("id", { count: "exact", head: true }).eq("site_id", id),
        supabase.from("expenses").select("amount").eq("site_id", id),
        supabase.from("owner_payments").select("amount").eq("site_id", id),
        supabase.from("measurements").select("amount").eq("site_id", id),
      ]);
      return {
        workers: workers.count ?? 0,
        expensesTotal: (expenses.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0),
        ownerTotal: (owner.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0),
        workDone: (measurements.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0),
      };
    },
  });

  if (!site) return <AppShell title="Site"><div>Loading…</div></AppShell>;

  const balance = Number(site.contract_amount || 0) - (stats?.ownerTotal ?? 0);

  const saveContract = async () => {
    const { error } = await supabase.from("sites").update({ contract_amount: Number(contract) || 0 }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Contract updated");
    setEditing(false);
    qc.invalidateQueries({ queryKey: ["site", id] });
    qc.invalidateQueries({ queryKey: ["site-stats", id] });
  };

  return (
    <AppShell title={site.name}>
      <Card className="p-4">
        <div className="text-sm text-muted-foreground">{site.location}</div>
        {site.owner_name && <div className="mt-1 text-sm">Owner: {site.owner_name} · {site.owner_phone}</div>}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Contract" value={`₹${Number(site.contract_amount || 0).toLocaleString("en-IN")}`} onEdit={() => { setContract(String(site.contract_amount ?? "")); setEditing(true); }} />
          <Stat label="Owner paid" value={`₹${(stats?.ownerTotal ?? 0).toLocaleString("en-IN")}`} />
          <Stat label="Balance" value={`₹${balance.toLocaleString("en-IN")}`} accent />
          <Stat label="Expenses" value={`₹${(stats?.expensesTotal ?? 0).toLocaleString("en-IN")}`} />
        </div>
      </Card>

      <div className="mt-6 mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Manage this site</h2>
        <SpeakButton text="Manage this site" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile to="/workers" search={{ site: id }} icon={Users} label="Workers" />
        <Tile to="/expenses" search={{ site: id }} icon={Receipt} label="Expenses" />
        <Tile to="/measurements" search={{ site: id }} icon={Ruler} label="Measurements" />
        <Tile to="/sites/$id/owner" params={{ id }} icon={Wallet} label="Owner Payments" />
        <Tile to="/sites/$id/photos" params={{ id }} icon={Camera} label="Progress Photos" />
      </div>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Contract Amount</DialogTitle></DialogHeader>
          <div>
            <Label>Contract Amount ₹</Label>
            <Input type="number" value={contract} onChange={(e) => setContract(e.target.value)} />
            <p className="mt-2 text-xs text-muted-foreground">Balance updates automatically from owner payments.</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            <Button onClick={saveContract}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Stat({ label, value, accent, onEdit }: { label: string; value: string; accent?: boolean; onEdit?: () => void }) {
  return (
    <div className={`relative rounded-lg border p-2 text-center ${accent ? "border-primary bg-primary/5" : "bg-muted/40"}`}>
      <div className="text-[10px] uppercase text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold">{value}</div>
      {onEdit && (
        <button onClick={onEdit} aria-label={`Edit ${label}`} className="absolute right-1 top-1 rounded p-1 text-muted-foreground hover:bg-muted">
          <Pencil className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

function Tile({ to, params, search, icon: Icon, label }: any) {
  return (
    <div className="relative">
      <Link to={to} params={params} search={search}>
        <Card className="flex flex-col items-center p-5 hover:border-primary">
          <Icon className="h-6 w-6 text-primary" />
          <div className="mt-2 text-sm font-medium">{label}</div>
        </Card>
      </Link>
      <div className="absolute right-1 top-1"><SpeakButton text={label} /></div>
    </div>
  );
}
