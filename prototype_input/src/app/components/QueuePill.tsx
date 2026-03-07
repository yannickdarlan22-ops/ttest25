import { TrendingUp } from "lucide-react";

interface QueuePillProps {
  tier: "vip" | "premium" | "free";
  count: number;
  avgWaitTime: number;
  requestsPerMin: number;
}

export function QueuePill({ tier, count, avgWaitTime, requestsPerMin }: QueuePillProps) {
  const config = {
    vip: {
      label: "VIP",
      bgColor: "bg-gradient-to-br from-[#FFB300]/20 to-[#FF8F00]/20",
      borderColor: "border-[#FFB300]",
      textColor: "text-[#FFB300]",
      dotColor: "bg-[#FFB300]",
    },
    premium: {
      label: "PREMIUM",
      bgColor: "bg-gradient-to-br from-[#2563EB]/20 to-[#1D4ED8]/20",
      borderColor: "border-[#2563EB]",
      textColor: "text-[#2563EB]",
      dotColor: "bg-[#2563EB]",
    },
    free: {
      label: "FREE",
      bgColor: "bg-gradient-to-br from-[#6B7280]/20 to-[#6B6F88]/20",
      borderColor: "border-[#6B7280]",
      textColor: "text-[#6B7280]",
      dotColor: "bg-[#6B7280]",
    },
  };

  const { label, bgColor, borderColor, textColor, dotColor } = config[tier];

  return (
    <div className={`flex-1 ${bgColor} border ${borderColor} rounded-lg p-4`}>
      <div className="flex items-center justify-between mb-3">
        <span className={`text-sm font-semibold ${textColor}`}>{label}</span>
        <div className={`w-2 h-2 rounded-full ${dotColor} ${count > 0 ? "animate-pulse" : ""}`} />
      </div>
      
      <div className="space-y-2">
        <div>
          <div className="text-3xl font-bold text-[#111827]">{count}</div>
          <div className="text-xs text-[#6B7280]">requests waiting</div>
        </div>
        
        <div className="flex items-center justify-between pt-2 border-t border-white/10">
          <div>
            <div className="text-sm text-[#111827]">{avgWaitTime}ms</div>
            <div className="text-xs text-[#6B7280]">avg wait</div>
          </div>
          <div className="flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-[#6B7280]" />
            <div className="text-sm text-[#111827]">{requestsPerMin}/min</div>
          </div>
        </div>
      </div>
    </div>
  );
}


