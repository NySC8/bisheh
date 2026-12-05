import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext";
import { AppShell } from "./AppShell";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="empty">در حال بارگذاری...</div>;
  if (!session) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}
