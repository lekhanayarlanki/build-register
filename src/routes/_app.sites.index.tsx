import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, HardHat, Calendar, MapPin, IndianRupee } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/sites/")({ component: Sites });

function Sites() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", location: "", owner_name: "", owner_phone: "", contract_amount: "", start_date: "" });

  const { data: sites = [], isLoading } = useQuery({
    queryKey: ["sites"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sites").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = async () => {
    if (!form.name.trim()) { toast.error("Site name is required"); return; }
    const { error } = await supabase.from("sites").insert({
      user_id: user!.id,
      name: form.name.trim(),
      location: form.location || null,
      owner_name: form.owner_name || null,
      owner_phone: form.owner_phone || null,
      contract_amount: form.contract_amount ? Number(form.contract_amount) : 0,
      start_date: form.start_date || null,
    });
    if (error) return toast.error(error.message);
    toast.success("Site added");
    setForm({ name: "", location: "", owner_name: "", owner_phone: "", contract_amount: "", start_date: "" });
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["sites"] });
  };

  return (
    <AppShell
      title="Sites"
      action={
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Site</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Site name*</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
              <div><Label>Owner name</Label><Input value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} /></div>
              <div><Label>Owner phone</Label><Input value={form.owner_phone} onChange={(e) => setForm({ ...form, owner_phone: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Contract ₹</Label><Input type="number" value={form.contract_amount} onChange={(e) => setForm({ ...form, contract_amount: e.target.value })} /></div>
                <div><Label>Start date</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
              </div>
            </div>
            <DialogFooter><Button onClick={create}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      }
    >
      {isLoading ? <div className="text-muted-foreground">Loading…</div> :
        sites.length === 0 ? (
          <Card className="p-8 text-center">
            <HardHat className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-3 font-semibold">No sites yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">Add your first construction site to get started.</p>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {sites.map((s: any) => (
              <Link key={s.id} to="/sites/$id" params={{ id: s.id }}>
                <Card className="p-4 transition hover:border-primary">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold">{s.name}</div>
                      {s.location && <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{s.location}</div>}
                    </div>
                    <HardHat className="h-5 w-5 text-primary" />
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                    {s.contract_amount > 0 && <span className="inline-flex items-center gap-1"><IndianRupee className="h-3 w-3" />{Number(s.contract_amount).toLocaleString("en-IN")}</span>}
                    {s.start_date && <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(s.start_date).toLocaleDateString()}</span>}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
    </AppShell>
  );
}
