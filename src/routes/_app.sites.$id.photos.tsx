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
import { useState, useRef } from "react";
import { toast } from "sonner";
import { Upload, Trash2, Camera, Pencil } from "lucide-react";
import { SpeakButton } from "@/lib/voice";

export const Route = createFileRoute("/_app/sites/$id/photos")({ component: Photos });

function Photos() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const { data: photos = [] } = useQuery({
    queryKey: ["photos", id],
    queryFn: async () => {
      const { data } = await supabase.from("progress_photos").select("*").eq("site_id", id).order("date", { ascending: false });
      const rows = data ?? [];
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
    if (!title.trim()) return toast.error("Title required");
    setBusy(true);
    try {
      const path = `${user!.id}/${id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("progress-photos").upload(path, file);
      if (upErr) throw upErr;
      const { error } = await supabase.from("progress_photos").insert({
        user_id: user!.id, site_id: id, date, title, description: desc || null, file_url: path,
      } as any);
      if (error) throw error;
      toast.success("Progress added");
      setTitle(""); setDesc("");
      if (fileRef.current) fileRef.current.value = "";
      qc.invalidateQueries({ queryKey: ["photos", id] });
    } catch (e: any) {
      toast.error(e.message);
    } finally { setBusy(false); }
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { error } = await supabase.from("progress_photos").update({
      date: editing.date,
      title: editing.title,
      description: editing.description || null,
    } as any).eq("id", editing.id);
    if (error) return toast.error(error.message);
    toast.success("Updated");
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["photos", id] });
  };

  const remove = async (p: any) => {
    if (!confirm("Delete progress?")) return;
    if (p.file_url) await supabase.storage.from("progress-photos").remove([p.file_url]);
    const { error } = await supabase.from("progress_photos").delete().eq("id", p.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    qc.invalidateQueries({ queryKey: ["photos", id] });
  };

  return (
    <AppShell title="Progress Photos">
      <Card className="p-4">
        <div className="mb-2 flex items-center gap-2">
          <div className="font-semibold">Add Progress</div>
          <SpeakButton text="Add Progress" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex items-center gap-1"><Label>Date</Label><SpeakButton text="Date" /></div>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <div className="flex items-center gap-1"><Label>Upload Photo</Label><SpeakButton text="Upload Photo" /></div>
            <Input ref={fileRef} type="file" accept="image/*" />
          </div>
        </div>
        <div className="mt-2">
          <div className="flex items-center gap-1"><Label>Progress Title</Label><SpeakButton text="Progress Title" /></div>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. First floor completed" />
        </div>
        <div className="mt-2">
          <div className="flex items-center gap-1"><Label>Description</Label><SpeakButton text="Description" /></div>
          <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. Concrete work finished today" />
        </div>
        <Button className="mt-3 w-full" onClick={upload} disabled={busy}>
          <Upload className="mr-1 h-4 w-4" />{busy ? "Uploading…" : "Add Progress"}
        </Button>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {photos.length === 0 && (
          <Card className="col-span-full p-8 text-center">
            <Camera className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="mt-3 font-semibold">No progress yet</p>
          </Card>
        )}
        {photos.map((p: any) => (
          <Card key={p.id} className="overflow-hidden p-0">
            {p.signedUrl && <img src={p.signedUrl} alt={p.title || p.description || "progress"} className="aspect-square w-full object-cover" />}
            <div className="p-2">
              <div className="text-xs text-muted-foreground">{p.date}</div>
              {p.title && <div className="text-sm font-semibold">{p.title}</div>}
              {p.description && <div className="text-xs text-muted-foreground">{p.description}</div>}
              <div className="mt-1 flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing({ ...p })} className="h-7"><Pencil className="mr-1 h-3 w-3" />Edit</Button>
                <Button size="sm" variant="ghost" onClick={() => remove(p)} className="h-7 text-destructive"><Trash2 className="mr-1 h-3 w-3" />Delete</Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Progress</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <div><Label>Date</Label><Input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} /></div>
              <div><Label>Title</Label><Input value={editing.title ?? ""} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></div>
              <div><Label>Description</Label><Input value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
