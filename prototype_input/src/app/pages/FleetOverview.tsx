import { useEffect, useState } from "react";
import { WorkerCard } from "../components/WorkerCard";
import { QueuePill } from "../components/QueuePill";
import { approveWorker, ejectWorker, getQueues, getWorkers, rejectWorker, getStats } from "../data/liveApi";
import { EMPTY_WORKERS, EMPTY_QUEUE_DATA, EMPTY_STATS } from "../data/liveApi";
import { Activity, Users, Zap, TrendingUp, Clock } from "lucide-react";

function formatUptime(seconds: number) {
  if (!seconds) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function FleetOverview() {
  const [workers,   setWorkers]   = useState<any[]>(EMPTY_WORKERS);
  const [queueData, setQueueData] = useState<any>(EMPTY_QUEUE_DATA);
  const [stats,     setStats]     = useState<any>(EMPTY_STATS);

  useEffect(() => {
    const load = async () => {
      const [ws, q, s] = await Promise.all([getWorkers(), getQueues(), getStats()]);
      setWorkers(ws);
      setQueueData(q);
      setStats(s);
    };
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  const pendingWorkers = workers.filter((w) => (w._rawStatus || "").toLowerCase() === "pending");
  const visibleWorkers = workers.filter((w) => !["ejected", "rejected"].includes((w._rawStatus || "").toLowerCase()));

  // Live stats derived from workers
  const nfmt = (v: any) => (Number.isFinite(Number(v)) ? Number(v).toLocaleString() : "0");

  const liveTokensPerSec = workers
    .filter(w => w.status === "running")
    .reduce((sum, w) => sum + (w.tokensPerSec || 0), 0);

  const handleApprove = async (id: string) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, _rawStatus: "approved", status: "running" } : w)));
    try {
      await approveWorker(id);
    } finally {
      setWorkers(await getWorkers());
    }
  };
  const handleReject = async (id: string) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, _rawStatus: "rejected", status: "offline" } : w)));
    try {
      await rejectWorker(id);
    } finally {
      setWorkers(await getWorkers());
    }
  };
  const handleEject = async (id: string) => {
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, _rawStatus: "ejected", status: "offline" } : w)));
    try {
      await ejectWorker(id);
    } finally {
      setWorkers(await getWorkers());
    }
  };

  // All queued requests from queue data for routing table
  const allRequests = [
    ...(queueData.vip?.requests     || []),
    ...(queueData.premium?.requests || []),
    ...(queueData.free?.requests    || []),
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Section A: Load Balancer Queues */}
      <section>
        <h2 className="text-xl text-[#111827] mb-4">Load Balancer Queues</h2>
        <div className="grid grid-cols-3 gap-4 mb-4">
          <QueuePill
            tier="vip"
            count={queueData.vip.count}
            avgWaitTime={queueData.vip.avgWaitTime}
            requestsPerMin={queueData.vip.requestsPerMin}
          />
          <QueuePill
            tier="premium"
            count={queueData.premium.count}
            avgWaitTime={queueData.premium.avgWaitTime}
            requestsPerMin={queueData.premium.requestsPerMin}
          />
          <QueuePill
            tier="free"
            count={queueData.free.count}
            avgWaitTime={queueData.free.avgWaitTime}
            requestsPerMin={queueData.free.requestsPerMin}
          />
        </div>

        {/* Routing Table */}
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <h3 className="text-sm text-[#6B7280] mb-3">Queued Requests</h3>
          {allRequests.length === 0 ? (
            <div className="text-sm text-[#6B7280] py-2">No requests currently queued.</div>
          ) : (
            <div className="space-y-2">
              {allRequests.map((req: any) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between py-2 px-3 bg-[#F8FAFC] rounded text-sm"
                >
                  <span className="text-[#6B7280] font-mono">{req.id}</span>
                  <span
                    className={`px-2 py-0.5 text-xs rounded ${
                      req.tier === "vip"
                        ? "bg-[#D97706]/20 text-[#D97706]"
                        : req.tier === "premium"
                        ? "bg-[#2563EB]/20 text-[#2563EB]"
                        : "bg-[#6B7280]/20 text-[#6B7280]"
                    }`}
                  >
                    {req.tier.toUpperCase()}
                  </span>
                  <span className="text-[#6B7280]">waiting {req.waitSec}s</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section B0: Pending approvals */}
      <section>
        <h2 className="text-xl text-[#111827] mb-4">Worker Approvals</h2>
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          {pendingWorkers.length === 0 ? (
            <div className="text-[#6B7280]">No pending workers</div>
          ) : (
            <div className="space-y-2">
              {pendingWorkers.map((w) => (
                <div key={w.id} className="flex items-center justify-between bg-[#F8FAFC] p-3 rounded-lg">
                  <div>
                    <div className="text-[#111827]">{w.name}</div>
                    <div className="text-xs text-[#6B7280]">{w.id} · ollama: {String(w._ollamaRunning ?? false)}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleApprove(w.id)} className="px-3 py-1 bg-[#16A34A] text-black rounded">Approve</button>
                    <button onClick={() => handleReject(w.id)}  className="px-3 py-1 bg-[#D97706] text-black rounded">Reject</button>
                    <button onClick={() => handleEject(w.id)}   className="px-3 py-1 bg-[#DC2626] text-white rounded">Eject</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section B: Worker Grid */}
      <section>
        <h2 className="text-xl text-[#111827] mb-4">Worker Fleet ({visibleWorkers.length} nodes)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleWorkers.map((worker) => (
            <WorkerCard key={worker.id} worker={worker} onApprove={handleApprove} onReject={handleReject} onEject={handleEject} />
          ))}
        </div>
      </section>

      {/* Section C: Bottom Stats Bar â€” live data from /api/stats */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-[#2563EB]" />
            <span className="text-xs text-[#6B7280]">Requests Today</span>
          </div>
          <div className="text-2xl text-[#111827]">{nfmt(stats?.requests_today)}</div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4 text-[#D97706]" />
            <span className="text-xs text-[#6B7280]">Active Inferences</span>
          </div>
          <div className="text-2xl text-[#111827]">{stats.active_inferences}</div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-[#16A34A]" />
            <span className="text-xs text-[#6B7280]">Avg Tokens/Sec</span>
          </div>
          <div className="text-2xl text-[#111827]">{liveTokensPerSec || stats.avg_tokens_per_sec}</div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-[#DC2626]" />
            <span className="text-xs text-[#6B7280]">Error Rate (1h)</span>
          </div>
          <div className="text-2xl text-[#111827]">{stats.error_rate}%</div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-4 h-4 text-[#0EA5E9]" />
            <span className="text-xs text-[#6B7280]">Active Users (24h)</span>
          </div>
          <div className="flex gap-2 mt-1">
            <div className="text-sm">
              <span className="text-[#D97706]">{stats.active_users.vip}</span>
              <span className="text-[#6B7280] text-xs"> VIP</span>
            </div>
            <div className="text-sm">
              <span className="text-[#2563EB]">{stats.active_users.premium}</span>
              <span className="text-[#6B7280] text-xs"> PRO</span>
            </div>
            <div className="text-sm">
              <span className="text-[#111827]">{stats.active_users.free}</span>
              <span className="text-[#6B7280] text-xs"> FREE</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-[#16A34A]" />
            <span className="text-xs text-[#6B7280]">Server Uptime</span>
          </div>
          <div className="text-2xl text-[#111827]">{formatUptime(stats.uptime_seconds)}</div>
        </div>
      </section>
    </div>
  );
}













