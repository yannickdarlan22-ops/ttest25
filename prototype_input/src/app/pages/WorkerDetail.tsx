import { useParams } from "react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { getWorkers, getWorkerDetail, sendWorkerCommand, ejectWorker } from "../data/liveApi";
import { EMPTY_WORKERS } from "../data/liveApi";
import {
  Apple, MonitorIcon, ArrowLeft,
  Play, Square, RotateCcw, Pause,
  Loader2, CheckCircle, XCircle,
} from "lucide-react";
import { Link } from "react-router";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area,
} from "recharts";

const platformIcons: Record<string, any> = {
  mac    : Apple,
  windows: MonitorIcon,
  linux  : MonitorIcon,
};

// â”€â”€ Default slider values â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const PARAM_DEFAULTS = [
  { name: "num_ctx",        label: "Context Size", min: 512,  max: 8192, value: 2048 },
  { name: "num_gpu_layers", label: "GPU Layers",   min: 0,    max: 48,   value: 32   },
  { name: "num_thread",     label: "CPU Threads",  min: 1,    max: 16,   value: 8    },
  { name: "num_batch",      label: "Batch Size",   min: 1,    max: 512,  value: 128  },
  { name: "num_parallel",   label: "Max Parallel", min: 1,    max: 8,    value: 4    },
];

type CmdState = "idle" | "loading" | "ok" | "err";

