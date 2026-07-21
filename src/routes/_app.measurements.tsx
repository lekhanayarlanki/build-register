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
import { Plus, Ruler, Trash2, IndianRupee } from "lucide-react";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { MicButton } from "@/lib/voice";


export const Route = createFileRoute("/_app/measurements")({
  component: Measurements,
  validateSearch: (s: Record<string, unknown>) => ({ site: (s.site as string) || "" }),
});

const UNITS = ["SFT", "CFT", "RFT", "Meter", "Count"];

function calcQuantity(unit: string, l: number, w: number, h: number) {
  if (unit === "SFT") return l * w;
  if (unit === "CFT") return l * w * h;
  if (unit === "RFT") return l;
  if (unit === "Meter") return l;
  return 0;
}

function Measurements() {
  const { user } = useAuth();
  const { site } = Route.useSearch();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    work_name: "", location: "", length: "", width: "", height: "",
    quantity: "", unit: "SFT", rate: "", notes: "",
    date: new Date().toISOString().slice(0,10), site_id: site || "",
  });

  const { data: sites = [] } = useQuery({ queryKey: ["sites-mini"], queryFn: async () => {
    const { data, error } = await supabase.from("sites").select("id,name");
    if (error) throw error;
    return data ?? [];
  } });

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["measurements", site],
    queryFn: async () => {
      let q = supabase.from("measurements").select("*, sites(name)").order("date", { ascending: false });
      if (site) q = q.eq("site_id", site);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const computedQty = useMemo(() => {
    const l = Number(form.length || 0), w = Number(form.width || 0), h = Number(form.height || 0);
    const q = form.quantity ? Number(form.quantity) : calcQuantity(form.unit, l, w, h);
    return q;
  }, [form]);

  const computedAmt = useMemo(() => computedQty * Number(form.rate || 0), [computedQty, form.rate]);

  const add = async () => {
    if (!form.work_name) return toast.error("Work name required");
    const { error } = await supabase.from("measurements").insert({
      user_id: user!.id,
      site_id: form.site_id || null,
      date: form.date,
      work_name: form.work_name,
      location: form.location || null,
      length: form.length ? Number(form.length) : null,
      width: form.width ? Number(form.width) : null,
      height: form.height ? Number(form.height) : null,
      quantity: computedQty || null,
      unit: form.unit,
      rate: form.rate ? Number(form.rate) : null,
      amount: computedAmt || null,
      notes: form.notes || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Measurement saved");
    setOpen(false);
    setForm({ work_name: "", location: "", length: "", width: "", height: "", quantity: "", unit: "SFT", rate: "", notes: "", date: new Date().toISOString().slice(0,10), site_id: site || "" });
    qc.invalidateQueries({ queryKey: ["measurements"] });
  };
  const remove = async (id: string) => {
    if (!confirm("Delete?")) return;
    const { error } = await supabase.from("measurements").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["measurements"] });
  };

  return (
    <AppShell title="Measurements" action={
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />Add</Button></DialogTrigger>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Measurement</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({...form, date: e.target.value})} /></div>
              <div>
                <Label>Unit</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({...form, unit: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div><Label>Work name*</Label><div className="flex items-center gap-2"><Input value={form.work_name} onChange={(e) => setForm({...form, work_name: e.target.value})} placeholder="e.g. Tiles, Acid cleaning" /><MicButton onText={(t) => setForm((f) => ({ ...f, work_name: t }))} /></div></div>
            <div><Label>Location</Label><div className="flex items-center gap-2"><Input value={form.location} onChange={(e) => setForm({...form, location: e.target.value})} placeholder="e.g. First floor bedroom" /><MicButton onText={(t) => setForm((f) => ({ ...f, location: t }))} /></div></div>

            <div className="grid grid-cols-3 gap-2">
              <div><Label>Length</Label><Input type="number" value={form.length} onChange={(e) => setForm({...form, length: e.target.value})} /></div>
              <div><Label>Width</Label><Input type="number" value={form.width} onChange={(e) => setForm({...form, width: e.target.value})} /></div>
              <div><Label>Height</Label><Input type="number" value={form.height} onChange={(e) => setForm({...form, height: e.target.value})} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Quantity (auto)</Label><Input type="number" value={form.quantity} onChange={(e) => setForm({...form, quantity: e.target.value})} placeholder={String(computedQty || "")} /></div>
              <div><Label>Rate ₹ / unit</Label><Input type="number" value={form.rate} onChange={(e) => setForm({...form, rate: e.target.value})} /></div>
            </div>
            <div className="rounded-md bg-muted p-3 text-sm">
              <div>Quantity: <b>{computedQty.toFixed(2)} {form.unit}</b></div>
              {form.rate && <div>Amount: <b>₹{computedAmt.toLocaleString("en-IN")}</b></div>}
            </div>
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
      {isLoading ? <div>Loading…</div> : rows.length === 0 ? (
        <Card className="p-8 text-center"><Ruler className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-3 font-semibold">No measurements yet</p></Card>
      ) : (
        <div className="grid gap-2">
          {rows.map((r: any) => (
            <Card key={r.id} className="p-3">
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <div className="font-semibold">{r.work_name}</div>
                  <div className="text-xs text-muted-foreground">{r.date}{r.location ? ` · ${r.location}` : ""}{r.sites?.name ? ` · ${r.sites.name}` : ""}</div>
                  <div className="mt-1 text-sm">
                    {r.length && `${r.length}`}{r.width ? ` × ${r.width}` : ""}{r.height ? ` × ${r.height}` : ""} → <b>{Number(r.quantity || 0).toFixed(2)} {r.unit}</b>
                    {r.rate ? ` @ ₹${r.rate}` : ""}
                  </div>
                </div>
                <div className="text-right">
                  {r.amount ? <div className="inline-flex items-center font-semibold"><IndianRupee className="h-3 w-3" />{Number(r.amount).toLocaleString("en-IN")}</div> : null}
                  <Button size="icon" variant="ghost" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
