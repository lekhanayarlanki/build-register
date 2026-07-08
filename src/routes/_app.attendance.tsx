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
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/attendance")({ component: Attendance });

function daysInMonth(y: number, m: number) {
  return new Date(y, m + 1, 0).getDate();
}
function ymd(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function Attendance() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [modal, setModal] = useState<{ workerId: string; workerName: string; date: string; current?: any } | null>(null);
  const [status, setStatus] = useState<"P" | "A" | "H">("P");
  const [advance, setAdvance] = useState("");

  const { data: workers = [] } = useQuery({
    queryKey: ["workers-att"],
    queryFn: async () => (await supabase.from("workers").select("id,name,daily_wage").order("name")).data ?? [],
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

  return (
    <AppShell title="Attendance">
      <div className="mb-3 flex items-center justify-between rounded-lg border bg-card p-2">
        <Button variant="ghost" size="icon" onClick={() => changeMonth(-1)}><ChevronLeft /></Button>
        <div className="text-sm font-semibold">{new Date(year, month, 1).toLocaleString("en", { month: "long", year: "numeric" })}</div>
        <Button variant="ghost" size="icon" onClick={() => changeMonth(1)}><ChevronRight /></Button>
      </div>

      {workers.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">Add workers first to record attendance.</Card>
      ) : (
        <div className="overflow-auto rounded-lg border bg-card">
          <table className="min-w-full text-xs">
            <thead className="sticky top-0 bg-muted/60">
              <tr>
                <th className="sticky left-0 z-10 bg-muted/60 px-2 py-2 text-left">Worker</th>
                {dayList.map((d) => <th key={d} className="w-9 px-1 py-2 text-center font-medium">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {workers.map((w: any) => (
                <tr key={w.id} className="border-t">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-card px-2 py-1 font-medium">{w.name}</td>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!modal} onOpenChange={(o) => !o && setModal(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{modal?.workerName} · {modal?.date}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Button variant={status === "P" ? "default" : "outline"} onClick={() => setStatus("P")}>X Present</Button>
              <Button variant={status === "A" ? "default" : "outline"} onClick={() => setStatus("A")}>A Absent</Button>
              <Button variant={status === "H" ? "default" : "outline"} onClick={() => setStatus("H")}>½ Half</Button>
            </div>
            {status !== "A" && (
              <div>
                <Label>Money taken today (₹)</Label>
                <Input type="number" value={advance} onChange={(e) => setAdvance(e.target.value)} placeholder="0" />
              </div>
            )}
          </div>
          <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
            {modal?.current ? <Button variant="ghost" onClick={clearCell}>Clear</Button> : <span />}
            <Button onClick={save}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
