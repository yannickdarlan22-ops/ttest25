import { CheckCircle, AlertTriangle, XCircle } from "lucide-react";

interface StatusBadgeProps {
  status: "ok" | "degraded" | "critical" | "offline";
  label?: string;
  showIcon?: boolean;
}

export function StatusBadge({ status, label, showIcon = true }: StatusBadgeProps) {
  const config = {
    ok: {
      icon: CheckCircle,
      text: "All OK",
      bgColor: "bg-[#00C853]/10",
      textColor: "text-[#00C853]",
      borderColor: "border-[#00C853]/30",
    },
    degraded: {
      icon: AlertTriangle,
      text: "Degraded",
      bgColor: "bg-[#FFB300]/10",
      textColor: "text-[#FFB300]",
      borderColor: "border-[#FFB300]/30",
    },
    critical: {
      icon: XCircle,
      text: "Critical",
      bgColor: "bg-[#FF3D00]/10",
      textColor: "text-[#FF3D00]",
      borderColor: "border-[#FF3D00]/30",
    },
    offline: {
      icon: XCircle,
      text: "Offline",
      bgColor: "bg-[#6B7280]/10",
      textColor: "text-[#6B7280]",
      borderColor: "border-[#6B7280]/30",
    },
  };

  const { icon: Icon, text, bgColor, textColor, borderColor } = config[status];

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${bgColor} ${borderColor}`}>
      {showIcon && <Icon className={`w-4 h-4 ${textColor}`} />}
      <span className={`text-sm ${textColor}`}>{label || text}</span>
    </div>
  );
}


