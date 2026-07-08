import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useRef } from "react";
import { toast } from "sonner";
import { Upload, Trash2, Camera } from "lucide-react";

export const Route = createFileRoute("/_app/sites/$id/photos")({ component: Photos });

function Photos() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [desc, setDesc] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const [busy, setBusy] = useState(false);

  const { data: photos = [] } = useQuery({
    queryKey: ["photos", id],
    queryFn: async () => {
      const { data } = await supabase.from("progress_photos").select("*").eq("site_id", id).order("date", { ascending: false });
      const rows = data ?? [];
      // Get signed URLs
      const withUrls = await Promise.all(rows.map(async (r: any) => {
        const { data: signed } = await supabase.storage.from("progress-photos").createSignedUrl(r.file_url, 3600);
        return { ...r, signedUrl: signed?.signedUrl };
      }));
      return withUrls;
    },
  });

  const upload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) return toast.error("Pick a photo");
    setBusy(true);
    try {
      const path = `${user!.id}/${id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("progress-photos").upload(path, file);
      if (upErr) throw upErr;
      const { error } = await supabase.from("progress_photos").insert({
        user_id: user!.id, site_id: id, date, description: desc || null, file_url: path,
      });
      if (error) throw error;
      toast.success("Photo uploaded");
      setDesc("");
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["photos", id] });
    } catch (e: any) {
      toast.error(e.message);
    } finally { setBusy(false); }
  };

  const remove = async (p: any) => {
    if (!confirm("Delete photo?")) return;
    await supabase.storage.from("progress-photos").remove([p.file_url]);
    await supabase.from("progress_photos").delete().eq("id", p.id);
    qc.invalidateQueries({ queryKey: ["photos", id] });
  };

  return (
    <AppShell title="Progress Photos">
      <Card className="p-4">
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><Label>Photo</Label><Input ref={fileRef} type="file" accept="image/*" /></div>
        </div>
        <div className="mt-2"><Label>Description</Label><Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Foundation completed" /></div>
        <Button className="mt-3 w-full" onClick={upload} disabled={busy}><Upload className="mr-1 h-4 w-4" />{busy ? "Uploading…" : "Upload"}</Button>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.length === 0 && <Card className="col-span-full p-8 text-center"><Camera className="mx-auto h-12 w-12 text-muted-foreground" /><p className="mt-3 font-semibold">No photos yet</p></Card>}
        {photos.map((p: any) => (
          <Card key={p.id} className="overflow-hidden p-0">
            {p.signedUrl && <img src={p.signedUrl} alt={p.description} className="aspect-square w-full object-cover" />}
            <div className="p-2">
              <div className="text-xs text-muted-foreground">{p.date}</div>
              {p.description && <div className="text-sm">{p.description}</div>}
              <Button size="sm" variant="ghost" onClick={() => remove(p)} className="mt-1 h-7 text-destructive"><Trash2 className="mr-1 h-3 w-3" />Delete</Button>
            </div>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
