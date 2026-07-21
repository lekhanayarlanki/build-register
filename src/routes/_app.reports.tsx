import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Printer, IndianRupee } from "lucide-react";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/_app/reports")({ component: Reports });

function Reports() {
  const [siteId, setSiteId] = useState<string>("all");

  const { data: sites = [] } = useQuery({
    queryKey: ["sites-mini"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sites").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: expenses = [] } = useQuery({
    queryKey: ["exp-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("expenses").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: measurements = [] } = useQuery({
    queryKey: ["meas-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("measurements").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: ownerPay = [] } = useQuery({
    queryKey: ["own-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("owner_payments").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });

  const filt = (arr: any[]) => (siteId === "all" ? arr : arr.filter((r) => r.site_id === siteId));

  const summary = useMemo(() => {
    const exp = filt(expenses).reduce((s, r) => s + Number(r.amount || 0), 0);
    const work = filt(measurements).reduce((s, r) => s + Number(r.amount || 0), 0);
    const own = filt(ownerPay).reduce((s, r) => s + Number(r.amount || 0), 0);
    const contract = siteId === "all"
      ? sites.reduce((s: number, r: any) => s + Number(r.contract_amount || 0), 0)
      : Number(sites.find((s: any) => s.id === siteId)?.contract_amount || 0);
    return { exp, work, own, contract, balance: contract - own };
  }, [siteId, expenses, measurements, ownerPay, sites]);

  return (
    <AppShell title="Reports">
      <div className="mb-3 flex items-center gap-2">
        <Select value={siteId} onValueChange={setSiteId}>
          <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sites</SelectItem>
            {sites.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /></Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Contract" value={summary.contract} />
        <Stat label="Owner paid" value={summary.own} />
        <Stat label="Balance" value={summary.balance} accent />
        <Stat label="Expenses" value={summary.exp} />
        <Stat label="Work done" value={summary.work} />
      </div>

      <Card className="mt-4 p-4">
        <h3 className="font-semibold">Expense breakdown</h3>
        {filt(expenses).length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No expenses.</p> : (
          <table className="mt-2 w-full text-sm">
            <thead><tr className="border-b text-left"><th className="py-1">Date</th><th>Item</th><th>Category</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {filt(expenses).map((r: any) => (
                <tr key={r.id} className="border-b"><td className="py-1">{r.date}</td><td>{r.item}</td><td>{r.category}</td><td className="text-right">₹{Number(r.amount).toLocaleString("en-IN")}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </AppShell>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 text-center ${accent ? "border-primary bg-primary/5" : "bg-card"}`}>
      <div className="text-[10px] uppercase text-muted-foreground">{label}</div>
      <div className="inline-flex items-center text-sm font-bold"><IndianRupee className="h-3 w-3" />{value.toLocaleString("en-IN")}</div>
    </div>
  );
}
