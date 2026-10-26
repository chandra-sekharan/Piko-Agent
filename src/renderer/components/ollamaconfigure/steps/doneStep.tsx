import { PartyPopper } from "lucide-react";
import type { ModelOption } from "../../../piko";
import PrimaryButton from "../components/primaryButton";

function DoneStep({ model, onFinish }: { model: ModelOption; onFinish: () => void }) {
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E9E5F5]">
        <PartyPopper size={22} strokeWidth={2} className="text-[#6342ED]" />
      </div>

      <h2 className="text-[15px] font-semibold text-[#302C39]">You're all set!</h2>

      <p className="mt-1.5 max-w-[300px] text-[10px] leading-[1.5] text-[#716C79]">
        Ollama is installed and running with {model.label}. Piko can now think
        fully offline, right on this computer.
      </p>

      <div className="mt-5 w-full">
        <PrimaryButton onClick={onFinish}>Get Started</PrimaryButton>
      </div>
    </div>
  );
}

export default DoneStep;
