import { CheckCircle2 } from "lucide-react";

export type Step = "install" | "model" | "verify" | "done";

const STEPS: { key: Step; label: string }[] = [
  { key: "install", label: "Install" },
  { key: "model", label: "Select Model" },
  { key: "verify", label: "Verify" },
];

function StepIndicator({ currentStep }: { currentStep: Step }) {
  const currentIndex = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <div className="mt-6 flex w-full max-w-[420px] items-center">
      {STEPS.map((s, index) => {
        const isComplete = index < currentIndex;
        const isActive = index === currentIndex;

        return (
          <div key={s.key} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold transition ${
                  isComplete
                    ? "bg-[#6342ED] text-white"
                    : isActive
                      ? "border-2 border-[#6342ED] text-[#6342ED]"
                      : "border border-[#DED9E5] text-[#9B96A3]"
                }`}
              >
                {isComplete ? <CheckCircle2 size={13} strokeWidth={2.4} /> : index + 1}
              </div>

              <span
                className={`text-[9px] font-medium ${
                  isActive || isComplete ? "text-[#38333F]" : "text-[#9B96A3]"
                }`}
              >
                {s.label}
              </span>
            </div>

            {index < STEPS.length - 1 && (
              <div
                className={`mx-2 mb-4 h-[2px] flex-1 rounded-full ${
                  isComplete ? "bg-[#6342ED]" : "bg-[#E4E0EA]"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default StepIndicator;
