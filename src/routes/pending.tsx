import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Clock } from "lucide-react";

export const Route = createFileRoute("/pending")({ component: Pending });

function Pending() {
  const { session, profile, loading, signOut, refresh } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>;
  if (!session) return <Navigate to="/auth" />;
  if (profile?.status === "approved") return <Navigate to="/dashboard" />;

  const msg =
    profile?.status === "blocked" ? "Your account has been blocked. Please contact the admin."
    : profile?.status === "rejected" ? "Your account was rejected by the admin."
    : "Your account is waiting for admin approval.";

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <Card className="w-full max-w-md p-8 text-center">
        <Clock className="mx-auto h-12 w-12 text-primary" />
        <h1 className="mt-4 text-xl font-bold">Almost there</h1>
        <p className="mt-2 text-muted-foreground">{msg}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" onClick={refresh}>Refresh</Button>
          <Button variant="ghost" onClick={signOut}>Sign out</Button>
        </div>
      </Card>
    </div>
  );
}
