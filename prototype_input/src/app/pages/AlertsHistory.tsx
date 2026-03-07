import { useEffect, useState } from "react";
import { getAlerts, resolveAlert, resolveAllAlerts } from "../data/liveApi";
import { EMPTY_ALERTS } from "../data/liveApi";
import { AlertTriangle, Info, XCircle, CheckCircle, Loader2 } from "lucide-react";

export function AlertsHistory() {
  const [alertsData, setAlertsData] = useState<any[]>(EMPTY_ALERTS);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolvingAll, setResolvingAll] = useState(false);

  const load = async () => setAlertsData(await getAlerts());

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  const activeAlerts   = alertsData.filter((a) => !a.resolved_at);
  const resolvedAlerts = alertsData.filter((a) => a.resolved_at);

  const handleAcknowledge = async (id: string) => {
    setResolvingId(id);
    try {
      await resolveAlert(id);
      await load();
    } finally {
      setResolvingId(null);
    }
  };

  const handleAcknowledgeAll = async () => {
    setResolvingAll(true);
    try {
      await resolveAllAlerts();
      await load();
    } finally {
      setResolvingAll(false);
    }
  };

  const getLevelIcon = (level: string) => {
    switch (level) {
      case "critical": return <XCircle className="w-5 h-5 text-[#DC2626]" />;
      case "warning":  return <AlertTriangle className="w-5 h-5 text-[#D97706]" />;
      default:         return <Info className="w-5 h-5 text-[#0EA5E9]" />;
    }
  };

  const getLevelColor = (level: string) => {
    switch (level) {
      case "critical": return "bg-[#DC2626]/20 text-[#DC2626] border-[#DC2626]/30";
      case "warning":  return "bg-[#D97706]/20 text-[#D97706] border-[#D97706]/30";
      default:         return "bg-[#0EA5E9]/20 text-[#0EA5E9] border-[#0EA5E9]/30";
    }
  };

  const formatDate = (ts: number | string | null) => {
    if (!ts) return "â€”";
    const d = typeof ts === "number" ? new Date(ts * 1000) : new Date(ts);
    return d.toLocaleString();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl text-[#111827] mb-2">Alerts History</h1>
          <p className="text-[#6B7280]">System alerts and incidents timeline</p>
        </div>
      </div>

      {/* Active Alerts */}
      {activeAlerts.length > 0 && (
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl text-[#111827]">Active Alerts ({activeAlerts.length})</h2>
            <button
              onClick={handleAcknowledgeAll}
              disabled={resolvingAll}
              className="flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-lg transition-colors text-sm"
            >
              {resolvingAll && <Loader2 size={14} className="animate-spin" />}
              Acknowledge All
            </button>
          </div>
          <div className="space-y-3">
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-4 rounded-lg border ${getLevelColor(alert.level)} ${
                  alert.level === "critical" ? "animate-pulse" : ""
                }`}
              >
                <div className="flex items-start gap-4">
                  {getLevelIcon(alert.level)}
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span
                        className={`px-2 py-0.5 text-xs rounded uppercase ${
                          alert.level === "critical"
                            ? "bg-[#DC2626] text-white"
                            : alert.level === "warning"
                            ? "bg-[#D97706] text-black"
                            : "bg-[#0EA5E9] text-[#111827]"
                        }`}
                      >
                        {alert.level}
                      </span>
                      <span className="text-[#111827] font-semibold">
                        {alert.worker_name || alert.workerName || "System"}
                      </span>
                      {(alert.rule_id || alert.ruleId) && (
                        <span className="text-sm text-[#6B7280] font-mono">
                          {alert.rule_id || alert.ruleId}
                        </span>
                      )}
                    </div>
                    <div className="text-[#111827] mb-2">{alert.message}</div>
                    <div className="text-sm text-[#6B7280]">
                      Triggered {formatDate(alert.triggered_at || alert.triggeredAt)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleAcknowledge(alert.id)}
                    disabled={resolvingId === alert.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white/60 hover:bg-white disabled:opacity-50 text-[#111827] rounded transition-colors text-sm border border-current/20"
                  >
                    {resolvingId === alert.id
                      ? <Loader2 size={12} className="animate-spin" />
                      : <CheckCircle size={12} />
                    }
                    Acknowledge
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeAlerts.length === 0 && (
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <div className="flex items-center gap-3 text-[#16A34A]">
            <CheckCircle className="w-5 h-5" />
            <span className="font-medium">All clear â€” no active alerts</span>
          </div>
        </div>
      )}

      {/* Timeline */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-6">Alert Timeline</h2>
        {[...activeAlerts, ...resolvedAlerts].length === 0 ? (
          <div className="text-center py-12 text-[#6B7280]">No alerts recorded yet.</div>
        ) : (
          <div className="space-y-6">
            {[...activeAlerts, ...resolvedAlerts].map((alert, index, arr) => (
              <div key={alert.id} className="flex gap-4">
                {/* Timeline Line */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-3 h-3 rounded-full flex-shrink-0 ${
                      alert.level === "critical"
                        ? "bg-[#DC2626]"
                        : alert.level === "warning"
                        ? "bg-[#D97706]"
                        : "bg-[#0EA5E9]"
                    } ${!(alert.resolved_at || alert.resolvedAt) ? "animate-pulse" : ""}`}
                  />
                  {index < arr.length - 1 && (
                    <div className="w-0.5 flex-1 bg-[#E5E7EB] mt-2" style={{ minHeight: "60px" }} />
                  )}
                </div>

                {/* Alert Content */}
                <div className="flex-1 pb-6">
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className={`px-2 py-0.5 text-xs rounded uppercase ${
                        alert.level === "critical"
                          ? "bg-[#DC2626]/20 text-[#DC2626]"
                          : alert.level === "warning"
                          ? "bg-[#D97706]/20 text-[#D97706]"
                          : "bg-[#0EA5E9]/20 text-[#0EA5E9]"
                      }`}
                    >
                      {alert.level}
                    </span>
                    <span className="text-[#111827] font-semibold">
                      {alert.worker_name || alert.workerName || "System"}
                    </span>
                    {(alert.rule_id || alert.ruleId) && (
                      <span className="text-sm text-[#6B7280] font-mono">
                        {alert.rule_id || alert.ruleId}
                      </span>
                    )}
                    {(alert.resolved_at || alert.resolvedAt) && (
                      <CheckCircle className="w-4 h-4 text-[#16A34A] ml-auto" />
                    )}
                  </div>
                  <div className="text-[#111827] mb-2">{alert.message}</div>
                  <div className="flex items-center gap-3 text-sm text-[#6B7280] flex-wrap">
                    <span>Triggered: {formatDate(alert.triggered_at || alert.triggeredAt)}</span>
                    {(alert.resolved_at || alert.resolvedAt) && (
                      <>
                        <span>Â·</span>
                        <span>Resolved: {formatDate(alert.resolved_at || alert.resolvedAt)}</span>
                        {alert.resolution && (
                          <>
                            <span>Â·</span>
                            <span
                              className={`px-2 py-0.5 rounded text-xs ${
                                alert.resolution === "auto_corrected"
                                  ? "bg-[#16A34A]/20 text-[#16A34A]"
                                  : "bg-[#D97706]/20 text-[#D97706]"
                              }`}
                            >
                              {alert.resolution.replace(/_/g, " ").toUpperCase()}
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