export function WorkerDetail() {
  const { workerId } = useParams();
  const [workers, setWorkers]   = useState<any[]>(EMPTY_WORKERS);
  const [history, setHistory] = useState<Array<{time:string;cpu:number;ram:number;gpu:number;tokens:number}>>([]);
  const [activeTab, setActiveTab] = useState<
    "metrics" | "controls" | "models" | "latency" | "playbook" | "logs" | "chaos"
  >("metrics");
  const [cmdState, setCmdState]   = useState<Record<string, CmdState>>({});
  const [cmdMsg, setCmdMsg] = useState<{type:"ok"|"err"|"info"; text:string} | null>(null);
  const cmdTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Controlled slider values
  const [params, setParams] = useState<Record<string, number>>(
    Object.fromEntries(PARAM_DEFAULTS.map(p => [p.name, p.value]))
  );

  
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let backoffMs = 500;

    const tick = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const w = await getWorkerDetail(workerId as string);
        if (!cancelled) {
          // Keep a 1-item list so existing code continues to work.
          setWorkers([w]);

          const t = new Date();
          const hh = String(t.getHours()).padStart(2,'0');
          const mm = String(t.getMinutes()).padStart(2,'0');
          const ss = String(t.getSeconds()).padStart(2,'0');
          setHistory(prev => [...prev.slice(-29), { time: `${hh}:${mm}:${ss}`, cpu: Number((w as any).cpu||0), ram: Number((w as any).ram||0), gpu: Number((w as any).gpu||0), tokens: Number((w as any).tokensPerSec||0) }]);
          backoffMs = 500;
        }
      } catch {
        // keep stale data; just backoff a bit under load
        backoffMs = Math.min(5000, Math.floor(backoffMs * 1.6));
      } finally {
        inFlight = false;
        if (!cancelled) setTimeout(tick, backoffMs);
      }
    };

    tick();
    return () => { cancelled = true; };
  }, [workerId]);


  const worker = workers.find((w) => w.id === workerId);
  const fallbackWorker = !worker ? workers.find((w) => (w.hostname && w.hostname === workerId) || (w.id||"").startsWith((workerId||"").slice(0,8))) : null;
  const effectiveWorker = worker || fallbackWorker;

  const lastReqs = Array.isArray((effectiveWorker as any)?.lastRequests) ? (effectiveWorker as any).lastRequests : [];
  const lastDur = lastReqs
    .map((r:any, idx:number) => ({
      idx: idx + 1,
      time: (() => {
        const ts = Number(r?.ts || 0);
        if (!ts) return String(idx + 1);
        const d = new Date(ts * 1000);
        return d.toLocaleTimeString();
      })(),
      duration_ms: Number(r?.duration_ms || 0),
      ts: Number(r?.ts || 0),
      request_id: r?.request_id,
      output_short: r?.output_short || r?.output,
    }))
    .filter((r:any) => r.duration_ms > 0)
    .slice(0, 10)
    .reverse();

  const durSorted = [...lastDur].map(d => d.duration_ms).sort((a,b)=>a-b);
  const durP50 = durSorted.length ? durSorted[Math.floor((durSorted.length-1)*0.5)] : 0;
  const durP95 = durSorted.length ? durSorted[Math.floor((durSorted.length-1)*0.95)] : 0;

  // Stable chart shape â€” only recomputes when the live metric value changes.
  // Using a deterministic sine/cosine pattern so the chart doesn't flicker on
  // every render while still looking like a plausible time series.
  const cpuData = useMemo(() => history.map(h => ({ time: h.time, value: h.cpu })), [history]);

  const ramData = useMemo(() => history.map(h => ({ time: h.time, value: h.ram })), [history]);

  const gpuData = useMemo(() => history.map(h => ({ time: h.time, value: h.gpu })), [history]);

  const tokensData = useMemo(() => history.map(h => ({ time: h.time, value: h.tokens })), [history]);

  // â”€â”€ Command helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const runCmd = async (key: string, command: string, args?: Record<string, unknown>) => {
    if (!worker || cmdState[key] === "loading") return;
    setCmdState(s => ({ ...s, [key]: "loading" }));
    if (cmdTimers.current[key]) clearTimeout(cmdTimers.current[key]);
    try {
      await sendWorkerCommand(effectiveWorker.id, command, args);
      setCmdState(s => ({ ...s, [key]: "ok" }));
    } catch {
      setCmdState(s => ({ ...s, [key]: "err" }));
    }
    cmdTimers.current[key] = setTimeout(
      () => setCmdState(s => ({ ...s, [key]: "idle" })),
      3000
    );
  };

  const runEject = async () => {
    if (!worker || cmdState["drain"] === "loading") return;
    setCmdState(s => ({ ...s, drain: "loading" }));
    if (cmdTimers.current["drain"]) clearTimeout(cmdTimers.current["drain"]);
    try {
      await ejectWorker(worker.id);
      setCmdState(s => ({ ...s, drain: "ok" }));
    } catch {
      setCmdState(s => ({ ...s, drain: "err" }));
    }
    cmdTimers.current["drain"] = setTimeout(
      () => setCmdState(s => ({ ...s, drain: "idle" })),
      3000
    );
  };

  const CmdIcon = ({ k }: { k: string }) => {
    const st = cmdState[k];
    if (st === "loading") return <Loader2 className="w-4 h-4 animate-spin" />;
    if (st === "ok")      return <CheckCircle className="w-4 h-4" />;
    if (st === "err")     return <XCircle className="w-4 h-4" />;
    return null;
  };

  if (!effectiveWorker) {
    return (
      <div className="p-6">
        <Link to="/" className="inline-flex items-center gap-2 text-[#6B7280] mb-4 hover:text-[#111827]">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <div className="text-[#111827]">Worker not found or still loadingâ€¦</div>
      </div>
    );
  }

  const PlatformIcon = platformIcons[effectiveWorker.platform] ?? MonitorIcon;

  const tabs = [
    { id: "metrics",  label: "Metrics"  },
    { id: "controls", label: "Controls" },
    { id: "models",   label: "Models"   },
    { id: "latency",  label: "Latency"  },
    { id: "playbook", label: "Playbook" },
    { id: "logs",     label: "Logs"     },
    { id: "chaos",    label: "Chaos"    },
  ];

  const tooltipStyle = {
    backgroundColor: "#FFFFFF",
    border: "1px solid #E5E7EB",
    borderRadius: "8px",
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link to="/" className="p-2 hover:bg-[#F8FAFC] rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5 text-[#6B7280]" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <PlatformIcon className="w-6 h-6 text-[#6B7280]" />
            <h1 className="text-2xl text-[#111827]">{effectiveWorker.name}</h1>
            <span className={`px-3 py-1 text-xs rounded ${
              effectiveWorker.status === "running"  ? "bg-[#16A34A]/20 text-[#16A34A]"  :
              effectiveWorker.status === "crashed"  ? "bg-[#DC2626]/20 text-[#DC2626]"  :
              effectiveWorker.status === "draining" ? "bg-[#D97706]/20 text-[#D97706]"  :
                                             "bg-[#0EA5E9]/20 text-[#0EA5E9]"
            }`}>
              {effectiveWorker.status.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-3 text-sm text-[#6B7280]">
            <span>Platform: {effectiveWorker.platform}</span>
            <span>Â·</span>
            <span>Network: {effectiveWorker.networkType.toUpperCase()}</span>
            <span>Â·</span>
            <span>Type: {effectiveWorker.workerType.toUpperCase()}</span>
            <span>Â·</span>
            <span>Agent v{effectiveWorker.version || "?"}</span>
            <span>Â·</span>
            <span>{(effectiveWorker.ollamaRunning ?? effectiveWorker._ollamaRunning) ? "Ollama running" : "Ollama stopped"}</span>
            <span>•</span>
            <span>IP: {effectiveWorker.ip_address || "N/A"}</span>
            <span>•</span>
            <span>MAC: {effectiveWorker.mac_address || "N/A"}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[#E5E7EB]">
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 text-sm transition-colors ${
                activeTab === tab.id
                  ? "text-[#2563EB] border-b-2 border-[#2563EB]"
                  : "text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {cmdMsg && (
        <div className={`rounded-lg border p-3 text-sm ${cmdMsg.type === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : cmdMsg.type === "err" ? "bg-red-50 border-red-200 text-red-700" : "bg-blue-50 border-blue-200 text-blue-800"}`}>
          {cmdMsg.text}
        </div>
      )}

      {/* â”€â”€ Metrics â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === "metrics" && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <h3 className="text-[#111827] mb-4">CPU Usage (%)</h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={cpuData}>
                <defs>
                  <linearGradient id="cpuGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#2563EB" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0}   />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="time" stroke="#6B7280" />
                <YAxis stroke="#6B7280" domain={[0, 100]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="value" stroke="#2563EB" fill="url(#cpuGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
              <h3 className="text-[#111827] mb-4">RAM Usage (%)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={ramData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="time" stroke="#6B7280" />
                  <YAxis stroke="#6B7280" domain={[0, 100]} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="value" stroke="#0EA5E9" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
              <h3 className="text-[#111827] mb-4">GPU Usage (%)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={gpuData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="time" stroke="#6B7280" />
                  <YAxis stroke="#6B7280" domain={[0, 100]} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="value" stroke="#16A34A" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <h3 className="text-[#111827] mb-4">Tokens per Second</h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={tokensData}>
                <defs>
                  <linearGradient id="tokensGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#D97706" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0}   />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="time" stroke="#6B7280" />
                <YAxis stroke="#6B7280" />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="value" stroke="#D97706" fill="url(#tokensGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* â”€â”€ Controls â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === "controls" && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <h3 className="text-[#111827] mb-4">Ollama Process Control</h3>
            <div className="flex gap-4">
              <button
                onClick={() => runCmd("start", "ollama_start")}
                disabled={cmdState["start"] === "loading"}
                className="flex items-center gap-2 px-6 py-3 bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {cmdState["start"] === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                Start
                <CmdIcon k="start" />
              </button>
              <button
                onClick={() => runCmd("stop", "ollama_stop")}
                disabled={cmdState["stop"] === "loading"}
                className="flex items-center gap-2 px-6 py-3 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {cmdState["stop"] === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Square className="w-4 h-4" />}
                Stop Ollama
                <CmdIcon k="stop" />
              </button>
              <button
                onClick={() => runCmd("restart", "ping")}
                disabled={cmdState["restart"] === "loading"}
                className="flex items-center gap-2 px-6 py-3 bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-black rounded-lg transition-colors"
              >
                {cmdState["restart"] === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                Ping / Refresh
                <CmdIcon k="restart" />
              </button>
              <button
                onClick={() => runCmd("drain", "network_throttle", { clear: true })}
                disabled={cmdState["drain"] === "loading"}
                className="flex items-center gap-2 px-6 py-3 bg-[#6B7280] hover:bg-[#4B5563] disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {cmdState["drain"] === "loading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pause className="w-4 h-4" />}
                Clear Throttle
                <CmdIcon k="drain" />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <h3 className="text-[#111827] mb-4">Ollama Parameters â€” Live Tuning</h3>
            <div className="space-y-6">
              {PARAM_DEFAULTS.map((param) => (
                <div key={param.name}>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm text-[#111827]">{param.label}</label>
                    <span className="text-sm text-[#2563EB]">{params[param.name]}</span>
                  </div>
                  <input
                    type="range"
                    min={param.min}
                    max={param.max}
                    value={params[param.name]}
                    onChange={(e) =>
                      setParams(p => ({ ...p, [param.name]: Number(e.target.value) }))
                    }
                    className="w-full h-2 bg-[#F8FAFC] rounded-lg appearance-none cursor-pointer accent-[#2563EB]"
                  />
                  <div className="flex justify-between text-xs text-[#6B7280] mt-1">
                    <span>{param.min}</span>
                    <span>{param.max}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => runCmd("params", "set_params", params as any)}
                className="px-6 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg transition-colors text-sm"
              >
                Apply Changes
              </button>
              <button
                onClick={() => setParams(Object.fromEntries(PARAM_DEFAULTS.map(p => [p.name, p.value])))}
                className="px-6 py-2 bg-[#F8FAFC] hover:bg-[#E5E7EB] text-[#111827] rounded-lg transition-colors text-sm"
              >
                Reset All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* â”€â”€ Models â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === "models" && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[#111827]">Loaded in Memory</h3>
              <div className="text-sm text-[#6B7280]">
                {effectiveWorker.gpuVramTotal
                  ? `VRAM: ${effectiveWorker.gpuVramUsed ?? "?"}MB / ${effectiveWorker.gpuVramTotal}MB`
                  : "VRAM: n/a"}
              </div>
            </div>
            {effectiveWorker.loadedModels.length === 0 ? (
              <div className="text-sm text-[#6B7280] py-4">No models currently loaded in memory.</div>
            ) : (
              <div className="space-y-3">
                {effectiveWorker.loadedModels.map((model: string) => (
                  <div key={model} className="flex items-center justify-between p-4 bg-[#F8FAFC] rounded-lg">
                    <div>
                      <div className="text-[#111827]">{model}</div>
                      <div className="text-sm text-[#6B7280]">Loaded Â· {effectiveWorker.activeInferences} active inferences</div>
                    </div>
                    <button
                      onClick={() => runCmd(`unload_${model}`, "model_unload", { model })}
                      disabled={cmdState[`unload_${model}`] === "loading"}
                      className="flex items-center gap-2 px-4 py-2 bg-[#DC2626]/20 hover:bg-[#DC2626]/30 disabled:opacity-60 text-[#DC2626] rounded-lg transition-colors text-sm"
                    >
                      {cmdState[`unload_${model}`] === "loading"
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : null}
                      Unload
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* â”€â”€ Latency â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      
      {activeTab === "latency" && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-[#111827]">Latency (last executions)</h3>
                <div className="text-xs text-[#6B7280] mt-1">Measured end-to-end (dispatch → worker reply). Spot warmup/outliers here.</div>
              </div>
              {durSorted.length > 0 && (durSorted[durSorted.length - 1] > Math.max(2000, durP50 * 3)) && (
                <span className="text-xs px-2 py-1 rounded bg-[#D97706]/20 text-[#D97706]">Warmup / outlier</span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "P50", value: durP50 || 0, color: "#16A34A" },
                { label: "P95", value: durP95 || 0, color: "#D97706" },
                { label: "MAX", value: durSorted.length ? durSorted[durSorted.length - 1] : 0, color: "#DC2626" },
              ].map(({ label, value, color }) => (
                <div key={label} className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
                  <div className="text-[11px] text-[#6B7280]">{label}</div>
                  <div className="text-2xl mt-1" style={{ color }}>
                    {value ? `${(value / 1000).toFixed(2)}s` : "—"}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6">
              {lastDur.length > 0 ? (
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={lastDur}>
                    <defs>
                      <linearGradient id="durGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="time" stroke="#6B7280" />
                    <YAxis stroke="#6B7280" tickFormatter={(v) => `${(Number(v) / 1000).toFixed(1)}s`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${(Number(v) / 1000).toFixed(2)}s`, "duration"]} />
                    <Area type="monotone" dataKey="duration_ms" stroke="#2563EB" fill="url(#durGradient)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-sm text-[#6B7280] bg-[#F8FAFC] rounded p-4 border border-[#E5E7EB]">No recent executions yet.</div>
              )}
            </div>

            {lastReqs.length > 0 && (
              <div className="mt-6">
                <div className="text-xs text-[#6B7280] mb-2">Latest outputs</div>
                <div className="space-y-2">
                  {lastReqs.slice(0, 5).map((r: any, i: number) => {
                    const ts = Number(r?.ts || 0);
                    const hh = ts ? new Date(ts * 1000).toLocaleTimeString() : "";
                    const dms = Number(r?.duration_ms || 0);
                    const out = String(r?.output_short || r?.output || "").trim();
                    return (
                      <div key={r.request_id || i} className="bg-[#F8FAFC] rounded border border-[#E5E7EB] p-3">
                        <div className="flex items-center justify-between text-[11px] text-[#6B7280] mb-1">
                          <span className="font-mono">{hh || r.request_id || "req"}</span>
                          <span className="font-mono">{dms ? `${(dms / 1000).toFixed(2)}s` : "—"}</span>
                        </div>
                        <div className="text-sm text-[#111827] leading-snug overflow-hidden" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as any }} title={out}>
                          {out || "—"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

{/* â”€â”€ Playbook â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === "playbook" && (
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-8 text-center">
          <div className="text-[#6B7280] text-sm">
            Per-worker playbook overrides â€” coming soon.<br />
            Global automation rules are configured in the Playbook section.
          </div>
        </div>
      )}

      {/* â”€â”€ Logs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === "logs" && (
        <div className="bg-[#F1F5F9] rounded-lg border border-[#E5E7EB] p-6">
          <div className="text-sm text-[#6B7280] mb-3">
            Worker logs are stored locally on the machine running the agent.
            Remote log streaming is not yet implemented.
          </div>
          <div className="text-center py-8 text-[#6B7280] text-sm">
            No remote logs available for <strong>{effectiveWorker.name}</strong>.
          </div>
          <div className="mt-4 p-4 bg-[#E2E8F0] rounded text-xs text-[#475569] font-mono">
            # To view logs locally on the worker machine:<br />
            journalctl -u lb-worker -f<br />
            # or<br />
            node agent.js 2&gt;&amp;1 | tee ~/agent.log
          </div>
        </div>
      )}

      {/* â”€â”€ Chaos â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {activeTab === "chaos" && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <h3 className="text-[#111827] mb-4">Chaos Actions â€" {effectiveWorker.name}</h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { key: "ping",     cmd: "ping",           label: "Health Check",    desc: "Verify agent responsiveness",          color: "#2563EB" },
                { key: "stop",     cmd: "ollama_stop",    label: "Kill Ollama",     desc: "Force stop the Ollama process",        color: "#DC2626" },
                { key: "throttle", cmd: "network_throttle", label: "Throttle Network", desc: "Limit bandwidth to 1mbit for 60s", color: "#D97706" },
                { key: "load",     cmd: "simulate_load",  label: "Simulate Load",   desc: "Burn 4 CPU cores for 30s",            color: "#7C3AED" },
              ].map(({ key, cmd, label, desc, color }) => (
                <div key={key} className="p-4 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="text-sm font-medium text-[#111827]">{label}</div>
                      <div className="text-xs text-[#6B7280] mt-0.5">{desc}</div>
                    </div>
                    {cmdState[key] === "ok"  && <CheckCircle className="w-4 h-4 text-[#16A34A] shrink-0" />}
                    {cmdState[key] === "err" && <XCircle     className="w-4 h-4 text-[#DC2626] shrink-0" />}
                  </div>
                  <button
                    onClick={() => runCmd(key, cmd)}
                    disabled={cmdState[key] === "loading"}
                    className="flex items-center gap-2 px-4 py-2 text-white text-sm rounded-lg transition-colors disabled:opacity-60"
                    style={{ backgroundColor: color }}
                  >
                    {cmdState[key] === "loading"
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : null}
                    {cmdState[key] === "loading" ? "Runningâ€¦" : "Execute"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



