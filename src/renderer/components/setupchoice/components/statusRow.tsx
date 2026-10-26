import { CheckCircle2, Loader2, LucideIcon, XCircle } from "lucide-react";

const STATUS = {
  checking: {
    label: "Checking...",
    icon: Loader2,
    className:
      "border-[#DED9E5] bg-[#F8F7FB] text-[#716C79]",
    iconClassName: "animate-spin",
  },
  fail: {
    label: "Not Installed",
    icon: XCircle,
    className:
      "border-red-200 bg-red-50 text-red-500",
    iconClassName: "",
  },
  pass: {
    label: "Ready",
    icon: CheckCircle2,
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-500",
    iconClassName: "",
  },
} as const;

type StatusKey = keyof typeof STATUS;

interface StatusRowProps {
  icon: LucideIcon;
  label: string;
  status: StatusKey;
  statusLabel?: string;
}
 function StatusRow({ icon: Icon, label, status, statusLabel }: StatusRowProps) {
  const config = STATUS[status];
  const StatusIcon = config.icon;

  return (
    <div className="flex h-[39px] items-center justify-between rounded-md border border-[#E4E0EA] bg-[#F8F7FB] px-3">
      <div className="flex items-center gap-2">
        <Icon
          size={11}
          strokeWidth={2}
          className="text-[#625D6B]"
        />

        <span className="text-[10px] font-medium text-[#45414E]">
          {label}
        </span>
      </div>

      <div
        className={`flex items-center gap-1 rounded-[3px] border px-[6px] py-[3px] font-mono text-[8px] ${config.className}`}
      >
        <StatusIcon size={8} strokeWidth={2.5} className={config.iconClassName} />
        {statusLabel ?? config.label}
      </div>
    </div>
  );
}

export default StatusRow;