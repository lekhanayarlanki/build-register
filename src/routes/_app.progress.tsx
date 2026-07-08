import { createFileRoute, Navigate } from "@tanstack/react-router";

// Stubs for menu targets that redirect to the flat list pages
export const Route = createFileRoute("/_app/progress")({
  component: () => <Navigate to="/sites" />,
});
