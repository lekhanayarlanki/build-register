import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { IndianRupee, Printer, CheckCircle2, Circle, CircleDot } from "lucide-react";

export const Route = createFileRoute("/_app/payments")({ component: Payments });

function Payments() {
  const { user } = useAuth();
  const [workerId, setWorkerId] = useState<string>("");
  const [from, setFrom] = useState<string>(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0,10); });
  const [to, setTo] = useState<string>(new Date().toISOString().slice(0,10));
  const [paid, setPaid] = useState("");

  const { data: workers = [] } = useQuery({
    queryKey: ["workers-pay"],
    queryFn: async () => {
      const { data, error } = await supabase.from("workers").select("id,name,daily_wage,work_type");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: att = [] } = useQuery({
    queryKey: ["pay-att", workerId, from, to],
    enabled: !!workerId,
    queryFn: async () => {
      const { data, error } = await supabase.from("attendance").select("*").eq("worker_id", workerId).gte("date", from).lte("date", to);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: history = [], refetch: refetchHistory } = useQuery({
    queryKey: ["pay-history", workerId],
    enabled: !!workerId,
    queryFn: async () => {
      const { data, error } = await supabase.from("worker_payments").select("*").eq("worker_id", workerId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const worker = workers.find((w: any) => w.id === workerId);

  const summary = useMemo(() => {
    let P = 0, A = 0, H = 0, adv = 0;
    for (const e of att) {
      if (e.status === "P") P++;
      else if (e.status === "A") A++;
      else if (e.status === "H") H++;
      adv += Number(e.advance || 0);
    }
    const workDays = P + H * 0.5;
    const earned = workDays * Number(worker?.daily_wage || 0);
    const balance = earned - adv;
    return { P, A, H, adv, workDays, earned, balance };
  }, [att, worker]);

  const settle = async () => {
    if (!workerId) return toast.error("Pick a worker");
    const paidNum = paid ? Number(paid) : 0;
    const status = paidNum >= summary.balance ? "paid" : paidNum > 0 ? "half" : "pending";
    const { error } = await supabase.from("worker_payments").insert({
      user_id: user!.id, worker_id: workerId, from_date: from, to_date: to,
      earned: summary.earned, advance: summary.adv, paid: paidNum, status,
    });
    if (error) return toast.error(error.message);
    toast.success("Payment recorded");
    setPaid("");
    refetchHistory();
  };

  return (
    <AppShell title="Payments">
      <Card className="p-4">
        <div className="space-y-3">
          <div>
            <Label>Worker</Label>
            <Select value={workerId} onValueChange={setWorkerId}>
              <SelectTrigger><SelectValue placeholder="Choose worker" /></SelectTrigger>
              <SelectContent>{workers.map((w: any) => <SelectItem key={w.id} value={w.id}>{w.name} · ₹{w.daily_wage}/day</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </div>
        </div>
      </Card>

      {workerId && (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Mini label="Present" value={String(summary.P)} />
            <Mini label="Half" value={String(summary.H)} />
            <Mini label="Absent" value={String(summary.A)} />
          </div>
          <Card className="mt-3 p-4">
            <div className="space-y-1 text-sm">
              <Row label="Work days" val={summary.workDays.toFixed(1)} />
              <Row label="Daily wage" val={`₹${Number(worker?.daily_wage || 0).toLocaleString("en-IN")}`} />
              <Row label="Total earned" val={`₹${summary.earned.toLocaleString("en-IN")}`} />
              <Row label="Advance taken" val={`₹${summary.adv.toLocaleString("en-IN")}`} />
              <div className="border-t pt-2">
                <Row big label="Balance to pay" val={`₹${summary.balance.toLocaleString("en-IN")}`} />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Input type="number" placeholder={`Pay ₹${Math.max(0, summary.balance)}`} value={paid} onChange={(e) => setPaid(e.target.value)} />
              <Button onClick={settle}>Save</Button>
              <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /></Button>
            </div>
          </Card>

          <h2 className="mt-6 mb-2 text-sm font-semibold text-muted-foreground">Payment history</h2>
          <div className="grid gap-2">
            {history.length === 0 && <Card className="p-4 text-sm text-muted-foreground">No previous payments recorded.</Card>}
            {history.map((h: any) => (
              <Card key={h.id} className="flex items-center justify-between p-3">
                <div>
                  <div className="text-sm font-medium">{h.from_date} → {h.to_date}</div>
                  <div className="text-xs text-muted-foreground">Earned ₹{Number(h.earned).toLocaleString("en-IN")} · Adv ₹{Number(h.advance).toLocaleString("en-IN")} · Paid ₹{Number(h.paid).toLocaleString("en-IN")}</div>
                </div>
                <StatusPill s={h.status} />
              </Card>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border bg-card p-3 text-center"><div className="text-xs text-muted-foreground">{label}</div><div className="text-lg font-bold">{value}</div></div>;
}
function Row({ label, val, big }: any) { return <div className={`flex justify-between ${big ? "text-base font-semibold" : ""}`}><span>{label}</span><span className="inline-flex items-center"><IndianRupee className={big ? "h-4 w-4" : "h-3 w-3 opacity-0"} />{val}</span></div>; }
function StatusPill({ s }: { s: string }) {
  if (s === "paid") return <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs text-green-800"><CheckCircle2 className="h-3 w-3" />Paid</span>;
  if (s === "half") return <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800"><CircleDot className="h-3 w-3" />Half paid</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-1 text-xs text-red-800"><Circle className="h-3 w-3" />Pending</span>;
}
