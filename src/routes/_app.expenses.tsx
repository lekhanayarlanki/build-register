import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Receipt, Trash2, IndianRupee } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { MicButton } from "@/lib/voice";


export const Route = createFileRoute("/_app/expenses")({
  component: Expenses,
  validateSearch: (s: Record<string, unknown>) => ({ site: (s.site as string) || "" }),
});

function Expenses() {
  const { user } = useAuth();
  const { site } = Route.useSearch();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ item: "", category: "Material", quantity: "", unit: "", amount: "", date: new Date().toISOString().slice(0,10), site_id: site || "", notes: "" });

  const { data: sites = [] } = useQuery({ queryKey: ["sites-mini"], queryFn: async () => {
    const { data, error } = await supabase.from("sites").select("id,name");
    if (error) throw error;
    return data ?? [];
  } });

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["expenses", site],
    queryFn: async () => {
      let q = supabase.from("expenses").select("*, sites(name)").order("date", { ascending: false });
      if (site) q = q.eq("site_id", site);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const total = useMemo(() => rows.reduce((s: number, r: any) => s + Number(r.amount || 0), 0), [rows]);

  const add = async () => {
    if (!form.item || !form.amount) return toast.error("Item and amount required");
    const { error } = await supabase.from("expenses").insert({
      user_id: user!.id,
      site_id: form.site_id || null,
      date: form.date,
      item: form.item,
      category: form.category,
      quantity: form.quantity ? Number(form.quantity) : null,
      unit: form.unit || null,
      amount: Number(form.amount),
      notes: form.notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Expense added");
    setForm({ item: "", category: "Material", quantity: "", unit: "", amount: "", date: new Date().toISOString().slice(0,10), site_id: site || "", notes: "" });
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["expenses"] });
  };
  const remove = async (id: string) => {
    if (!confirm("Delete?")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["expenses"] });
  };

  return (
    <AppShell title="Expenses" action={
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />Add</Button></DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} /></div>
              <div>
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({...form, category: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{["Material","Labour","Transport","Tools","Food","Other"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Item* — speak like "cement 20 bags 8000 rupees"</Label>
              <div className="flex items-center gap-2">
                <Input value={form.item} onChange={(e) => setForm({...form, item: e.target.value})} placeholder="e.g. Cement" />
                <MicButton onText={(t) => {
                  const amt = t.match(/(\d[\d,]*)\s*(?:rupees|rupee|rs|₹)/i);
                  const qty = t.match(/(\d+)\s*(bags?|kg|kilo|kilos|load|loads|tons?|pieces?|nos?)/i);
                  const clean = t
                    .replace(/(\d[\d,]*)\s*(?:rupees|rupee|rs|₹)/ig, "")
                    .replace(/(\d+)\s*(bags?|kg|kilo|kilos|load|loads|tons?|pieces?|nos?)/ig, "")
                    .replace(/\b(add|expense|for)\b/ig, "")
                    .replace(/\s+/g, " ").trim();
                  setForm((f) => ({
                    ...f,
                    item: clean || f.item,
                    quantity: qty ? qty[1] : f.quantity,
                    unit: qty ? qty[2] : f.unit,
                    amount: amt ? amt[1].replace(/,/g, "") : f.amount,
                  }));
                }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div><Label>Quantity</Label><Input type="number" value={form.quantity} onChange={(e) => setForm({...form, quantity: e.target.value})} /></div>
              <div><Label>Unit</Label><Input value={form.unit} onChange={(e) => setForm({...form, unit: e.target.value})} placeholder="bags / kg / load" /></div>
            </div>
            <div><Label>Amount ₹*</Label><Input type="number" value={form.amount} onChange={(e) => setForm({...form, amount: e.target.value})} /></div>
            <div>
              <Label>Site</Label>
              <Select value={form.site_id} onValueChange={(v) => setForm({...form, site_id: v})}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>{sites.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter><Button onClick={add}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    }>
      <Card className="mb-3 flex items-center justify-between p-4">
        <span className="text-sm text-muted-foreground">Total expenses</span>
        <span className="inline-flex items-center text-lg font-bold"><IndianRupee className="h-4 w-4" />{total.toLocaleString("en-IN")}</span>
      </Card>

      {isLoading ? <div>Loading…</div> : rows.length === 0 ? (
        <Card className="p-8 text-center"><Receipt className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-3 font-semibold">No expenses yet</p></Card>
      ) : (
        <div className="grid gap-2">
          {rows.map((r: any) => (
            <Card key={r.id} className="flex items-center gap-3 p-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{r.item}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px]">{r.category}</span>
                </div>
                <div className="text-xs text-muted-foreground">{r.date} · {r.quantity ? `${r.quantity} ${r.unit ?? ""}` : ""} {r.sites?.name ? `· ${r.sites.name}` : ""}</div>
              </div>
              <div className="inline-flex items-center font-semibold"><IndianRupee className="h-3 w-3" />{Number(r.amount).toLocaleString("en-IN")}</div>
              <Button size="icon" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
