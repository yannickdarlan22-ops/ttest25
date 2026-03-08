import { motion } from "motion/react";
import { Link, useNavigate } from "react-router";
import { Cpu, HardDrive, Activity, AlertTriangle, Layers, Thermometer, Zap } from "lucide-react";
import { cn } from "./ui/utils";

interface WorkerCardProps {
  worker: {
    id: string;
    name: string;
    platform: "mac" | "windows" | "linux";
    networkType: "lan" | "wan";
    workerType: "primary" | "secondary";
    status: "running" | "draining" | "crashed" | "offline" | "starting";
    cpu: number;
    ram: number;
    ramAvailable: number;
    gpu: number;
    gpuTemp: number;
    activeInferences: number;
    maxParallel: number;
    tokensPerSec: number;
    errorRate: number;
    latencyP50: number;
    latencyP95: number;
    latencyP99: number;
    latencyToLb: number;
    loadedModels: string[];
    diskModels: string[];
    profile: "balanced" | "performance" | "economy" | "maintenance";
    lastHeartbeat: string;
    _rawStatus?: string;
    ip_address?: string;
    mac_address?: string;
  };
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onEject?: (id: string) => void;
}

const statusConfig = {
  running: { color: "text-[#16A34A]", bg: "bg-[#16A34A]/20", label: "RUNNING" },
  draining: { color: "text-[#D97706]", bg: "bg-[#D97706]/20", label: "DRAINING" },
  crashed: { color: "text-[#DC2626]", bg: "bg-[#DC2626]/20", label: "CRASHED" },
  offline: { color: "text-[#6B7280]", bg: "bg-[#6B7280]/20", label: "OFFLINE" },
  starting: { color: "text-[#2563EB]", bg: "bg-[#2563EB]/20", label: "PENDING" },
};

const platformConfig = {
  mac: { emoji: "🍎", label: "Mac" },
  windows: { emoji: "🪟", label: "Windows" },
  linux: { emoji: "🐧", label: "Linux" },
};

export function WorkerCard({ worker, onApprove, onReject, onEject }: WorkerCardProps) {
  const navigate = useNavigate();
  const status = statusConfig[worker.status];
  const platform = platformConfig[worker.platform];

  const getMetricColor = (value: number, thresholds: [number, number]) => {
    if (value < thresholds[0]) return "text-[#16A34A]";
    if (value < thresholds[1]) return "text-[#D97706]";
    return "text-[#DC2626]";
  };

  return (
    <motion.div whileHover={{ scale: 1.01 }} transition={{ duration: 0.2 }} className="bg-white rounded-lg border border-[#E5E7EB] p-4 space-y-3 cursor-pointer overflow-hidden" onClick={() => navigate(`/worker/${worker.id}`)}>
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-semibold text-[#111827] flex items-center gap-2 min-w-0"><span className="shrink-0">{platform.emoji}</span><span className="truncate">{worker.name}</span></h3>
          <p className="text-xs text-[#6B7280] mt-1 truncate">{platform.label} • {worker.networkType.toUpperCase()} • {worker.workerType}</p>
        </div>
        <span className={cn("px-2 py-1 text-xs rounded font-medium", status.bg, status.color)}>{status.label}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="bg-[#F8FAFC] rounded p-2"><div className="flex items-center gap-1 text-[#6B7280] mb-1"><Cpu className="w-3 h-3" />CPU</div><div className={cn("font-semibold", getMetricColor(worker.cpu, [70, 90]))}>{worker.cpu}%</div></div>
        <div className="bg-[#F8FAFC] rounded p-2"><div className="flex items-center gap-1 text-[#6B7280] mb-1"><HardDrive className="w-3 h-3" />RAM</div><div className={cn("font-semibold", getMetricColor(worker.ram, [75, 90]))}>{worker.ram}%</div></div>
        <div className="bg-[#F8FAFC] rounded p-2"><div className="flex items-center gap-1 text-[#6B7280] mb-1"><Thermometer className="w-3 h-3" />GPU Temp</div><div className={cn("font-semibold", getMetricColor(worker.gpuTemp, [70, 85]))}>{worker.gpuTemp}°C</div></div>
        <div className="bg-[#F8FAFC] rounded p-2"><div className="flex items-center gap-1 text-[#6B7280] mb-1"><Activity className="w-3 h-3" />Latency</div><div className={cn("font-semibold", getMetricColor(worker.latencyP95, [500, 1000]))}>{worker.latencyP95}ms</div></div>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex justify-between items-center"><span className="text-[#6B7280] flex items-center gap-1"><Zap className="w-3 h-3" />Active Inferences</span><span className="text-[#111827]">{worker.activeInferences}/{worker.maxParallel}</span></div>
        <div className="flex justify-between items-center"><span className="text-[#6B7280]">Tokens/sec</span><span className="text-[#16A34A] font-medium">{worker.tokensPerSec}</span></div>
        <div className="flex justify-between items-center"><span className="text-[#6B7280] flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Error Rate</span><span className={cn("font-medium", worker.errorRate < 1 ? "text-[#16A34A]" : worker.errorRate < 5 ? "text-[#D97706]" : "text-[#DC2626]")}>{worker.errorRate}%</span></div>
      </div>

      <div className="pt-2 border-t border-[#E5E7EB]">
        <div className="flex items-center justify-between text-xs mb-2"><span className="text-[#6B7280] flex items-center gap-1"><Layers className="w-3 h-3" />Models ({worker.loadedModels.length})</span><span className="text-[#6B7280]">/{worker.diskModels.length} on disk</span></div>
        <div className="flex flex-wrap gap-1">
          {worker.loadedModels.slice(0, 2).map((model) => (<span key={model} className="px-2 py-0.5 bg-[#0EA5E9]/20 text-[#0EA5E9] text-xs rounded">{model}</span>))}
          {worker.loadedModels.length > 2 && <span className="px-2 py-0.5 bg-[#F8FAFC] text-[#6B7280] text-xs rounded">+{worker.loadedModels.length - 2}</span>}
        </div>
      </div>

      <div className="pt-3 border-t border-[#E5E7EB] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("px-2 py-0.5 text-xs rounded shrink-0", worker.profile === "performance" ? "bg-[#16A34A]/20 text-[#16A34A]" : worker.profile === "economy" ? "bg-[#D97706]/20 text-[#D97706]" : worker.profile === "maintenance" ? "bg-[#DC2626]/20 text-[#DC2626]" : "bg-[#0EA5E9]/20 text-[#0EA5E9]")}>{worker.profile.toUpperCase()}</span>
          <span className="text-xs text-[#6B7280] truncate">{worker.lastHeartbeat}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={(e) => { e.stopPropagation(); onApprove?.(worker.id); }} className="px-2 py-1 text-xs rounded bg-[#00C853] text-[#111827]">Approve</button>
          <button onClick={(e) => { e.stopPropagation(); onReject?.(worker.id); }} className="px-2 py-1 text-xs rounded bg-[#FFB300] text-[#111827]">Reject</button>
          <button onClick={(e) => { e.stopPropagation(); onEject?.(worker.id); }} className="px-2 py-1 text-xs rounded bg-[#FF3D00] text-white">Eject</button>
          <Link to={`/worker/${worker.id}`} onClick={(e)=>e.stopPropagation()} className="px-3 py-1.5 text-xs bg-[#2563EB] text-white rounded hover:bg-[#1D4ED8] transition-colors">Details →</Link>
        </div>
      </div>
    </motion.div>
  );
}


