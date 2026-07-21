import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Users, Receipt, Ruler, Wallet, Camera, Pencil, CalendarDays, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SpeakButton } from "@/lib/voice";

export const Route = createFileRoute("/_app/sites/$id/")({ component: SiteDetail });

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
      const [workersRes, expenses, owner, measurements] = await Promise.all([
        supabase.from("workers").select("id,daily_wage").eq("site_id", id),
        supabase.from("expenses").select("amount").eq("site_id", id),
        supabase.from("owner_payments").select("amount").eq("site_id", id),
        supabase.from("measurements").select("amount").eq("site_id", id),
      ]);
      const workers = workersRes.data ?? [];
      const workerIds = workers.map((w: any) => w.id);
      let workersPayment = 0;
      if (workerIds.length) {
        const { data: att } = await supabase
          .from("attendance")
          .select("worker_id,status")
          .in("worker_id", workerIds);
        const wageMap = new Map(workers.map((w: any) => [w.id, Number(w.daily_wage || 0)]));
        for (const e of att ?? []) {
          const wage = wageMap.get(e.worker_id) ?? 0;
          if (e.status === "P") workersPayment += wage;
          else if (e.status === "H") workersPayment += wage / 2;
        }
      }
      const expensesTotal = (expenses.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0);
      const ownerTotal = (owner.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0);
      const measurementsTotal = (measurements.data ?? []).reduce((s, r: any) => s + Number(r.amount || 0), 0);
      return {
        workersPayment,
        expensesTotal,
        ownerTotal,
        measurementsTotal,
      };
    },
  });

  if (!site) return <AppShell title="Site"><div>Loading…</div></AppShell>;

  const workersPayment = stats?.workersPayment ?? 0;
  const measurementsTotal = stats?.measurementsTotal ?? 0;
  const expensesTotal = stats?.expensesTotal ?? 0;
  const ownerTotal = stats?.ownerTotal ?? 0;
  const showWorkers = !!site.show_workers_payment;
  const totalWorkDone = (showWorkers ? workersPayment : 0) + measurementsTotal;
  const totalProject = totalWorkDone + expensesTotal;
  const balance = totalProject - ownerTotal;

  const saveContract = async () => {
    const { error } = await supabase.from("sites").update({ contract_amount: Number(contract) || 0 }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Contract updated");
    setEditing(false);
    qc.invalidateQueries({ queryKey: ["site", id] });
    qc.invalidateQueries({ queryKey: ["site-stats", id] });
  };

  const toggleWorkers = async (next: boolean) => {
    const { error } = await supabase.from("sites").update({ show_workers_payment: next }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(next ? "Worker's Payment added" : "Worker's Payment removed");
    qc.invalidateQueries({ queryKey: ["site", id] });
  };

  const fmt = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

  return (
    <AppShell title={site.name}>
      <Card className="p-4">
        <div className="text-sm text-muted-foreground">{site.location}</div>
        {site.owner_name && <div className="mt-1 text-sm">Owner: {site.owner_name} · {site.owner_phone}</div>}
      </Card>

      <div className="mt-4 mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Progress Summary</h2>
        <SpeakButton text="Progress Summary" />
      </div>
      <Card className="divide-y">
        <Row label="Contract Amount" value={fmt(Number(site.contract_amount || 0))} onEdit={() => { setContract(String(site.contract_amount ?? "")); setEditing(true); }} />
        {showWorkers && (
          <Row
            label="Worker's Payment"
            value={fmt(workersPayment)}
            hint="Auto from attendance"
            onRemove={() => toggleWorkers(false)}
          />
        )}
        <Row label="Measurements Amount" value={fmt(measurementsTotal)} hint="Auto from measurements" />
        <Row label="Total Work Done" value={fmt(totalWorkDone)} hint={showWorkers ? "Workers + Measurements" : "From Measurements"} strong />
        <Row label="Expenses" value={fmt(expensesTotal)} hint="Auto from expenses" />
        <Row label="Owner Paid" value={fmt(ownerTotal)} hint="Auto from owner payments" />
        <Row label="Balance" value={fmt(balance)} hint="Work Done + Expenses − Owner Paid" accent />
      </Card>

      {!showWorkers && (
        <Button variant="outline" size="sm" className="mt-3" onClick={() => toggleWorkers(true)}>
          <Plus className="mr-1 h-4 w-4" /> Add Worker's Payment
        </Button>
      )}

      <div className="mt-6 mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Manage this site</h2>
        <SpeakButton text="Manage this site" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile to="/workers" search={{ site: id }} icon={Users} label="Workers" />
        <Tile to="/attendance" search={{ site: id }} icon={CalendarDays} label="Attendance" />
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
            <p className="mt-2 text-xs text-muted-foreground">Balance updates automatically from work done, expenses, and owner payments.</p>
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

function Row({ label, value, hint, accent, strong, onEdit, onRemove }: { label: string; value: string; hint?: string; accent?: boolean; strong?: boolean; onEdit?: () => void; onRemove?: () => void }) {
  return (
    <div className={`flex items-center justify-between px-4 py-3 ${accent ? "bg-primary/5" : ""}`}>
      <div>
        <div className="flex items-center gap-1">
          <div className={`text-sm ${strong || accent ? "font-semibold" : ""}`}>{label}</div>
          <SpeakButton text={label} />
        </div>
        {hint && <div className="text-[10px] text-muted-foreground">{hint}</div>}
      </div>
      <div className="flex items-center gap-2">
        <div className={`${accent ? "text-base font-bold text-primary" : strong ? "text-base font-bold" : "font-semibold"}`}>{value}</div>
        {onEdit && (
          <button onClick={onEdit} aria-label={`Edit ${label}`} className="rounded p-1 text-muted-foreground hover:bg-muted">
            <Pencil className="h-3 w-3" />
          </button>
        )}
        {onRemove && (
          <button onClick={onRemove} aria-label={`Remove ${label}`} className="rounded p-1 text-muted-foreground hover:bg-muted">
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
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
