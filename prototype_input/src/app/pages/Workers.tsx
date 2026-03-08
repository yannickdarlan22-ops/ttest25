import { useEffect, useState } from "react";
import { Link } from "react-router";
import { approveWorker, ejectWorker, getWorkers, rejectWorker } from "../data/liveApi";
import { EMPTY_WORKERS } from "../data/liveApi";
import { CheckCircle, XCircle, LogOut, ChevronRight, Cpu, HardDrive, Thermometer, Zap } from "lucide-react";

function StatusBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  const cfg =
    s === "running"  ? { bg: "bg-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500" } :
    s === "pending"  ? { bg: "bg-amber-100",   text: "text-amber-700",   dot: "bg-amber-500"   } :
    s === "offline"  ? { bg: "bg-gray-100",    text: "text-gray-500",    dot: "bg-gray-400"    } :
    s === "draining" ? { bg: "bg-blue-100",    text: "text-blue-700",    dot: "bg-blue-500"    } :
                       { bg: "bg-red-100",     text: "text-red-700",     dot: "bg-red-500"     };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 w-20 bg-[#F3F4F6] rounded-full overflow-hidden">
      <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
    </div>
  );
}

export function Workers() {
  const [workers, setWorkers] = useState<any[]>(EMPTY_WORKERS);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setWorkers(await getWorkers());
    setLoading(false);
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 1000);
    return () => clearInterval(t);
  }, []);

  async function handleApprove(id: string) {
    await approveWorker(id);
    load();
  }
  async function handleReject(id: string) {
    await rejectWorker(id);
    load();
  }
  async function handleEject(id: string) {
    await ejectWorker(id);
    load();
  }

  const pending  = workers.filter(w => (w._rawStatus || w.status || "").toLowerCase() === "pending");
  const archived = workers.filter(w => ["ejected","rejected"].includes((w._rawStatus || w.status || "").toLowerCase()));
  const active   = workers.filter(w => !["pending","ejected","rejected"].includes((w._rawStatus || w.status || "").toLowerCase()));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#111827]">Workers</h1>
          <p className="text-sm text-[#6B7280] mt-0.5">{workers.length} worker(s) enregistré(s)</p>
        </div>
        <button onClick={load} disabled={loading} className="px-3 py-1.5 text-sm border border-[#E5E7EB] rounded-lg text-[#374151] hover:bg-[#F9FAFB] transition-colors disabled:opacity-50">
          {loading ? "Actualisation..." : "↺ Actualiser"}
        </button>
      </div>

      {/* ── Approbations en attente ── */}
      {pending.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-[#374151] uppercase tracking-widest mb-3">
            ⏳ En attente d'approbation ({pending.length})
          </h2>
          <div className="space-y-2">
            {pending.map(w => (
              <div key={w.id} className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-amber-100 rounded-lg flex items-center justify-center text-lg">🖥</div>
                  <div>
                    <div className="font-semibold text-[#111827] text-sm">{w.name || w.hostname}</div>
                    <div className="text-xs text-[#6B7280] font-mono">{w.id}</div>
                    <div className="text-xs text-[#9CA3AF] mt-0.5">{w.platform} · {w.networkType?.toUpperCase?.() || "WAN"} · {w.ip_address || "N/A"} · MAC {w.mac_address || "N/A"}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleApprove(w.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    <CheckCircle size={13} /> Approuver
                  </button>
                  <button
                    onClick={() => handleReject(w.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold transition-colors"
                  >
                    <XCircle size={13} /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {archived.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-[#374151] uppercase tracking-widest mb-3">Workers archivés ({archived.length})</h2>
          <div className="space-y-2">
            {archived.map(w => (
              <div key={w.id} className="flex items-center justify-between bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-3">
                <div>
                  <div className="font-semibold text-[#111827] text-sm">{w.name || w.hostname}</div>
                  <div className="text-[10px] text-[#9CA3AF] font-mono">{w.id}</div>
                </div>
                <button onClick={() => handleApprove(w.id)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold">Réactiver</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Flotte active ── */}
      <section>
        <h2 className="text-sm font-semibold text-[#374151] uppercase tracking-widest mb-3">
          Flotte ({active.length})
        </h2>

        {active.length === 0 && (
          <div className="text-sm text-[#9CA3AF] text-center py-10 border border-dashed border-[#E5E7EB] rounded-xl">
            Aucun worker approuvé. Connectez un worker-agent depuis une machine GPU.
          </div>
        )}

        <div className="space-y-2">
          {active.map(w => (
            <Link
              key={w.id}
              to={`/worker/${w.id}`}
              className="flex items-center justify-between bg-white border border-[#E5E7EB] hover:border-[#D1D5DB] rounded-xl p-4 transition-colors group"
            >
              {/* Identity */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 bg-[#EEF2FF] rounded-lg flex items-center justify-center text-lg flex-shrink-0">🖥</div>
                <div className="min-w-0">
                  <div className="font-semibold text-[#111827] text-sm truncate">{w.name || w.hostname}</div>
                  <div className="text-[10px] text-[#9CA3AF] font-mono truncate">{w.id}</div>
                </div>
              </div>

              {/* Status */}
              <div className="flex-shrink-0 mx-4">
                <StatusBadge status={w._rawStatus || w.status || "offline"} />
              </div>

              {/* Metrics */}
              <div className="flex items-center gap-5 flex-shrink-0">
                <div className="flex flex-col items-center gap-1">
                  <div className="flex items-center gap-1 text-[10px] text-[#6B7280]"><Cpu size={10} /> CPU</div>
                  <Bar pct={w.cpu ?? 0} color="#6366F1" />
                  <div className="text-[10px] font-semibold text-[#374151]">{w.cpu ?? 0}%</div>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <div className="flex items-center gap-1 text-[10px] text-[#6B7280]"><HardDrive size={10} /> RAM</div>
                  <Bar pct={w.ram ?? 0} color="#8B5CF6" />
                  <div className="text-[10px] font-semibold text-[#374151]">{w.ram ?? 0}%</div>
                </div>
                {w.gpu != null && (
                  <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-1 text-[10px] text-[#6B7280]"><Zap size={10} /> GPU</div>
                    <Bar pct={w.gpu ?? 0} color="#F59E0B" />
                    <div className="text-[10px] font-semibold text-[#374151]">{w.gpu ?? 0}%</div>
                  </div>
                )}
                {w.gpuTemp != null && w.gpuTemp > 0 && (
                  <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-1 text-[10px] text-[#6B7280]"><Thermometer size={10} /></div>
                    <div className="text-[10px] font-semibold text-[#374151]">{w.gpuTemp}°C</div>
                  </div>
                )}
              </div>

              {/* Ollama + models */}
              <div className="flex-shrink-0 mx-4 text-center">
                <div className={`text-xs font-semibold ${w.ollamaRunning ? "text-emerald-600" : "text-[#9CA3AF]"}`}>
                  {(w.ollamaRunning ?? w._ollamaRunning) ? "🤖 Ollama actif" : "🤖 Ollama arrêté"}
                </div>
                <div className="text-[10px] text-[#9CA3AF] mt-0.5">
                  {(w.loadedModels || []).slice(0, 2).join(", ") || "—"}
                </div>
              </div>

              {/* Eject + chevron */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={e => { e.preventDefault(); handleEject(w.id); }}
                  className="p-1.5 text-[#9CA3AF] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                  title="Éjecter"
                >
                  <LogOut size={13} />
                </button>
                <ChevronRight size={16} className="text-[#D1D5DB] group-hover:text-[#9CA3AF] transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
