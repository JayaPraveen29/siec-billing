import { Navigate, Route, Routes } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Dashboard from "./pages/Dashboard/Dashboard";
import POCreate from "./pages/POCreate/POCreate";
import POSheet from "./pages/PO/POSheet";
import ABSReport from "./pages/ABSReport/ABSReport";
import POWiseReport from "./pages/POWiseReport/POWiseReport";
import POItemWiseReport from "./pages/POItemWiseReport/POItemWiseReport";
import BillWiseReport from "./pages/BillWiseReport/BillWiseReport";
import PendingPayments from "./pages/PendingPayments/PendingPayments";
import PMPendingPayments from "./pages/PMPendingPayments/PMPendingPayments";
import MaterialAdvanceEntry from "./pages/MaterialAdvanceEntry/MaterialAdvanceEntry";
import MaterialAdvanceReport from "./pages/MaterialAdvanceReport/MaterialAdvanceReport";
import AveragePriceReport from "./pages/AveragePriceReport/AveragePriceReport";
import DateWiseReport from "./pages/DateWiseReport/Datewisereport";
import Login from "./pages/Login/Login";
import AwaitingApproval from "./pages/AwaitingApproval/AwaitingApproval";
import Approvals from "./pages/Approvals/Approvals";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import { canApprove } from "./lib/permissions";
import "./App.css";

export default function App() {
  const { user, profile, loading } = useAuth();
  if (loading) return null;

  // Signed out -> Sign in / Sign up
  if (!user) return <Login />;
  // Signed in but not approved (pending / rejected / no record) -> waiting screen
  if (!profile || profile.status !== "approved") return <AwaitingApproval />;

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/po/new" element={<POCreate />} />
          <Route path="/po/:id" element={<POSheet />} />
          <Route path="/material-advance/entry" element={<MaterialAdvanceEntry />} />
          <Route path="/abs" element={<ABSReport />} />
          <Route path="/reports/po-wise" element={<POWiseReport />} />
          <Route path="/reports/po-item-wise" element={<POItemWiseReport />} />
          <Route path="/reports/bill-wise" element={<BillWiseReport />} />
          <Route path="/reports/pending-payments" element={<PendingPayments />} />
          <Route path="/reports/pm-pending-payments" element={<PMPendingPayments />} />
          <Route path="/reports/material-advance" element={<MaterialAdvanceReport />} />
          <Route path="/reports/average-price" element={<AveragePriceReport />} />
          <Route path="/reports/date-wise" element={<DateWiseReport />} />
          <Route
            path="/approvals"
            element={<ProtectedRoute allow={canApprove}><Approvals /></ProtectedRoute>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}