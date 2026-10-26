import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { InstallStatus, ModelOption } from "../../../piko";
import Notice from "../components/notice";
import PrimaryButton from "../components/primaryButton";
import ProgressPanel from "../components/progressPanel";
import StepHeading from "../components/stepHeading";

function ModelStep({ onNext }: { onNext: (model: ModelOption) => void }) {
  const [models, setModels] = useState<ModelOption[]>([]);
  const [installedModels, setInstalledModels] = useState<string[]>([]);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [pullStatus, setPullStatus] = useState<InstallStatus | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    window.piko.system.listModelOptions().then((options) => {
      setModels(options);
      // Pre-select the first model so the user only has one click to make.
      setSelectedName((current) => current ?? options[0]?.name ?? null);
    });

    window.piko.system.listInstalledModels().then(setInstalledModels);
  }, []);

  // Returning the unsubscribe stops a second listener piling up each time this step opens.
  useEffect(() => {
    return window.piko.system.onPullModelStatus((status) => {
      setPullStatus(status);
      if (status.state === "done" || status.state === "failed") {
        setDownloading(false);
      }
    });
  }, []);

  const isDownloaded = (name: string) =>
    installedModels.some((installed) => installed.startsWith(name));

  const selectedModel = models.find((m) => m.name === selectedName) ?? null;
  const selectedDownloaded = selectedModel !== null && isDownloaded(selectedModel.name);

  const handleContinue = () => {
    if (!selectedModel) return;

    // Already have it? Skip straight to verification.
    if (selectedDownloaded) {
      onNext(selectedModel);
      return;
    }

    setDownloading(true);
    setPullStatus(null);
    window.piko.system
      .pullModel(selectedModel.name)
      .then(() => onNext(selectedModel))
      .catch(() => setDownloading(false));
  };

  let buttonLabel = "Download & Continue";
  if (downloading) buttonLabel = "Downloading...";
  else if (selectedDownloaded) buttonLabel = "Continue";

  return (
    <div>
      <StepHeading
        title="Choose a model"
        description="This is the AI model that will run on your computer. Small local models can struggle with long tasks like sending a message; a cloud model (Gemini, OpenAI…) does them better."
      />

      <div className="space-y-1.5">
        {models.map((model) => {
          const isSelected = model.name === selectedName;

          return (
            <button
              key={model.name}
              type="button"
              disabled={downloading}
              onClick={() => setSelectedName(model.name)}
              className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left transition disabled:cursor-not-allowed ${
                isSelected
                  ? "border-[#6342ED] bg-[#F5F2FE]"
                  : "border-[#E4E0EA] bg-[#F8F7FB] hover:border-[#CFC9DA]"
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-medium text-[#38333F]">{model.label}</span>
                  <span className="font-mono text-[8px] text-[#9B96A3]">{model.size}</span>
                  {isDownloaded(model.name) && (
                    <span className="rounded-[3px] bg-emerald-50 px-[5px] py-[1px] font-mono text-[7px] text-emerald-600">
                      Downloaded
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[9px] text-[#716C79]">{model.description}</p>
              </div>

              <div
                className={`ml-3 h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                  isSelected ? "border-[#6342ED] bg-[#6342ED]" : "border-[#DED9E5]"
                }`}
              />
            </button>
          );
        })}
      </div>

      {downloading && (
        <div className="mt-3">
          <ProgressPanel
            message={pullStatus?.message ?? `Downloading ${selectedModel?.label}...`}
            progress={pullStatus?.progress}
          />
        </div>
      )}

      {pullStatus?.state === "failed" && (
        <div className="mt-3">
          <Notice tone="error">{pullStatus.message}</Notice>
        </div>
      )}

      <div className="mt-5">
        <PrimaryButton
          onClick={handleContinue}
          disabled={!selectedModel || downloading}
          icon={downloading ? undefined : ArrowRight}
        >
          {buttonLabel}
        </PrimaryButton>
      </div>
    </div>
  );
}

export default ModelStep;
