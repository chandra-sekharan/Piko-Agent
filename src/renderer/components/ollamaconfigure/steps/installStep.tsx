import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Download, XCircle } from "lucide-react";
import type { HardwareStatus, InstallStatus } from "../../../piko";
import InstallStatusBadge from "../components/installStatusBadge";
import Notice from "../components/notice";
import PrimaryButton from "../components/primaryButton";
import ProgressPanel from "../components/progressPanel";
import StepHeading from "../components/stepHeading";

function InstallStep({ onBack, onNext }: { onBack: () => void; onNext: () => void }) {
  // `null` means "still checking", true/false is the real answer.
  const [installed, setInstalled] = useState<boolean | null>(null);
  const [hardware, setHardware] = useState<HardwareStatus | null>(null);
  const [installStatus, setInstallStatus] = useState<InstallStatus | null>(null);
  const [installing, setInstalling] = useState(false);

  // On mount, find out whether Ollama is already there and whether this
  // machine even meets the minimum hardware requirements.
  useEffect(() => {
    window.piko.system.checkOllama().then(setInstalled).catch(() => setInstalled(false));

    window.piko.system
      .getHardware()
      .then(setHardware)
      .catch(() => setHardware({ totalMemGB: 0, cpuCores: 0, meetsRequirements: false }));
  }, []);

  // Listen for install progress events from the main process. This is set up
  // once and just ignores events until the user actually starts an install.
  useEffect(() => {
    return window.piko.system.onInstallOllamaStatus((status) => {
      setInstallStatus(status);

      if (status.state === "done") setInstalled(true);
      if (status.state === "done" || status.state === "failed" || status.state === "cancelled") {
        setInstalling(false);
      }
    });
  }, []);

  const handleInstall = () => {
    setInstalling(true);
    setInstallStatus(null);
    // Failure is already reflected through onInstallOllamaStatus above.
    window.piko.system.installOllama().catch(() => setInstalling(false));
  };

  return (
    <div>
      <StepHeading
        title="Install Ollama"
        description="Ollama runs AI models locally on this computer. It's free and open source."
      />

      <div className="space-y-2">
        <div className="flex h-[38px] items-center justify-between rounded-md border border-[#E4E0EA] bg-[#F8F7FB] px-3">
          <span className="text-[10px] font-medium text-[#45414E]">Ollama</span>
          <InstallStatusBadge installed={installed} installing={installing} />
        </div>

        {hardware && !hardware.meetsRequirements && (
          <div className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[9px] text-amber-700">
            <XCircle size={11} strokeWidth={2} />
            This machine has {hardware.totalMemGB}GB RAM - Ollama recommends at least 8GB for
            smooth performance. You can still continue.
          </div>
        )}

        {installing && (
          <ProgressPanel
            message={installStatus?.message ?? "Installing Ollama..."}
            progress={installStatus?.progress}
            onCancel={() => window.piko.system.cancelInstallOllama()}
          />
        )}

        {installStatus?.state === "failed" && <Notice tone="error">{installStatus.message}</Notice>}
        {installStatus?.state === "cancelled" && <Notice tone="info">{installStatus.message}</Notice>}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-[#DED9E5] text-[#595361] transition hover:bg-[#F8F6FB]"
        >
          <ArrowLeft size={13} strokeWidth={2.2} />
        </button>

        {installed ? (
          <PrimaryButton onClick={onNext} icon={ArrowRight}>
            Continue
          </PrimaryButton>
        ) : (
          <PrimaryButton
            onClick={handleInstall}
            disabled={installing}
            icon={installing ? undefined : Download}
          >
            {installing ? "Installing..." : "Install Ollama"}
          </PrimaryButton>
        )}
      </div>
    </div>
  );
}

export default InstallStep;
