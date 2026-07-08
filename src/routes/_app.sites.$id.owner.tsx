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
import { useState } from "react";
import { toast } from "sonner";
import { IndianRupee, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_app/sites/$id/owner")({ component: OwnerPayments });

function OwnerPayments() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ amount: "", date: new Date().toISOString().slice(0,10), notes: "" });

  const { data: site } = useQuery({ queryKey: ["site", id], queryFn: async () => (await supabase.from("sites").select("*").eq("id", id).maybeSingle()).data });
  const { data: rows = [] } = useQuery({
    queryKey: ["owner-pay", id],
    queryFn: async () => (await supabase.from("owner_payments").select("*").eq("site_id", id).order("date", { ascending: false })).data ?? [],
  });

  const total = rows.reduce((s: number, r: any) => s + Number(r.amount || 0), 0);
  const balance = Number(site?.contract_amount || 0) - total;

  const add = async () => {
    if (!form.amount) return toast.error("Amount required");
    const { error } = await supabase.from("owner_payments").insert({ user_id: user!.id, site_id: id, amount: Number(form.amount), date: form.date, notes: form.notes || null });
    if (error) return toast.error(error.message);
    toast.success("Payment recorded");
    setForm({ amount: "", date: new Date().toISOString().slice(0,10), notes: "" });
    qc.invalidateQueries({ queryKey: ["owner-pay", id] });
  };
  const remove = async (rid: string) => { if (!confirm("Delete?")) return; await supabase.from("owner_payments").delete().eq("id", rid); qc.invalidateQueries({ queryKey: ["owner-pay", id] }); };

  return (
    <AppShell title="Owner Payments">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Contract" value={`₹${Number(site?.contract_amount || 0).toLocaleString("en-IN")}`} />
        <Stat label="Received" value={`₹${total.toLocaleString("en-IN")}`} />
        <Stat label="Balance" value={`₹${balance.toLocaleString("en-IN")}`} accent />
      </div>

      <Card className="mt-4 p-4">
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} /></div>
          <div><Label>Amount ₹</Label><Input type="number" value={form.amount} onChange={(e) => setForm({...form, amount: e.target.value})} /></div>
        </div>
        <div className="mt-2"><Label>Notes</Label><Input value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} /></div>
        <Button className="mt-3 w-full" onClick={add}>Record Payment</Button>
      </Card>

      <h2 className="mt-6 mb-2 text-sm font-semibold text-muted-foreground">History</h2>
      <div className="grid gap-2">
        {rows.length === 0 && <Card className="p-4 text-sm text-muted-foreground">No payments yet.</Card>}
        {rows.map((r: any) => (
          <Card key={r.id} className="flex items-center gap-3 p-3">
            <div className="flex-1"><div className="font-medium">{r.date}</div>{r.notes && <div className="text-xs text-muted-foreground">{r.notes}</div>}</div>
            <div className="inline-flex items-center font-semibold"><IndianRupee className="h-3 w-3" />{Number(r.amount).toLocaleString("en-IN")}</div>
            <Button variant="ghost" size="icon" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}

function Stat({ label, value, accent }: any) {
  return <div className={`rounded-lg border p-3 text-center ${accent ? "border-primary bg-primary/5" : "bg-card"}`}><div className="text-[10px] uppercase text-muted-foreground">{label}</div><div className="text-sm font-bold">{value}</div></div>;
}
