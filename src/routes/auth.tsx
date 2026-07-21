import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, usernameToEmail } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  validateSearch: (s: Record<string, unknown>) => ({
    mode: s.mode === "signup" ? "signup" : "signin",
  }),
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const { session, profile, isAdmin, loading, refresh } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"user" | "admin">("user");
  const [isSignup, setIsSignup] = useState(mode === "signup");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ username: "", name: "", phone: "", email: "", password: "" });

  if (loading) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;
  if (session && isAdmin) return <Navigate to="/admin" />;
  if (session && profile?.status === "approved") return <Navigate to="/dashboard" />;
  if (session) return <Navigate to="/pending" />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (tab === "user" && isSignup) {
        if (!form.username || !form.password || !form.name) {
          toast.error("Fill username, name and password");
          return;
        }
        const email = usernameToEmail(form.username);
        const { error } = await supabase.auth.signUp({
          email,
          password: form.password,
          options: {
            data: { name: form.name, phone: form.phone, username: form.username.toLowerCase() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        toast.success("Account created. Waiting for admin approval.");
        await refresh();
        navigate({ to: "/pending" });
      } else {
        if (!form.username || !form.password) {
          toast.error("Enter username and password");
          return;
        }
        const email = usernameToEmail(form.username);
        const { error } = await supabase.auth.signInWithPassword({ email, password: form.password });
        if (error) throw error;

        if (tab === "admin") {
          // Verify admin role
          const { data: userData } = await supabase.auth.getUser();
          const uid = userData.user?.id;
          const { data: roles, error: roleError } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", uid!);
          if (roleError) throw roleError;
          const admin = !!roles?.some((r) => r.role === "admin");
          if (!admin) {
            await supabase.auth.signOut();
            toast.error("This account is not an admin");
            return;
          }
          await refresh();
          toast.success("Welcome, admin");
          navigate({ to: "/admin" });
        } else {
          await refresh();
          toast.success("Welcome back");
          navigate({ to: "/dashboard" });
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (t: "user" | "admin") => {
    setTab(t);
    setIsSignup(false);
    setForm({ username: "", name: "", phone: "", email: "", password: "" });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <Card className="w-full max-w-md p-6">
        <div className="mb-6 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary text-primary-foreground text-xl font-bold">B</div>
          <h1 className="mt-3 text-2xl font-bold">BuildTrack</h1>
          <p className="text-sm text-muted-foreground">
            {tab === "admin"
              ? "Admin sign in"
              : isSignup
                ? "Create your account"
                : "Sign in to continue"}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => switchTab("user")}
            className={`h-9 rounded-md text-sm font-medium transition ${tab === "user" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
          >
            User Login
          </button>
          <button
            type="button"
            onClick={() => switchTab("admin")}
            className={`h-9 rounded-md text-sm font-medium transition ${tab === "admin" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
          >
            Admin Login
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label>Username</Label>
            <Input
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder={tab === "admin" ? "admin username" : "e.g. ramesh"}
            />
          </div>
          {tab === "user" && isSignup && (
            <>
              <div>
                <Label>Full name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </>
          )}
          <div>
            <Label>Password</Label>
            <Input
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <Button className="w-full h-11" type="submit" disabled={busy}>
            {busy ? "Please wait…" : tab === "admin" ? "Sign in as admin" : isSignup ? "Create account" : "Sign in"}
          </Button>
        </form>

        {tab === "user" && (
          <div className="mt-4 text-center text-sm">
            {isSignup ? (
              <button onClick={() => setIsSignup(false)} className="text-primary hover:underline">
                Already have an account? Sign in
              </button>
            ) : (
              <button onClick={() => setIsSignup(true)} className="text-primary hover:underline">
                New here? Create account
              </button>
            )}
          </div>
        )}
        {tab === "admin" && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Only authorized admin accounts can sign in here.
          </p>
        )}
        <div className="mt-2 text-center">
          <Link to="/" className="text-xs text-muted-foreground hover:underline">← Back home</Link>
        </div>
      </Card>
    </div>
  );
}

