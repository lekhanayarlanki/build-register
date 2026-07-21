import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, FileText, Printer, Trash2, IndianRupee } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/quotations")({ component: Quotations });

type Item = { desc: string; qty: number; rate: number };

function Quotations() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<any | null>(null);
  const [form, setForm] = useState({
    customer_name: "", customer_phone: "", customer_address: "",
    title: "", notes: "",
  });
  const [items, setItems] = useState<Item[]>([{ desc: "", qty: 0, rate: 0 }]);

  const { data: rows = [] } = useQuery({
    queryKey: ["quotations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("quotations").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const total = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);

  const save = async () => {
    if (!form.customer_name) return toast.error("Customer name required");
    const clean = items.filter((i) => i.desc && i.qty && i.rate).map((i) => ({
      desc: i.desc, qty: Number(i.qty), rate: Number(i.rate), amount: Number(i.qty) * Number(i.rate),
    }));
    const { error } = await supabase.from("quotations").insert({
      user_id: user!.id, ...form, items: clean, total,
    });
    if (error) return toast.error(error.message);
    toast.success("Quotation saved");
    setOpen(false);
    setForm({ customer_name: "", customer_phone: "", customer_address: "", title: "", notes: "" });
    setItems([{ desc: "", qty: 0, rate: 0 }]);
    qc.invalidateQueries({ queryKey: ["quotations"] });
  };
  const remove = async (id: string) => {
    if (!confirm("Delete?")) return;
    const { error } = await supabase.from("quotations").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["quotations"] });
  };

  return (
    <AppShell title="Quotations" action={
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />New</Button></DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>New Quotation</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Customer name*</Label><Input value={form.customer_name} onChange={(e) => setForm({...form, customer_name: e.target.value})} /></div>
              <div><Label>Phone</Label><Input value={form.customer_phone} onChange={(e) => setForm({...form, customer_phone: e.target.value})} /></div>
            </div>
            <div><Label>Address</Label><Input value={form.customer_address} onChange={(e) => setForm({...form, customer_address: e.target.value})} /></div>
            <div><Label>Title / Work</Label><Input value={form.title} onChange={(e) => setForm({...form, title: e.target.value})} placeholder="e.g. Interior painting" /></div>

            <div>
              <Label>Items</Label>
              <div className="space-y-2">
                {items.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 gap-1">
                    <Input className="col-span-6" placeholder="Description" value={it.desc} onChange={(e) => { const c = [...items]; c[i].desc = e.target.value; setItems(c); }} />
                    <Input className="col-span-2" type="number" placeholder="Qty" value={it.qty || ""} onChange={(e) => { const c = [...items]; c[i].qty = Number(e.target.value); setItems(c); }} />
                    <Input className="col-span-2" type="number" placeholder="Rate" value={it.rate || ""} onChange={(e) => { const c = [...items]; c[i].rate = Number(e.target.value); setItems(c); }} />
                    <div className="col-span-2 flex items-center justify-end px-2 text-sm font-medium">₹{((it.qty || 0) * (it.rate || 0)).toLocaleString("en-IN")}</div>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => setItems([...items, { desc: "", qty: 0, rate: 0 }])}><Plus className="mr-1 h-3 w-3" />Row</Button>
              </div>
            </div>
            <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} /></div>
            <div className="rounded-md bg-muted p-3 text-right text-lg font-bold">Total: ₹{total.toLocaleString("en-IN")}</div>
          </div>
          <DialogFooter><Button onClick={save}>Save Quotation</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    }>
      {rows.length === 0 ? (
        <Card className="p-8 text-center"><FileText className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-3 font-semibold">No quotations yet</p></Card>
      ) : (
        <div className="grid gap-2">
          {rows.map((q: any) => (
            <Card key={q.id} className="flex items-center gap-3 p-3">
              <button onClick={() => setView(q)} className="flex-1 text-left">
                <div className="font-semibold">{q.customer_name}</div>
                <div className="text-xs text-muted-foreground">{q.title || "Quotation"} · {new Date(q.created_at).toLocaleDateString()}</div>
              </button>
              <div className="inline-flex items-center font-semibold"><IndianRupee className="h-3 w-3" />{Number(q.total).toLocaleString("en-IN")}</div>
              <Button variant="ghost" size="icon" onClick={() => remove(q.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-2xl">
          {view && (
            <div id="print-area">
              <div className="border-b pb-3">
                <div className="text-xl font-bold">QUOTATION</div>
                <div className="text-xs text-muted-foreground">Date: {new Date(view.created_at).toLocaleDateString()}</div>
              </div>
              <div className="mt-3 text-sm">
                <div><b>To:</b> {view.customer_name}</div>
                {view.customer_phone && <div>{view.customer_phone}</div>}
                {view.customer_address && <div>{view.customer_address}</div>}
                {view.title && <div className="mt-2"><b>Work:</b> {view.title}</div>}
              </div>
              <table className="mt-3 w-full text-sm">
                <thead className="border-b bg-muted"><tr><th className="p-2 text-left">Description</th><th className="p-2 text-right">Qty</th><th className="p-2 text-right">Rate</th><th className="p-2 text-right">Amount</th></tr></thead>
                <tbody>
                  {view.items.map((it: any, i: number) => (
                    <tr key={i} className="border-b">
                      <td className="p-2">{it.desc}</td>
                      <td className="p-2 text-right">{it.qty}</td>
                      <td className="p-2 text-right">₹{it.rate}</td>
                      <td className="p-2 text-right">₹{Number(it.amount).toLocaleString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={3} className="p-2 text-right font-bold">Total</td><td className="p-2 text-right font-bold">₹{Number(view.total).toLocaleString("en-IN")}</td></tr></tfoot>
              </table>
              {view.notes && <div className="mt-3 text-sm"><b>Notes:</b> {view.notes}</div>}
            </div>
          )}
          <DialogFooter><Button onClick={() => window.print()}><Printer className="mr-1 h-4 w-4" />Print / Save PDF</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
