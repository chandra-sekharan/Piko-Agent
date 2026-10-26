import { CheckCircle2, Loader2, XCircle } from "lucide-react";

function CheckRow({ label, state }: { label: string; state: boolean | null }) {
  return (
    <div className="flex h-[36px] items-center justify-between rounded-md border border-[#E4E0EA] bg-[#F8F7FB] px-3">
      <span className="text-[10px] font-medium text-[#45414E]">{label}</span>

      {state === null && <Loader2 size={13} strokeWidth={2.4} className="animate-spin text-[#9B96A3]" />}
      {state === true && <CheckCircle2 size={13} strokeWidth={2.4} className="text-emerald-500" />}
      {state === false && <XCircle size={13} strokeWidth={2.4} className="text-red-500" />}
    </div>
  );
}

export default CheckRow;
