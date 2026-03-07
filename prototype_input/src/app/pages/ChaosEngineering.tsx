import { useEffect, useState, useRef } from "react";
import { getWorkers, sendWorkerCommand } from "../data/liveApi";
import { AlertTriangle, Zap, Activity, Network, TestTube, CheckCircle, XCircle, Loader2 } from "lucide-react";

type ActionResult = { ok: boolean; message: string } | null;

export function ChaosEngineering() {
  const [workers, setWorkers]             = useState<any[]>([]);
  const [selectedWorker, setSelectedWorker] = useState("");
  const [confirmationText, setConfirmationText] = useState("");
  const [isUnlocked, setIsUnlocked]       = useState(false);
  const [running, setRunning]             = useState<string | null>(null); // which action is running
  const [result, setResult]               = useState<ActionResult>(null);
  const [bandwidthKbps, setBandwidthKbps] = useState(1024);
  const [throttleDuration, setThrottleDuration] = useState(60);
  const [loadConcurrent, setLoadConcurrent] = useState(8);
  const [loadDuration, setLoadDuration]   = useState(120);
  const resultTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const load = async () => {
      const ws = await getWorkers();
      setWorkers(ws);
      if (!selectedWorker && ws.length > 0) setSelectedWorker(ws[0].id);
    };
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  const activeWorkers = workers.filter(w => w.status !== "crashed" && w.status !== "offline");
  const selectedWorkerData = workers.find(w => w.id === selectedWorker);

  const handleUnlock = () => {
    if (confirmationText === selectedWorkerData?.name) setIsUnlocked(true);
  };

  const showResult = (r: ActionResult) => {
    setResult(r);
    if (resultTimer.current) clearTimeout(resultTimer.current);
    resultTimer.current = setTimeout(() => setResult(null), 8000);
  };

  const runCommand = async (action: string, cmd: string, args?: Record<string, string>) => {
    setRunning(action);
    try {
      const res = await sendWorkerCommand(selectedWorker, cmd, args);
      showResult({ ok: true, message: res?.message || res?.result || "Commande exécutée" });
    } catch (e: any) {
      showResult({ ok: false, message: e?.message || "Erreur inconnue" });
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <Zap className="w-6 h-6 text-[#FF3D00]" />
          <h1 className="text-2xl text-[#111827]">Chaos Engineering</h1>
        </div>
        <p className="text-[#6B7280]">
          Production testing and resilience validation tools
        </p>
      </div>

      {/* Warning Banner */}
      <div className="bg-[#FF3D00]/10 border border-[#FF3D00]/30 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#FF3D00] mt-0.5" />
          <div>
            <div className="text-[#111827] font-semibold mb-1">
              Chaos Engineering — Production Impact Warning
            </div>
            <div className="text-sm text-[#6B7280]">
              Actions on this page directly affect production systems. All commands are logged and
              monitored. Misuse may result in service degradation. Requires explicit confirmation.
            </div>
          </div>
        </div>
      </div>

      {/* Worker Selection */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Target Worker Selection</h2>
        {activeWorkers.length === 0 ? (
          <div className="text-[#6B7280] text-sm">Aucun worker actif disponible.</div>
        ) : (
          <select
            value={selectedWorker}
            onChange={(e) => {
              setSelectedWorker(e.target.value);
              setIsUnlocked(false);
              setConfirmationText("");
              setResult(null);
            }}
            className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-[#111827]"
          >
            {activeWorkers.map((worker) => (
              <option key={worker.id} value={worker.id}>
                {worker.name} ({(worker.platform || "?").toUpperCase()} — {worker.status.toUpperCase()})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Unlock Confirmation */}
      {!isUnlocked && activeWorkers.length > 0 && (
        <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
          <h2 className="text-xl text-[#111827] mb-4">Confirmation Required</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-[#6B7280] mb-2">
                Type the worker name{" "}
                <span className="text-[#111827] font-mono">{selectedWorkerData?.name}</span>{" "}
                to unlock chaos actions
              </label>
              <input
                type="text"
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
                placeholder="Enter worker name"
                className="w-full px-4 py-3 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-[#111827] placeholder-[#6B7280]"
              />
            </div>
            <button
              onClick={handleUnlock}
              disabled={confirmationText !== selectedWorkerData?.name}
              className="px-6 py-3 bg-[#FF3D00] hover:bg-[#E63600] disabled:bg-[#6B7280] disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              Unlock Chaos Actions
            </button>
          </div>
        </div>
      )}

      {/* Action Result Toast */}
      {result && (
        <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${
          result.ok
            ? "bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]"
            : "bg-[#DC2626]/10 border-[#DC2626]/30 text-[#DC2626]"
        }`}>
          {result.ok ? <CheckCircle className="w-5 h-5 flex-shrink-0" /> : <XCircle className="w-5 h-5 flex-shrink-0" />}
          <span className="text-sm font-medium">{result.message}</span>
        </div>
      )}

      {/* Chaos Actions */}
      {isUnlocked && (
        <div className="space-y-4">
          {/* Deep Health Check */}
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-[#2979FF]/20 rounded-lg">
                <Activity className="w-6 h-6 text-[#2979FF]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg text-[#111827] mb-2">Deep Health Check</h3>
                <p className="text-sm text-[#6B7280] mb-4">
                  Triggers a diagnostic ping to the worker including CPU, RAM, GPU, and Ollama status.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => runCommand("ping", "ping")}
                    disabled={running === "ping"}
                    className="flex items-center gap-2 px-4 py-2 bg-[#2979FF] hover:bg-[#1E69E6] disabled:opacity-50 text-white rounded-lg transition-colors"
                  >
                    {running === "ping" && <Loader2 size={14} className="animate-spin" />}
                    Run Health Check
                  </button>
                  <div className="px-4 py-2 bg-[#F8FAFC] rounded-lg text-sm text-[#6B7280]">
                    Impact: Read-only, non-destructive
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Kill Ollama */}
          <div className="bg-white rounded-lg border border-[#FF3D00]/30 p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-[#FF3D00]/20 rounded-lg">
                <Zap className="w-6 h-6 text-[#FF3D00]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg text-[#111827] mb-2">Kill Ollama Process</h3>
                <p className="text-sm text-[#6B7280] mb-4">
                  Sends stop signal to the Ollama process. Validates that the worker can recover.
                  Active inferences will fail.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => runCommand("kill_ollama", "ollama_stop")}
                    disabled={running === "kill_ollama"}
                    className="flex items-center gap-2 px-4 py-2 bg-[#FF3D00] hover:bg-[#E63600] disabled:opacity-50 text-white rounded-lg transition-colors"
                  >
                    {running === "kill_ollama" && <Loader2 size={14} className="animate-spin" />}
                    Kill Ollama
                  </button>
                  <div className="px-4 py-2 bg-[#F8FAFC] rounded-lg text-sm text-[#FF3D00]">
                    Impact: HIGH — Active requests will fail
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Network Throttle */}
          <div className="bg-white rounded-lg border border-[#FFB300]/30 p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-[#FFB300]/20 rounded-lg">
                <Network className="w-6 h-6 text-[#FFB300]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg text-[#111827] mb-2">Network Throttle</h3>
                <p className="text-sm text-[#6B7280] mb-4">
                  Sends a throttle command to the worker agent to simulate degraded connectivity.
                </p>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm text-[#6B7280] mb-2">Bandwidth Limit (kbps)</label>
                    <input
                      type="number"
                      value={bandwidthKbps}
                      onChange={e => setBandwidthKbps(Number(e.target.value))}
                      className="w-full px-4 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-[#111827]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#6B7280] mb-2">Duration (seconds)</label>
                    <input
                      type="number"
                      value={throttleDuration}
                      onChange={e => setThrottleDuration(Number(e.target.value))}
                      className="w-full px-4 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-[#111827]"
                    />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => runCommand("throttle", "network_throttle", {
                      kbps: String(bandwidthKbps),
                      duration: String(throttleDuration),
                    })}
                    disabled={running === "throttle"}
                    className="flex items-center gap-2 px-4 py-2 bg-[#FFB300] hover:bg-[#E6A200] disabled:opacity-50 text-black rounded-lg transition-colors"
                  >
                    {running === "throttle" && <Loader2 size={14} className="animate-spin" />}
                    Apply Throttle
                  </button>
                  <div className="px-4 py-2 bg-[#F8FAFC] rounded-lg text-sm text-[#FFB300]">
                    Impact: MEDIUM — Increased latency
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Simulate Load */}
          <div className="bg-white rounded-lg border border-[#2563EB]/30 p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-[#2563EB]/20 rounded-lg">
                <TestTube className="w-6 h-6 text-[#2563EB]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg text-[#111827] mb-2">Simulate Load</h3>
                <p className="text-sm text-[#6B7280] mb-4">
                  Instructs the worker to generate synthetic CPU/GPU load for stress testing.
                </p>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm text-[#6B7280] mb-2">Concurrent Requests</label>
                    <input
                      type="number"
                      value={loadConcurrent}
                      min={1}
                      max={20}
                      onChange={e => setLoadConcurrent(Number(e.target.value))}
                      className="w-full px-4 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-[#111827]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-[#6B7280] mb-2">Duration (seconds)</label>
                    <input
                      type="number"
                      value={loadDuration}
                      onChange={e => setLoadDuration(Number(e.target.value))}
                      className="w-full px-4 py-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg text-[#111827]"
                    />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => runCommand("load_test", "simulate_load", {
                      concurrent: String(loadConcurrent),
                      duration: String(loadDuration),
                    })}
                    disabled={running === "load_test"}
                    className="flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white rounded-lg transition-colors"
                  >
                    {running === "load_test" && <Loader2 size={14} className="animate-spin" />}
                    Start Load Test
                  </button>
                  <div className="px-4 py-2 bg-[#F8FAFC] rounded-lg text-sm text-[#2563EB]">
                    Impact: MEDIUM — Worker under stress
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Force State Report */}
          <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-[#00C853]/20 rounded-lg">
                <Activity className="w-6 h-6 text-[#00C853]" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg text-[#111827] mb-2">Force State Report</h3>
                <p className="text-sm text-[#6B7280] mb-4">
                  Requests an immediate diagnostic ping from the worker. Returns current system snapshot.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => runCommand("force_report", "ping")}
                    disabled={running === "force_report"}
                    className="flex items-center gap-2 px-4 py-2 bg-[#00C853] hover:bg-[#00A844] disabled:opacity-50 text-black rounded-lg transition-colors"
                  >
                    {running === "force_report" && <Loader2 size={14} className="animate-spin" />}
                    Request Report
                  </button>
                  <div className="px-4 py-2 bg-[#F8FAFC] rounded-lg text-sm text-[#6B7280]">
                    Impact: None — diagnostic only
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
