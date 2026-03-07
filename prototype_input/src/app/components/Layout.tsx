import { Outlet, Link, useLocation } from "react-router";
import {
  LayoutDashboard,
  Server,
  Scale,
  CreditCard,
  AlertTriangle,
  FileCode,
  Zap,
  Settings as SettingsIcon,
  User,
  CheckCircle,
  XCircle,
  Bell,
} from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { useState, useEffect, useCallback } from "react";
import { getWorkers, approveWorker, rejectWorker } from "../data/liveApi";

const navItems = [
  { path: "/", label: "Fleet Overview", icon: LayoutDashboard },
  { path: "/workers", label: "Workers", icon: Server },
  { path: "/load-balancer", label: "Load Balancer", icon: Scale },
  { path: "/credits-users", label: "Credits & Users", icon: CreditCard },
  { path: "/alerts", label: "Alerts History", icon: AlertTriangle },
  { path: "/playbook", label: "Playbook", icon: FileCode },
  { path: "/chaos", label: "Chaos Engineering", icon: Zap },
  { path: "/settings", label: "Settings", icon: SettingsIcon },
];

// ─── Pending Approval Banner ──────────────────────────────────────────────────

function ApprovalBanner({ workers, onApprove, onReject }: {
  workers: any[];
  onApprove: (id: string) => void;
  onReject:  (id: string) => void;
}) {
  if (workers.length === 0) return null;
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-6 py-3">
      <div className="flex items-start gap-3">
        <Bell className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-amber-800 mb-2">
            {workers.length === 1
              ? `1 worker en attente d'approbation`
              : `${workers.length} workers en attente d'approbation`}
          </p>
          <div className="space-y-1.5">
            {workers.map(w => (
              <div key={w.id} className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-mono text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                  {w.name || w.hostname || w.id}
                </span>
                <span className="text-[10px] text-amber-600 hidden sm:block">
                  {w.platform} · {w.ip_address}
                </span>
                <div className="flex items-center gap-1.5 ml-auto sm:ml-0">
                  <button
                    onClick={() => onApprove(w.id)}
                    className="flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold transition-colors"
                  >
                    <CheckCircle size={11} /> Approuver
                  </button>
                  <button
                    onClick={() => onReject(w.id)}
                    className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-red-50 text-red-600 border border-red-200 rounded-md text-xs font-semibold transition-colors"
                  >
                    <XCircle size={11} /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

export function Layout() {
  const location = useLocation();
  const [time, setTime] = useState(new Date());
  const [pendingWorkers, setPendingWorkers] = useState<any[]>([]);

  // Clock
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Poll workers for pending approvals every 6s
  const checkPending = useCallback(async () => {
    try {
      const workers = await getWorkers();
      setPendingWorkers(
        workers.filter(w => (w._rawStatus || w.status || "").toLowerCase() === "pending")
      );
    } catch { /* silent — LB might not be up yet */ }
  }, []);

  useEffect(() => {
    checkPending();
    const t = setInterval(checkPending, 6_000);
    return () => clearInterval(t);
  }, [checkPending]);

  const handleApprove = async (id: string) => {
    await approveWorker(id);
    checkPending();
  };
  const handleReject = async (id: string) => {
    await rejectWorker(id);
    checkPending();
  };

  return (
    <div className="flex h-screen bg-[#F8FAFC]">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-[#E5E7EB] flex flex-col">
        <div className="p-6 border-b border-[#E5E7EB]">
          <h1 className="text-xl font-semibold text-[#111827]">AI Fleet Control</h1>
          <p className="text-sm text-[#6B7280] mt-1">Worker Management</p>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            const isWorkers = item.path === "/workers";
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-colors ${
                  isActive
                    ? "bg-[#2563EB] text-white"
                    : "text-[#6B7280] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-sm flex-1">{item.label}</span>
                {/* Pending badge on Workers nav item */}
                {isWorkers && pendingWorkers.length > 0 && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                    isActive ? "bg-white/20 text-white" : "bg-amber-500 text-white"
                  }`}>
                    {pendingWorkers.length}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E7EB]">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center">
              <User className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm text-[#111827]">Admin</div>
              <div className="text-xs text-[#6B7280]">System Administrator</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-[#E5E7EB] flex items-center justify-between px-6 flex-shrink-0">
          <div className="flex items-center gap-4">
            <StatusBadge status="ok" label="System Status" />
          </div>
          <div className="text-sm text-[#6B7280]">
            {time.toLocaleDateString("fr-FR", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}{" | "}{time.toLocaleTimeString()}
          </div>
        </header>

        {/* Pending approval banner — appears below top bar, above content */}
        <ApprovalBanner
          workers={pendingWorkers}
          onApprove={handleApprove}
          onReject={handleReject}
        />

        {/* Page Content */}
        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
