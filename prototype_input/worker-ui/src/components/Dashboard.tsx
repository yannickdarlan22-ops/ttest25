import { useEffect, useState, useRef } from "react";
import {
  Activity, Zap, Server, CheckCircle2,
  Clock, RefreshCw, Download,
  Settings, LayoutDashboard, AlertTriangle, Trash2,
} from "lucide-react";
import type { WorkerConfig } from "../App";

interface WorkerStatus {
  registered: boolean;
  approved: boolean;
  ollama_running: boolean;
  ollama_models: string[];
  cpu_usage: number;
  cpu_avg_30s: number;
  ram_pct: number;
  ram_used_mb: number;
  ram_total_mb: number;
  gpu_usage: number | null;
  gpu_temp: number | null;
  gpu_vram_used: number | null;
  gpu_vram_total: number | null;
  uptime_s: number;
  agent_version: string;
  platform: string;
}

interface LogEntry { ts: string; level: "ok" | "info" | "warn" | "error"; msg: string; }
type NavItem = "overview" | "ollama" | "metrics" | "logs" | "settings";

const AGENT_URL = "http://127.0.0.1:8091";

async function fetchStatus(): Promise<WorkerStatus | null> {
  try {
    const r = await fetch(`${AGENT_URL}/status`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    return r.ok ? r.json() : null;
  } catch { return null; }
}

async function sendCommand(command: string, args?: Record<string, string>) {
  const timeoutMs = command === "model_pull" ? 300_000 : 30_000;
  try {
    const r = await fetch(`${AGENT_URL}/command`, {
      method : "POST",
      headers: { "Content-Type": "application/json" },
      body   : JSON.stringify({ command, args }),
      signal : AbortSignal.timeout(timeoutMs),
    });
    return r.ok ? r.json() : null;
  } catch { return null; }
}

async function fetchOllamaLogs(): Promise<Array<{ts:string;level:string;msg:string}>> {
  try {
    const r = await fetch(`${AGENT_URL}/ollama/logs`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j?.lines) ? j.lines : [];
  } catch {
    return [];
  }
}

function fmtUptime(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function fmtMb(mb: number): string {
  return mb > 1024 ? `${(mb / 1024).toFixed(1)} Go` : `${mb} Mo`;
}

interface Props {
  config: WorkerConfig;
  onReset: () => void;
}

export function Dashboard({ config, onReset }: Props) {
  const [status, setStatus]   = useState<WorkerStatus | null>(null);
  const [agentOk, setAgentOk] = useState<boolean | null>(null);
  const [nav, setNav]         = useState<NavItem>("overview");
  const [hbCount, setHbCount] = useState(0);
  const [logs, setLogs]       = useState<LogEntry[]>([]);
  const [cmdPending, setCmdPending] = useState<string | null>(null);
  const [pullModel, setPullModel]   = useState("");
  const [ollamaLogs, setOllamaLogs] = useState<Array<{ts:string;level:string;msg:string}>>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  function addLog(level: LogEntry["level"], msg: string) {
    const ts = new Date().toLocaleTimeString("fr-FR");
    setLogs(l => [...l.slice(-99), { ts, level, msg }]);
  }

  useEffect(() => {
    let prevApproved: boolean | undefined;
    let prevOllama: boolean | undefined;

    async function poll() {
      const s = await fetchStatus();
      if (s) {
        setAgentOk(true);
        setStatus(s);
        setHbCount(c => c + 1);
        if (prevApproved === false && s.approved) addLog("ok", "Worker approuvé par l'admin.");
        if (prevApproved === true && !s.approved) addLog("warn", "Approbation révoquée.");
        if (prevOllama === false && s.ollama_running) addLog("ok", "Ollama démarré.");
        if (prevOllama === true && !s.ollama_running) addLog("warn", "Ollama arrêté.");
        prevApproved = s.approved;
        prevOllama = s.ollama_running;
        const ls = await fetchOllamaLogs();
        setOllamaLogs(ls);
      } else {
        setAgentOk(false);
      }
    }

    poll();
    const t = setInterval(poll, 2500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (nav === "logs") logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs, nav]);

  async function handleCommand(cmd: string, args?: Record<string, string>) {
    setCmdPending(cmd);
    const res = await sendCommand(cmd, args);
    if (res?.success) addLog("ok", `${cmd}: ${res.message}`);
    else addLog("warn", `${cmd}: échec`);
    setCmdPending(null);
  }

  const navItems = [
    { id: "overview", label: "Vue d'ensemble", icon: <LayoutDashboard size={16} /> },
    { id: "ollama",   label: "Ollama",          icon: <Zap size={16} /> },
    { id: "metrics",  label: "Métriques",       icon: <Activity size={16} /> },
    { id: "logs",     label: "Journaux",        icon: <Server size={16} /> },
    { id: "settings", label: "Paramètres",      icon: <Settings size={16} /> },
  ] as const;

  const approvalColor = status?.approved ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700";

  return (
    <div className="flex h-full bg-[#F8FAFC]">
      <aside className="w-60 bg-white border-r border-[#E5E7EB] flex flex-col flex-shrink-0">
        <div className="px-5 py-5 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white font-bold text-sm">W</div>
            <div>
              <div className="text-sm font-semibold text-[#111827]">Worker Agent</div>
              <div className="text-[10px] text-[#9CA3AF]">AI Fleet Control</div>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <div className="text-sm font-semibold text-[#111827] truncate">{config.hostname}</div>
          <div className="text-[10px] text-[#9CA3AF] font-mono mt-0.5 truncate">{config.worker_id}</div>
          <div className={`inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-full text-[10px] font-semibold ${approvalColor}`}>
            {status?.approved ? <CheckCircle2 size={10} /> : <Clock size={10} />}
            {status?.approved ? "Approuvé" : "En attente"}
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5">
          {navItems.map(item => (
            <button key={item.id} onClick={() => setNav(item.id as NavItem)} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${nav === item.id ? "bg-[#EEF2FF] text-indigo-600" : "text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"}`}>
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-[#E5E7EB]">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 pulse-dot ${agentOk ? "bg-emerald-500" : "bg-red-400"}`} />
            <span className="text-xs font-medium text-[#374151] truncate">{agentOk ? "Agent actif" : "Agent hors ligne"}</span>
          </div>
          <div className="text-[10px] text-[#9CA3AF] mt-0.5">{agentOk ? `LB: ${config.lb_url.replace("http://", "")} · ♥ #${hbCount}` : "127.0.0.1:8091 injoignable"}</div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8">
        {nav === "overview" && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold text-[#111827]">Vue d'ensemble</h1>
              <p className="text-sm text-[#6B7280] mt-0.5">{config.hostname} · v{status?.agent_version || "—"} · {status ? `Uptime ${fmtUptime(status.uptime_s)}` : "Démarrage..."}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className={`p-3 rounded-xl border ${status?.registered ? "bg-emerald-50 border-emerald-200" : "bg-red-50 border-red-200"}`}><div className="text-[11px] text-[#6B7280]">Load Balancer</div><div className={`text-sm font-semibold ${status?.registered ? "text-emerald-800" : "text-red-700"}`}>{status?.registered ? "Connecté" : "Déconnecté"}</div></div>
              <div className={`p-3 rounded-xl border ${status?.ollama_running ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}><div className="text-[11px] text-[#6B7280]">Ollama</div><div className={`text-sm font-semibold ${status?.ollama_running ? "text-emerald-800" : "text-amber-800"}`}>{status?.ollama_running ? "Démarré" : "Arrêté"}</div></div>
              <div className={`p-3 rounded-xl border ${status?.approved ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}><div className="text-[11px] text-[#6B7280]">Statut worker</div><div className={`text-sm font-semibold ${status?.approved ? "text-emerald-800" : "text-amber-800"}`}>{status?.approved ? "Approuvé" : "En attente"}</div></div>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6">
              <StatusCard label="Ollama" icon="🤖" iconBg="bg-emerald-100" status={status?.ollama_running ? "running" : "stopped"} statusLabel={status?.ollama_running ? "Actif" : "Arrêté"} detail={status?.ollama_running ? `${status.ollama_models.length} modèle(s) · Port 11434` : "Cliquez pour démarrer"} action={status?.ollama_running ? <ActionBtn label="Arrêter" color="red" loading={cmdPending === "ollama_stop"} onClick={() => handleCommand("ollama_stop")} /> : <ActionBtn label="Démarrer" color="green" loading={cmdPending === "ollama_start"} onClick={() => handleCommand("ollama_start")} />} />
              <StatusCard label="Load Balancer" icon="🔗" iconBg="bg-indigo-100" status={status?.registered ? "running" : "stopped"} statusLabel={status?.registered ? "Connecté" : "Déconnecté"} detail={`${config.lb_url.replace("http://","").replace("https://","")} · ♥ /5s`} action={<ActionBtn label="Reconnecter" color="indigo" loading={cmdPending === "ping"} onClick={() => handleCommand("ping")} />} />
              <StatusCard label="Inférence locale" icon="⚡" iconBg="bg-violet-100" status={agentOk ? "running" : "stopped"} statusLabel={agentOk ? "En écoute" : "Inactif"} detail="Port 8091 · 0.0.0.0" />
            </div>

            {status && (
              <div className="grid grid-cols-4 gap-4">
                <MiniMetric label="CPU" value={`${status.cpu_usage}%`} pct={status.cpu_usage} color="#6366F1" sub={`moy. 30s: ${status.cpu_avg_30s}%`} />
                <MiniMetric label="RAM" value={`${status.ram_pct}%`} pct={status.ram_pct} color="#8B5CF6" sub={`${fmtMb(status.ram_used_mb)} / ${fmtMb(status.ram_total_mb)}`} />
                {status.gpu_usage != null && <MiniMetric label="GPU" value={`${status.gpu_usage}%`} pct={status.gpu_usage} color="#F59E0B" sub={status.gpu_temp != null ? `${status.gpu_temp}°C` : "—"} />}
                {status.gpu_vram_used != null && status.gpu_vram_total != null && <MiniMetric label="VRAM" value={`${fmtMb(status.gpu_vram_used)}`} pct={Math.round((status.gpu_vram_used / status.gpu_vram_total) * 100)} color="#10B981" sub={`/ ${fmtMb(status.gpu_vram_total)}`} />}
              </div>
            )}
          </div>
        )}

        {nav === "ollama" && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <div className="text-sm font-semibold text-[#111827] mb-2">Serveur Ollama</div>
              <div className="text-xs text-[#6B7280] mb-3">État: {status?.ollama_running ? "Démarré" : "Arrêté"} · modèles: {status?.ollama_models?.length ?? 0}</div>
              <div className="flex gap-2">
                <ActionBtn label="Démarrer" color="green" loading={cmdPending === "ollama_start"} onClick={() => handleCommand("ollama_start")} />
                <ActionBtn label="Arrêter" color="red" loading={cmdPending === "ollama_stop"} onClick={() => handleCommand("ollama_stop")} />
                <ActionBtn label="Reconnecter LB" color="indigo" loading={cmdPending === "ping"} onClick={() => handleCommand("ping")} />
              </div>
            </div>
            <div className="bg-[#111827] rounded-xl p-4 font-mono text-xs min-h-[260px]">
              <div className="text-[#9CA3AF] mb-2">Logs Ollama/Agent (runtime)</div>
              {(ollamaLogs.length ? ollamaLogs : logs).slice(-60).map((l, i) => (
                <div key={i} className="text-[#9CA3AF]">[{new Date(l.ts).toLocaleTimeString("fr-FR")}] {l.msg}</div>
              ))}
            </div>
          </div>
        )}
        {nav === "metrics" && <div className="text-sm text-[#6B7280]">Utilise la vue d'ensemble pour les métriques live.</div>}
        {nav === "logs" && <div className="bg-[#111827] rounded-xl p-5 font-mono text-xs min-h-[300px]">{logs.map((l, i) => <div key={i} className="text-[#9CA3AF]">[{l.ts}] {l.msg}</div>)}<div ref={logsEndRef} /></div>}
        {nav === "settings" && <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl"><button onClick={onReset} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition-colors">Réinitialiser la configuration</button></div>}
      </main>
    </div>
  );
}

function StatusCard({ label, icon, iconBg, status, statusLabel, detail, action }: { label: string; icon: string; iconBg: string; status: "running" | "stopped" | "pending"; statusLabel: string; detail: string; action?: React.ReactNode; }) {
  const pillColor = status === "running" ? "bg-emerald-100 text-emerald-700" : status === "pending" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700";
  return <div className="bg-white border border-[#E5E7EB] rounded-xl p-5"><div className="text-[10px] font-semibold uppercase tracking-widest text-[#9CA3AF] mb-3">{label}</div><div className={`w-10 h-10 ${iconBg} rounded-lg flex items-center justify-center text-xl mb-3`}>{icon}</div><div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${pillColor}`}>{statusLabel}</div><div className="text-xs text-[#6B7280] mt-1.5 mb-3">{detail}</div>{action}</div>;
}
function ActionBtn({ label, color, onClick, loading = false }: { label: string; color: "green" | "red" | "indigo"; onClick: () => void; loading?: boolean; }) {
  const cls = color === "green" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : color === "red" ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-indigo-100 text-indigo-700 hover:bg-indigo-200";
  return <button onClick={onClick} disabled={loading} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${cls} disabled:opacity-50`}>{loading && <RefreshCw size={11} className="animate-spin" />}{label}</button>;
}
function MiniMetric({ label, value, pct, sub, color }: { label: string; value: string; pct: number; sub: string; color: string }) {
  return <div className="bg-white border border-[#E5E7EB] rounded-xl p-4"><div className="flex justify-between items-baseline mb-2"><div className="text-xs font-semibold text-[#6B7280]">{label}</div><div className="text-lg font-bold text-[#111827]">{value}</div></div><div className="h-2 bg-[#F3F4F6] rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} /></div><div className="text-[10px] text-[#9CA3AF] mt-1.5">{sub}</div></div>;
}
