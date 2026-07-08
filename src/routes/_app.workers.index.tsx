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
import { Plus, Users, Volume2, IndianRupee, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/workers/")({
  component: Workers,
  validateSearch: (s: Record<string, unknown>) => ({ site: (s.site as string) || "" }),
});

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

const WORK_TYPES = ["Mason", "Helper", "Painter", "Electrician", "Plumber", "Carpenter", "Tiles", "Steel", "Other"];

function Workers() {
  const { user } = useAuth();
  const { site } = Route.useSearch();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", work_type: "Mason", daily_wage: "", site_id: site || "" });

  const { data: sites = [] } = useQuery({
    queryKey: ["sites-mini"],
    queryFn: async () => (await supabase.from("sites").select("id,name")).data ?? [],
  });

  const { data: workers = [], isLoading } = useQuery({
    queryKey: ["workers", site],
    queryFn: async () => {
      let q = supabase.from("workers").select("*, sites(name)").order("created_at", { ascending: false });
      if (site) q = q.eq("site_id", site);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const add = async () => {
    if (!form.name.trim() || !form.daily_wage) return toast.error("Name and daily wage required");
    const { error } = await supabase.from("workers").insert({
      user_id: user!.id,
      site_id: form.site_id || null,
      name: form.name.trim(),
      phone: form.phone || null,
      work_type: form.work_type,
      daily_wage: Number(form.daily_wage),
    });
    if (error) return toast.error(error.message);
    toast.success("Worker added");
    setForm({ name: "", phone: "", work_type: "Mason", daily_wage: "", site_id: site || "" });
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["workers"] });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this worker and all their records?")) return;
    const { error } = await supabase.from("workers").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["workers"] });
  };

  return (
    <AppShell
      title="Workers"
      action={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="mr-1 h-4 w-4" />Add</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Worker</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name*</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div>
                <Label>Work type</Label>
                <Select value={form.work_type} onValueChange={(v) => setForm({ ...form, work_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{WORK_TYPES.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Daily wage ₹*</Label><Input type="number" value={form.daily_wage} onChange={(e) => setForm({ ...form, daily_wage: e.target.value })} /></div>
              <div>
                <Label>Site</Label>
                <Select value={form.site_id} onValueChange={(v) => setForm({ ...form, site_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select site (optional)" /></SelectTrigger>
                  <SelectContent>{sites.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter><Button onClick={add}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      }
    >
      {isLoading ? <div>Loading…</div> :
        workers.length === 0 ? (
          <Card className="p-8 text-center">
            <Users className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="mt-3 font-semibold">No workers yet</p>
            <p className="text-sm text-muted-foreground">Add workers to track attendance and wages.</p>
          </Card>
        ) : (
          <div className="grid gap-2">
            {workers.map((w: any) => (
              <Card key={w.id} className="flex items-center gap-3 p-3">
                <button onClick={() => speak(w.name)} className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary" aria-label="Say name">
                  <Volume2 className="h-5 w-5" />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{w.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{w.work_type}{w.sites?.name ? ` · ${w.sites.name}` : ""}{w.phone ? ` · ${w.phone}` : ""}</div>
                </div>
                <div className="text-right">
                  <div className="inline-flex items-center text-sm font-semibold"><IndianRupee className="h-3 w-3" />{Number(w.daily_wage).toLocaleString("en-IN")}</div>
                  <div className="text-[10px] text-muted-foreground">/ day</div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => remove(w.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </Card>
            ))}
          </div>
        )}
    </AppShell>
  );
}
