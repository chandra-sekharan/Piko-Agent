import { CheckCircle2, Loader2, XCircle } from "lucide-react";

const BADGES = {
  installing: { icon: Loader2, label: "Installing...", style: "border-[#DED9E5] bg-[#F8F7FB] text-[#716C79]" },
  checking: { icon: Loader2, label: "Checking...", style: "border-[#DED9E5] bg-[#F8F7FB] text-[#716C79]" },
  installed: { icon: CheckCircle2, label: "Installed", style: "border-emerald-200 bg-emerald-50 text-emerald-500" },
  missing: { icon: XCircle, label: "Not Installed", style: "border-red-200 bg-red-50 text-red-500" },
};

function InstallStatusBadge({
  installed,
  installing,
}: {
  installed: boolean | null;
  installing: boolean;
}) {
  let badge = BADGES.missing;
  if (installing) badge = BADGES.installing;
  else if (installed === null) badge = BADGES.checking;
  else if (installed) badge = BADGES.installed;

  const Icon = badge.icon;

  return (
    <span
      className={`flex items-center gap-1 rounded-[3px] border px-[6px] py-[3px] font-mono text-[8px] ${badge.style}`}
    >
      <Icon size={8} strokeWidth={2.5} className={Icon === Loader2 ? "animate-spin" : undefined} />
      {badge.label}
    </span>
  );
}

export default InstallStatusBadge;
