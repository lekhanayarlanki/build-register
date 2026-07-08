import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, LogOut } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

export function AppShell({
  title,
  back = true,
  action,
  children,
}: {
  title: string;
  back?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { signOut, profile } = useAuth();
  const router = useRouter();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          {back ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.history.back()}
              aria-label="Back"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
          ) : null}
          <Link to="/" className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground font-bold">
              B
            </div>
          </Link>
          <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
          {action}
          <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" title={profile?.name}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-4 pb-24">{children}</main>
    </div>
  );
}
