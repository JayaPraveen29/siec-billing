import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutGrid,
  FileSpreadsheet,
  FilePlus2,
  FileStack,
  ClipboardList,
  CalendarRange,
  Receipt,
  Hourglass,
  Landmark,
  ListTree,
  Scale,
  Banknote,
  ChevronDown,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { canApprove, roleLabel } from "../lib/permissions";
import "./Sidebar.css";

// Single-person icon drawn inline (no dependency on the lucide version).
function PersonIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

const REPORT_PATHS = [
  "/abs",
  "/reports/po-wise",
  "/reports/po-item-wise",
  "/reports/bill-wise",
  "/reports/pending-payments",
  "/reports/pm-pending-payments",
  "/reports/material-advance",
  "/reports/average-price",
  "/reports/date-wise",
];

export default function Sidebar() {
  const location = useLocation();
  const { profile, logout } = useAuth();
  const reportsActiveByRoute = REPORT_PATHS.some((p) =>
    location.pathname.startsWith(p)
  );
  const [reportsOpen, setReportsOpen] = useState(reportsActiveByRoute);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <svg width="22" height="22" viewBox="0 0 32 32" className="sidebar-brand-icon">
            <path d="M4 8H28V12H18V20H28V24H4V20H14V12H4Z" fill="currentColor" />
          </svg>
          <span className="sidebar-title">PO DATA</span>
        </div>
        <div className="sidebar-subtitle">PO &amp; Billing System</div>
      </div>

      <nav className="sidebar-nav">
        <div
          className={`sidebar-primary${reportsOpen ? " collapsed" : ""}`}
          aria-hidden={reportsOpen}
        >
          <NavLink
            to="/"
            end
            className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
          >
            <LayoutGrid size={17} />
            PO Sheets
          </NavLink>
          <NavLink
            to="/po/new"
            className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
          >
            <FilePlus2 size={17} />
            PO Creation
          </NavLink>
          <NavLink
            to="/material-advance/entry"
            className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
          >
            <Banknote size={17} />
            Material Advance Entry
          </NavLink>
        </div>
        <button
          type="button"
          className={`sidebar-link sidebar-link-toggle${
            reportsActiveByRoute ? " active" : ""
          }`}
          onClick={() => setReportsOpen((open) => !open)}
          aria-expanded={reportsOpen}
        >
          <FileSpreadsheet size={17} />
          Reports
          <ChevronDown
            size={15}
            className={`sidebar-chevron${reportsOpen ? " open" : ""}`}
          />
        </button>

        {reportsOpen && (
          <div className="sidebar-submenu">
            <NavLink
              to="/abs"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <ClipboardList size={15} />
              ABS Report
            </NavLink>
            <NavLink
              to="/reports/date-wise"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <CalendarRange size={15} />
              Date Wise Report
            </NavLink>
            <NavLink
              to="/reports/po-wise"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <FileStack size={15} />
              PO Wise Report
            </NavLink>
            <NavLink
              to="/reports/po-item-wise"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <ListTree size={15} />
              PO Item Wise Report
            </NavLink>
            <NavLink
              to="/reports/bill-wise"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <Receipt size={15} />
              Bill Wise Report
            </NavLink>
            <NavLink
              to="/reports/pending-payments"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <Hourglass size={15} />
              Pending Payments
            </NavLink>
            <NavLink
              to="/reports/pm-pending-payments"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <PersonIcon size={15} />
              PM Wise Pending Payments
            </NavLink>
            <NavLink
              to="/reports/material-advance"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <Landmark size={15} />
              Material Advance
            </NavLink>
            <NavLink
              to="/reports/average-price"
              className={({ isActive }) =>
                `sidebar-link sidebar-sublink${isActive ? " active" : ""}`
              }
            >
              <Scale size={15} />
              Average Price Report
            </NavLink>
          </div>
        )}
      </nav>

      {canApprove(profile) && (
        <div className="sidebar-approvals">
          <NavLink
            to="/approvals"
            className={({ isActive }) => `sidebar-link${isActive ? " active" : ""}`}
          >
            <ShieldCheck size={17} />
            Approvals
          </NavLink>
        </div>
      )}

      <div className="sidebar-user">
        <div className="sidebar-user-text">
          <strong>{profile?.name}</strong>
          <small>{roleLabel(profile?.role)}</small>
        </div>
        <button type="button" className="sidebar-logout" onClick={logout} title="Sign out" aria-label="Sign out">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}