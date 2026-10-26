import { X } from "lucide-react";
import ProgressBar from "./progressBar";

function ProgressPanel({
  message,
  progress,
  onCancel,
}: {
  message: string;
  progress?: number;
  onCancel?: () => void;
}) {
  return (
    <div className="space-y-1.5 rounded-md border border-[#E4E0EA] bg-[#F8F7FB] px-3 py-2.5">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ProgressBar progress={progress} />
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel"
            title="Cancel"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] text-[#716C79] transition hover:bg-red-50 hover:text-red-500"
          >
            <X size={12} strokeWidth={2.4} />
          </button>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 font-mono text-[9px] text-[#716C79]">
        <span>{message}</span>
        {progress !== undefined && (
          <span className="font-semibold text-[#45414E]">{progress}%</span>
        )}
      </div>
    </div>
  );
}

export default ProgressPanel;
