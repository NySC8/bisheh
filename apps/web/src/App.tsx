import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./lib/AuthContext";
import { CurrencyProvider } from "./lib/CurrencyContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Sidebar } from "./components/Sidebar";
import Login from "./routes/Login";
import Dashboard from "./routes/Dashboard";
import ChartOfAccounts from "./routes/ChartOfAccounts";
import JournalEntries from "./routes/JournalEntries";
import TrialBalance from "./routes/TrialBalance";
import Settings from "./routes/Settings";
import { AdminGuard } from "./routes/admin/AdminGuard";
import AdminPanel from "./routes/admin/AdminPanel";

function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", gap: 16, padding: 16 }}>
      <Sidebar />
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CurrencyProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <Dashboard />
                  </AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/accounts"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <ChartOfAccounts />
                  </AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/journal"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <JournalEntries />
                  </AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports/trial-balance"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <TrialBalance />
                  </AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <AppShell>
                    <Settings />
                  </AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminGuard>
                    <AppShell>
                      <AdminPanel />
                    </AppShell>
                  </AdminGuard>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </CurrencyProvider>
    </AuthProvider>
  );
}
