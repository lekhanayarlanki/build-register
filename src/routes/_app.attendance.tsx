import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Calculator, Printer, CheckCircle2, Circle, CircleDot, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SpeakButton, MicButton, LangSelect, parseAttendanceSpeech, speak } from "@/lib/voice";

export const Route = createFileRoute("/_app/attendance")({
  component: Attendance,
  validateSearch: (s: Record<string, unknown>) => ({ site: (s.site as string) || "" }),
});

function daysInMonth(y: number, m: number) {
  return new Date(y, m + 1, 0).getDate();
}
function ymd(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function Attendance() {
  const { user } = useAuth();
  const { site } = Route.useSearch();
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<{ workerId: string; workerName: string; date: string; current?: any } | null>(null);
  const [status, setStatus] = useState<"P" | "A" | "H">("P");
  const [advance, setAdvance] = useState("");
  const [calcWorker, setCalcWorker] = useState<any | null>(null);

  const { data: workers = [] } = useQuery({
    queryKey: ["workers-att", site],
    queryFn: async () => {
      let q = supabase.from("workers").select("id,name,daily_wage").order("name");
      if (site) q = q.eq("site_id", site);
      return (await q).data ?? [];
    },
  });

  const firstDay = ymd(year, month, 1);
  const lastDay = ymd(year, month, daysInMonth(year, month));

  const { data: entries = [] } = useQuery({
    queryKey: ["attendance", year, month],
    queryFn: async () => {
      const { data, error } = await supabase.from("attendance").select("*").gte("date", firstDay).lte("date", lastDay);
      if (error) throw error;
      return data;
    },
  });

  const map = useMemo(() => {
    const m = new Map<string, any>();
    for (const e of entries) m.set(`${e.worker_id}_${e.date}`, e);
    return m;
  }, [entries]);

  const days = daysInMonth(year, month);
  const dayList = Array.from({ length: days }, (_, i) => i + 1);
  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return workers;
    return workers.filter((w: any) => w.name.toLowerCase().includes(q));
  }, [workers, search]);

  const openCell = (workerId: string, workerName: string, day: number) => {
    const date = ymd(year, month, day);
    const cur = map.get(`${workerId}_${date}`);
    setStatus(cur?.status ?? "P");
    setAdvance(cur?.advance ? String(cur.advance) : "");
    setModal({ workerId, workerName, date, current: cur });
  };

  const save = async () => {
    if (!modal) return;
    const payload = {
      user_id: user!.id,
      worker_id: modal.workerId,
      date: modal.date,
      status,
      advance: advance ? Number(advance) : 0,
    };
    const { error } = await supabase.from("attendance").upsert(payload, { onConflict: "worker_id,date" });
    if (error) return toast.error(error.message);
    setModal(null);
    qc.invalidateQueries({ queryKey: ["attendance"] });
  };

  const clearCell = async () => {
    if (!modal?.current) return setModal(null);
    const { error } = await supabase.from("attendance").delete().eq("id", modal.current.id);
    if (error) return toast.error(error.message);
    setModal(null);
    qc.invalidateQueries({ queryKey: ["attendance"] });
  };

  const changeMonth = (d: number) => {
    let m = month + d, y = year;
    if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; }
    setMonth(m); setYear(y);
  };

  // Voice command: apply a parsed command to today, matching a worker by fuzzy name
  const handleVoiceCommand = async (text: string) => {
    const cmd = parseAttendanceSpeech(text);
    if (!cmd.workerHint) {
      // Just filter by what was heard
      setSearch(text);
      return;
    }
    const hint = cmd.workerHint;
    const match = workers.find((w: any) => w.name.toLowerCase().includes(hint));
    if (!match) {
      setSearch(hint);
      toast.error(`No worker matching "${hint}"`);
      return;
    }
    if (!cmd.status && !cmd.advance) {
      setSearch(match.name);
      speak(match.name);
      return;
    }
    const date = new Date().toISOString().slice(0, 10);
    const cur = map.get(`${match.id}_${date}`);
    const payload = {
      user_id: user!.id,
      worker_id: match.id,
      date,
      status: cmd.status ?? cur?.status ?? "P",
      advance: cmd.advance ?? Number(cur?.advance ?? 0),
    };
    const { error } = await supabase.from("attendance").upsert(payload, { onConflict: "worker_id,date" });
    if (error) return toast.error(error.message);
    toast.success(`${match.name}: ${payload.status === "P" ? "Present" : payload.status === "A" ? "Absent" : "Half"}${cmd.advance ? ` · ₹${cmd.advance}` : ""}`);
    qc.invalidateQueries({ queryKey: ["attendance"] });
  };

  return (
    <AppShell title="Attendance">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => changeMonth(-1)}><ChevronLeft /></Button>
          <div className="min-w-[130px] text-center text-sm font-semibold">{new Date(year, month, 1).toLocaleString("en", { month: "long", year: "numeric" })}</div>
          <Button variant="ghost" size="icon" onClick={() => changeMonth(1)}><ChevronRight /></Button>
        </div>
        <LangSelect />
      </div>

      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search worker or speak a command…" className="pl-8" />
        </div>
        <MicButton size="lg" onText={handleVoiceCommand} />
      </div>

      {workers.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">Add workers first to record attendance.</Card>
      ) : (
        <div className="overflow-auto rounded-lg border bg-card">
          <table className="min-w-full text-xs">
            <thead className="sticky top-0 bg-muted/60">
              <tr>
                <th className="sticky left-0 z-10 bg-muted/60 px-2 py-2 text-left">Worker</th>
                <th className="bg-muted/60 px-2 py-2 text-right">Wage/day</th>
                {dayList.map((d) => <th key={d} className="w-9 px-1 py-2 text-center font-medium">{d}</th>)}
                <th className="bg-muted/60 px-2 py-2 text-center">Wage</th>
              </tr>
            </thead>
            <tbody>
              {filteredWorkers.map((w: any) => (
                <tr key={w.id} className="border-t">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-card px-2 py-1">
                    <div className="flex items-center gap-2">
                      <SpeakButton text={w.name} />
                      <span className="font-medium">{w.name}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1 text-right font-semibold">₹{Number(w.daily_wage).toLocaleString("en-IN")}</td>
                  {dayList.map((d) => {
                    const e = map.get(`${w.id}_${ymd(year, month, d)}`);
                    const bg = e?.status === "P" ? "bg-green-100 text-green-900" : e?.status === "A" ? "bg-red-100 text-red-900" : e?.status === "H" ? "bg-amber-100 text-amber-900" : "";
                    return (
                      <td key={d} className="border-l p-0">
                        <button onClick={() => openCell(w.id, w.name, d)} className={`h-10 w-9 text-[11px] leading-tight ${bg} hover:bg-primary/10`}>
                          <div className="font-bold">{e?.status === "P" ? "X" : e?.status === "H" ? "½" : e?.status === "A" ? "A" : ""}</div>
                          {e && e.advance > 0 && <div className="text-[9px] text-muted-foreground">₹{e.advance}</div>}
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-2 py-1 text-center">
                    <Button size="sm" variant="outline" onClick={() => setCalcWorker(w)}>
                      <Calculator className="mr-1 h-3 w-3" />Calculate
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!modal} onOpenChange={(o) => !o && setModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {modal && <SpeakButton text={modal.workerName} />}
              {modal?.workerName} · {modal?.date}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Button size="lg" variant={status === "P" ? "default" : "outline"} onClick={() => setStatus("P")}>X Present</Button>
              <Button size="lg" variant={status === "A" ? "default" : "outline"} onClick={() => setStatus("A")}>A Absent</Button>
              <Button size="lg" variant={status === "H" ? "default" : "outline"} onClick={() => setStatus("H")}>½ Half</Button>
            </div>
            <div>
              <Label>Money taken today (₹)</Label>
              <div className="flex items-center gap-2">
                <Input type="number" value={advance} onChange={(e) => setAdvance(e.target.value)} placeholder="0" />
                <MicButton onText={(t) => { const n = t.match(/\d[\d,]*/); if (n) setAdvance(n[0].replace(/,/g, "")); }} />
              </div>
            </div>
          </div>
          <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
            {modal?.current ? <Button variant="ghost" onClick={clearCell}>Clear</Button> : <span />}
            <Button onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CalculateDialog worker={calcWorker} onClose={() => setCalcWorker(null)} userId={user!.id} />
    </AppShell>
  );
}

function CalculateDialog({ worker, onClose, userId }: { worker: any | null; onClose: () => void; userId: string }) {
  const qc = useQueryClient();
  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const [from, setFrom] = useState(firstOfMonth);
  const [to, setTo] = useState(today.toISOString().slice(0, 10));
  const [paid, setPaid] = useState("");
  const [manualStatus, setManualStatus] = useState<"paid" | "half" | "pending" | "">("");

  const { data: att = [] } = useQuery({
    queryKey: ["calc-att", worker?.id, from, to],
    enabled: !!worker,
    queryFn: async () => (await supabase.from("attendance").select("*").eq("worker_id", worker!.id).gte("date", from).lte("date", to)).data ?? [],
  });

  const { data: history = [], refetch } = useQuery({
    queryKey: ["calc-hist", worker?.id],
    enabled: !!worker,
    queryFn: async () => (await supabase.from("worker_payments").select("*").eq("worker_id", worker!.id).order("created_at", { ascending: false })).data ?? [],
  });

  const summary = useMemo(() => {
    let P = 0, A = 0, H = 0, adv = 0;
    for (const e of att) {
      if (e.status === "P") P++;
      else if (e.status === "A") A++;
      else if (e.status === "H") H++;
      adv += Number(e.advance || 0);
    }
    const wage = Number(worker?.daily_wage || 0);
    const earned = P * wage + H * (wage / 2);
    const balance = earned - adv;
    return { P, A, H, adv, earned, balance, wage };
  }, [att, worker]);

  const savePay = async () => {
    const paidNum = paid ? Number(paid) : 0;
    const status = manualStatus || (paidNum >= summary.balance && paidNum > 0 ? "paid" : paidNum > 0 ? "half" : "pending");
    const { error } = await supabase.from("worker_payments").insert({
      user_id: userId, worker_id: worker!.id, from_date: from, to_date: to,
      earned: summary.earned, advance: summary.adv, paid: paidNum, status,
    });
    if (error) return toast.error(error.message);
    toast.success("Payment saved");
    setPaid(""); setManualStatus("");
    refetch();
    qc.invalidateQueries({ queryKey: ["calc-hist"] });
  };

  if (!worker) return null;
  return (
    <Dialog open={!!worker} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SpeakButton text={worker.name} />
            {worker.name} · Wage calculation
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><Label>From</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><Label>To</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border p-2"><div className="text-[10px] text-muted-foreground">Present</div><div className="text-lg font-bold">{summary.P}</div></div>
            <div className="rounded-lg border p-2"><div className="text-[10px] text-muted-foreground">Half</div><div className="text-lg font-bold">{summary.H}</div></div>
            <div className="rounded-lg border p-2"><div className="text-[10px] text-muted-foreground">Absent</div><div className="text-lg font-bold">{summary.A}</div></div>
          </div>
          <Card className="p-3 text-sm">
            <div className="flex justify-between"><span>Wage / day</span><span>₹{summary.wage.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>Total earned</span><span>₹{summary.earned.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>Advance taken</span><span>₹{summary.adv.toLocaleString("en-IN")}</span></div>
            <div className="mt-2 flex justify-between border-t pt-2 text-base font-bold">
              <span>Balance to pay</span><span>₹{summary.balance.toLocaleString("en-IN")}</span>
            </div>
          </Card>
          <div className="flex items-center gap-2">
            <Input type="number" placeholder={`Pay ₹${Math.max(0, summary.balance)}`} value={paid} onChange={(e) => setPaid(e.target.value)} />
            <MicButton onText={(t) => { const n = t.match(/\d[\d,]*/); if (n) setPaid(n[0].replace(/,/g, "")); }} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button variant={manualStatus === "paid" ? "default" : "outline"} onClick={() => setManualStatus("paid")} className="bg-green-600 text-white hover:bg-green-700">🟢 Paid</Button>
            <Button variant={manualStatus === "half" ? "default" : "outline"} onClick={() => setManualStatus("half")} className="bg-amber-500 text-white hover:bg-amber-600">🟡 Half</Button>
            <Button variant={manualStatus === "pending" ? "default" : "outline"} onClick={() => setManualStatus("pending")} className="bg-red-500 text-white hover:bg-red-600">🔴 Not Paid</Button>
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button variant="outline" onClick={() => window.print()}><Printer className="mr-1 h-4 w-4" />Print / PDF</Button>
          <Button onClick={savePay}>Save payment</Button>
        </DialogFooter>
        {history.length > 0 && (
          <div className="mt-3 border-t pt-3">
            <div className="mb-1 text-xs font-semibold text-muted-foreground">History</div>
            <div className="grid gap-1">
              {history.slice(0, 5).map((h: any) => (
                <div key={h.id} className="flex items-center justify-between rounded-md border p-2 text-xs">
                  <div>{h.from_date} → {h.to_date} · Paid ₹{Number(h.paid).toLocaleString("en-IN")}</div>
                  <StatusPill s={h.status} />
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function StatusPill({ s }: { s: string }) {
  if (s === "paid") return <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] text-green-800"><CheckCircle2 className="h-3 w-3" />Paid</span>;
  if (s === "half") return <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800"><CircleDot className="h-3 w-3" />Half</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] text-red-800"><Circle className="h-3 w-3" />Pending</span>;
}
