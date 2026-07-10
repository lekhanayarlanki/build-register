import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useState } from "react";
import { toast } from "sonner";
import { IndianRupee, Trash2, Pencil, Check, X } from "lucide-react";
import { SpeakButton } from "@/lib/voice";

export const Route = createFileRoute("/_app/sites/$id/owner")({ component: OwnerPayments });

const METHODS = ["Cash", "UPI", "Bank Transfer", "Cheque", "Other"];

function OwnerPayments() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ amount: "", date: new Date().toISOString().slice(0, 10), method: "Cash", notes: "" });
  const [editing, setEditing] = useState<any>(null);
  const [editSite, setEditSite] = useState(false);
  const [contract, setContract] = useState("");

  const { data: site } = useQuery({
    queryKey: ["site", id],
    queryFn: async () => (await supabase.from("sites").select("*").eq("id", id).maybeSingle()).data,
  });
  const { data: rows = [] } = useQuery({
    queryKey: ["owner-pay", id],
    queryFn: async () =>
      (await supabase.from("owner_payments").select("*").eq("site_id", id).order("date", { ascending: false })).data ?? [],
  });

  const total = rows.reduce((s: number, r: any) => s + Number(r.amount || 0), 0);
  const balance = Number(site?.contract_amount || 0) - total;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["owner-pay", id] });
    qc.invalidateQueries({ queryKey: ["site-stats", id] });
  };

  const add = async () => {
    if (!form.amount || Number(form.amount) <= 0) return toast.error("Enter a valid amount");
    if (!user) return toast.error("Not signed in");
    const { error } = await supabase.from("owner_payments").insert({
      user_id: user.id,
      site_id: id,
      amount: Number(form.amount),
      date: form.date,
      notes: form.notes || null,
      payment_method: form.method,
    } as any);
    if (error) return toast.error(error.message);
    toast.success("Payment recorded");
    setForm({ amount: "", date: new Date().toISOString().slice(0, 10), method: "Cash", notes: "" });
    refresh();
  };

  const saveEdit = async () => {
    if (!editing) return;
    if (!editing.amount || Number(editing.amount) <= 0) return toast.error("Enter a valid amount");
    const { error } = await supabase
      .from("owner_payments")
      .update({
        amount: Number(editing.amount),
        date: editing.date,
        notes: editing.notes || null,
        payment_method: editing.payment_method,
      } as any)
      .eq("id", editing.id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    setEditing(null);
    refresh();
  };

  const remove = async (rid: string) => {
    if (!confirm("Delete this payment?")) return;
    const { error } = await supabase.from("owner_payments").delete().eq("id", rid);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    refresh();
  };

  const saveContract = async () => {
    const { error } = await supabase.from("sites").update({ contract_amount: Number(contract) || 0 }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Contract updated");
    setEditSite(false);
    qc.invalidateQueries({ queryKey: ["site", id] });
    qc.invalidateQueries({ queryKey: ["site-stats", id] });
  };

  return (
    <AppShell title="Owner Payments">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold">Contract Summary</h2>
        <SpeakButton text="Contract Summary" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Contract" value={`₹${Number(site?.contract_amount || 0).toLocaleString("en-IN")}`} onEdit={() => { setContract(String(site?.contract_amount ?? "")); setEditSite(true); }} />
        <Stat label="Received" value={`₹${total.toLocaleString("en-IN")}`} />
        <Stat label="Balance" value={`₹${balance.toLocaleString("en-IN")}`} accent />
      </div>

      <Card className="mt-4 p-4">
        <div className="mb-2 flex items-center gap-2">
          <div className="font-semibold">Add Owner Payment</div>
          <SpeakButton text="Add Owner Payment" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex items-center gap-1"><Label>Date</Label><SpeakButton text="Date" /></div>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div>
            <div className="flex items-center gap-1"><Label>Amount ₹</Label><SpeakButton text="Amount" /></div>
            <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
        </div>
        <div className="mt-2">
          <div className="flex items-center gap-1"><Label>Payment method</Label><SpeakButton text="Payment method" /></div>
          <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="mt-2">
          <div className="flex items-center gap-1"><Label>Notes</Label><SpeakButton text="Notes" /></div>
          <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <Button className="mt-3 w-full" onClick={add}>Record Payment</Button>
      </Card>

      <div className="mt-6 mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Payment History</h2>
        <SpeakButton text="Payment History" />
      </div>
      <div className="grid gap-2">
        {rows.length === 0 && <Card className="p-4 text-sm text-muted-foreground">No payments yet.</Card>}
        {rows.map((r: any) => (
          <Card key={r.id} className="flex items-center gap-3 p-3">
            <div className="flex-1">
              <div className="font-medium">{r.date}</div>
              <div className="text-xs text-muted-foreground">
                {r.payment_method || "Cash"}{r.notes ? ` · ${r.notes}` : ""}
              </div>
            </div>
            <div className="inline-flex items-center font-semibold"><IndianRupee className="h-3 w-3" />{Number(r.amount).toLocaleString("en-IN")}</div>
            <Button variant="ghost" size="icon" onClick={() => setEditing({ ...r })} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={() => remove(r.id)} aria-label="Delete"><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Payment</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <div><Label>Date</Label><Input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} /></div>
              <div><Label>Amount ₹</Label><Input type="number" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} /></div>
              <div>
                <Label>Payment method</Label>
                <Select value={editing.payment_method || "Cash"} onValueChange={(v) => setEditing({ ...editing, payment_method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Notes</Label><Input value={editing.notes ?? ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}><X className="mr-1 h-4 w-4" />Cancel</Button>
            <Button onClick={saveEdit}><Check className="mr-1 h-4 w-4" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editSite} onOpenChange={setEditSite}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Contract Amount</DialogTitle></DialogHeader>
          <div>
            <Label>Contract Amount ₹</Label>
            <Input type="number" value={contract} onChange={(e) => setContract(e.target.value)} />
            <p className="mt-2 text-xs text-muted-foreground">Balance = Contract − Owner Payments (auto-calculated).</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditSite(false)}>Cancel</Button>
            <Button onClick={saveContract}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Stat({ label, value, accent, onEdit }: any) {
  return (
    <div className={`relative rounded-lg border p-3 text-center ${accent ? "border-primary bg-primary/5" : "bg-card"}`}>
      <div className="text-[10px] uppercase text-muted-foreground">{label}</div>
      <div className="text-sm font-bold">{value}</div>
      {onEdit && (
        <button onClick={onEdit} aria-label={`Edit ${label}`} className="absolute right-1 top-1 rounded p-1 text-muted-foreground hover:bg-muted">
          <Pencil className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
