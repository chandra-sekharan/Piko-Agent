import { useState } from "react";
import { Brain } from "lucide-react";
import type { ModelOption } from "../../piko";
import StepIndicator, { type Step } from "./components/stepIndicator";
import InstallStep from "./steps/installStep";
import ModelStep from "./steps/modelStep";
import VerifyStep from "./steps/verifyStep";
import DoneStep from "./steps/doneStep";

interface OllamaConfigureProps {
  /** Called when the user backs out of setup before it's finished. */
  onBack: () => void;
  /** Called with the chosen model when the user clicks "Get Started" on the done screen. */
  onFinish: (modelName: string) => void;
}

const OllamaConfigure = ({ onBack, onFinish }: OllamaConfigureProps) => {
  const [step, setStep] = useState<Step>("install");

  // The model the user picked in step 2. Carried forward so step 3 knows
  // what to verify and the done screen can show a summary.
  const [selectedModel, setSelectedModel] = useState<ModelOption | null>(null);

  return (
    <div className="piko-background flex min-h-screen w-full flex-col text-[#252331]">
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="flex w-full max-w-[520px] flex-col items-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-[#D9D4E5] bg-[#E9E5F5]">
            <Brain size={23} strokeWidth={2.2} className="text-[#575160]" />
          </div>

          <h1 className="text-center text-[21px] font-semibold leading-tight tracking-[-0.02em] text-[#292531]">
            Set up Ollama
          </h1>

          <p className="mt-1 text-center text-[11px] text-[#686375]">
            A few quick steps and Piko will be ready to run fully offline.
          </p>

          {step !== "done" && <StepIndicator currentStep={step} />}

          <div className="mt-6 w-full rounded-lg border border-[#DDD9E6] bg-white p-5 shadow-[0_1px_3px_rgba(45,38,70,0.04)]">
            {step === "install" && (
              <InstallStep onBack={onBack} onNext={() => setStep("model")} />
            )}

            {step === "model" && (
              <ModelStep
                onNext={(model) => {
                  setSelectedModel(model);
                  setStep("verify");
                }}
              />
            )}

            {step === "verify" && selectedModel && (
              <VerifyStep model={selectedModel} onNext={() => setStep("done")} />
            )}

            {step === "done" && selectedModel && (
              <DoneStep model={selectedModel} onFinish={() => onFinish(selectedModel.name)} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default OllamaConfigure;
