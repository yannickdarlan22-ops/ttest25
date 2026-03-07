import { useEffect, useRef, useState } from "react";
import { getQueues, getWorkers, getConfig, updateConfig } from "../data/liveApi";
import { EMPTY_QUEUE_DATA, EMPTY_WORKERS, EMPTY_LB_CONFIG, LbConfig } from "../data/liveApi";
import { ArrowRight, Check } from "lucide-react";

export function LoadBalancer() {
  const [queueData, setQueueData] = useState<any>(EMPTY_QUEUE_DATA);
  const [workers, setWorkers] = useState<any[]>(EMPTY_WORKERS);
  const [config, setConfig] = useState<LbConfig>(EMPTY_LB_CONFIG);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const load = async () => {
      setQueueData(await getQueues());
      setWorkers(await getWorkers());
    };
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  // Load routing config once on mount
  useEffect(() => {
    getConfig().then(setConfig);
  }, []);

  const toggleRule = async (key: keyof LbConfig) => {
    const next = { ...config, [key]: !config[key] };
    setConfig(next);
    try {
      await updateConfig({ [key]: next[key] });
      setSavedKey(key);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => setSavedKey(null), 2000);
    } catch {
      // Revert on error
      setConfig(config);
    }
  };

  const activeWorkers = workers.filter((w) => w.status === "running" || w.status === "draining");

  const calculateScore = (worker: any) => {
    const latencyScore = Math.max(0, 100 - worker.latencyP50);
    const loadScore = Math.max(0, 100 - worker.cpu);
    const tempScore = Math.max(0, 100 - worker.gpuTemp);
    return Math.round((latencyScore + loadScore + tempScore) / 3);
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl text-[#111827] mb-2">Load Balancer</h1>
        <p className="text-[#6B7280]">Priority queues and routing configuration</p>
      </div>

      {/* Three Queue Columns */}
      <div className="grid grid-cols-3 gap-6">
        {/* VIP Queue */}
        <div className="bg-white rounded-lg border border-[#D97706]/30 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl text-[#D97706]">VIP Queue</h2>
            <div className="w-3 h-3 rounded-full bg-[#D97706] animate-pulse" />
          </div>
          
          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Queue Depth</span>
              <span className="text-2xl text-[#111827]">{queueData.vip.count}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Avg Wait Time</span>
              <span className="text-lg text-[#111827]">{queueData.vip.avgWaitTime}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Requests/min</span>
              <span className="text-lg text-[#111827]">{queueData.vip.requestsPerMin}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[#6B7280] mb-2">Queued Requests</div>
            {queueData.vip.requests.map((req) => (
              <div key={req.id} className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-[#6B7280]">{req.id}</span>
                  <span className="text-xs text-[#D97706]">{req.queuedAt}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#111827]">{req.textLength} chars</span>
                  <span className="text-[#6B7280]">~{req.estimatedWait}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Premium Queue */}
        <div className="bg-white rounded-lg border border-[#2563EB]/30 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl text-[#2563EB]">Premium Queue</h2>
            <div className="w-3 h-3 rounded-full bg-[#2563EB] animate-pulse" />
          </div>
          
          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Queue Depth</span>
              <span className="text-2xl text-[#111827]">{queueData.premium.count}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Avg Wait Time</span>
              <span className="text-lg text-[#111827]">{queueData.premium.avgWaitTime}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Requests/min</span>
              <span className="text-lg text-[#111827]">{queueData.premium.requestsPerMin}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[#6B7280] mb-2">Queued Requests</div>
            {queueData.premium.requests.map((req) => (
              <div key={req.id} className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-[#6B7280]">{req.id}</span>
                  <span className="text-xs text-[#2563EB]">{req.queuedAt}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#111827]">{req.textLength} chars</span>
                  <span className="text-[#6B7280]">~{req.estimatedWait}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Free Queue */}
        <div className="bg-white rounded-lg border border-[#6B7280]/30 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl text-[#6B7280]">Free Queue</h2>
            <div className="w-3 h-3 rounded-full bg-[#6B7280] animate-pulse" />
          </div>
          
          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Queue Depth</span>
              <span className="text-2xl text-[#111827]">{queueData.free.count}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Avg Wait Time</span>
              <span className="text-lg text-[#111827]">{queueData.free.avgWaitTime}ms</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#6B7280]">Requests/min</span>
              <span className="text-lg text-[#111827]">{queueData.free.requestsPerMin}</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[#6B7280] mb-2">Queued Requests</div>
            {queueData.free.requests.map((req) => (
              <div key={req.id} className="p-3 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono text-[#6B7280]">{req.id}</span>
                  <span className="text-xs text-[#6B7280]">{req.queuedAt}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#111827]">{req.textLength} chars</span>
                  <span className="text-[#6B7280]">~{req.estimatedWait}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Worker Scoring Table */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Worker Routing Scores</h2>
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-4 px-4 py-2 text-sm text-[#6B7280]">
            <div>Worker</div>
            <div>Type</div>
            <div className="text-right">Latency Score</div>
            <div className="text-right">Load Score</div>
            <div className="text-right">Temp Score</div>
            <div className="text-right">Composite Score</div>
            <div className="text-right">Status</div>
          </div>
          {activeWorkers
            .sort((a, b) => calculateScore(b) - calculateScore(a))
            .map((worker) => {
              const score = calculateScore(worker);
              const isBest = score === Math.max(...activeWorkers.map(calculateScore));
              const isWorst = score === Math.min(...activeWorkers.map(calculateScore));
              
              return (
                <div
                  key={worker.id}
                  className={`grid grid-cols-7 gap-4 px-4 py-3 rounded-lg border ${
                    isBest
                      ? "bg-[#16A34A]/10 border-[#16A34A]/30"
                      : isWorst
                      ? "bg-[#DC2626]/10 border-[#DC2626]/30"
                      : "bg-[#F8FAFC] border-[#E5E7EB]"
                  }`}
                >
                  <div className="text-[#111827]">{worker.name}</div>
                  <div>
                    <span
                      className={`px-2 py-0.5 text-xs rounded ${
                        worker.workerType === "primary"
                          ? "bg-[#2563EB]/20 text-[#2563EB]"
                          : "bg-[#6B7280]/20 text-[#6B7280]"
                      }`}
                    >
                      {worker.workerType}
                    </span>
                  </div>
                  <div className="text-right text-[#111827]">{Math.max(0, 100 - worker.latencyP50)}</div>
                  <div className="text-right text-[#111827]">{Math.max(0, 100 - worker.cpu)}</div>
                  <div className="text-right text-[#111827]">{Math.max(0, 100 - worker.gpuTemp)}</div>
                  <div
                    className={`text-right font-semibold ${
                      isBest ? "text-[#16A34A]" : isWorst ? "text-[#DC2626]" : "text-[#111827]"
                    }`}
                  >
                    {score}
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2 py-0.5 text-xs rounded ${
                        worker.status === "running"
                          ? "bg-[#16A34A]/20 text-[#16A34A]"
                          : "bg-[#D97706]/20 text-[#D97706]"
                      }`}
                    >
                      {worker.status}
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Routing Config */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] p-6">
        <h2 className="text-xl text-[#111827] mb-4">Routing Rules</h2>
        <div className="space-y-3">
          {([
            { key: "vip_enabled"     as const, label: "VIP",     color: "#D97706", desc: "Route to PRIMARY workers first, fallback to best score" },
            { key: "premium_enabled" as const, label: "PREMIUM",  color: "#2563EB", desc: "Route to worker with best composite score" },
            { key: "free_enabled"    as const, label: "FREE",     color: "#6B7280", desc: "Prefer SECONDARY workers, fallback to least loaded" },
          ] as const).map(({ key, label, color, desc }) => (
            <div
              key={key}
              className={`flex items-center gap-4 p-4 rounded-lg transition-opacity ${
                config[key] ? "bg-[#F8FAFC]" : "bg-[#F8FAFC] opacity-60"
              }`}
            >
              <span
                className="px-3 py-1 rounded text-sm"
                style={{ background: `${color}22`, color }}
              >
                {label}
              </span>
              <ArrowRight className="w-4 h-4 text-[#6B7280]" />
              <span className="text-[#111827]">{desc}</span>
              <label className="ml-auto flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="accent-[#2563EB]"
                  checked={config[key]}
                  onChange={() => toggleRule(key)}
                />
                <span className="text-sm text-[#6B7280]">
                  {config[key] ? "Enabled" : "Disabled"}
                </span>
                {savedKey === key && (
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                )}
              </label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}





