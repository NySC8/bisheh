import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./lib/AuthContext";
import { CurrencyProvider } from "./lib/CurrencyContext";
import { UpdateProvider } from "./lib/update-context";
import { ToastProvider } from "./lib/toast";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { LockGate } from "./components/LockGate";
import Login from "./routes/Login";
import Dashboard from "./routes/Dashboard";
import ContractsHub from "./routes/ContractsHub";
import RentForm from "./routes/RentForm";
import RentDetail from "./routes/RentDetail";
import DebtForm from "./routes/DebtForm";
import DebtDetail from "./routes/DebtDetail";
import DocumentsList from "./routes/DocumentsList";
import DocumentNew from "./routes/DocumentNew";
import DocumentDetail from "./routes/DocumentDetail";
import ReportsHub from "./routes/ReportsHub";
import ChartOfAccounts from "./routes/ChartOfAccounts";
import JournalEntries from "./routes/JournalEntries";
import TrialBalance from "./routes/TrialBalance";
import Settings from "./routes/Settings";
import More from "./routes/More";
import { AdminGuard } from "./routes/admin/AdminGuard";
import AdminPanel from "./routes/admin/AdminPanel";

const P = ({ children }: { children: React.ReactNode }) => <ProtectedRoute>{children}</ProtectedRoute>;

// HashRouter: روی اندروید (Capacitor)، ویندوز (Tauri) و وب بدون نیاز به تنظیم سرور کار می‌کند
export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CurrencyProvider>
          <UpdateProvider>
            <LockGate>
              <HashRouter>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/" element={<P><Dashboard /></P>} />
                  <Route path="/contracts" element={<P><ContractsHub /></P>} />
                  <Route path="/rent" element={<Navigate to="/contracts" replace />} />
                  <Route path="/rent/new" element={<P><RentForm /></P>} />
                  <Route path="/rent/:id" element={<P><RentDetail /></P>} />
                  <Route path="/rent/:id/edit" element={<P><RentForm /></P>} />
                  <Route path="/debts/new" element={<P><DebtForm /></P>} />
                  <Route path="/debts/:id" element={<P><DebtDetail /></P>} />
                  <Route path="/debts/:id/edit" element={<P><DebtForm /></P>} />
                  <Route path="/documents" element={<P><DocumentsList /></P>} />
                  <Route path="/documents/new" element={<P><DocumentNew /></P>} />
                  <Route path="/documents/:id" element={<P><DocumentDetail /></P>} />
                  <Route path="/reports" element={<P><ReportsHub /></P>} />
                  <Route path="/journal" element={<P><JournalEntries /></P>} />
                  <Route path="/reports/trial-balance" element={<P><TrialBalance /></P>} />
                  <Route path="/accounts" element={<P><ChartOfAccounts /></P>} />
                  <Route path="/settings" element={<P><Settings /></P>} />
                  <Route path="/more" element={<P><More /></P>} />
                  <Route path="/admin" element={<P><AdminGuard><AdminPanel /></AdminGuard></P>} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </HashRouter>
            </LockGate>
          </UpdateProvider>
        </CurrencyProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
