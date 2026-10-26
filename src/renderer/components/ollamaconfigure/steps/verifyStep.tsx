import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ModelOption } from "../../../piko";
import ChatPlayground from "../components/chatPlayground";
import CheckRow from "../components/checkRow";
import PrimaryButton from "../components/primaryButton";
import StepHeading from "../components/stepHeading";

function VerifyStep({ model, onNext }: { model: ModelOption; onNext: () => void }) {
  // `null` means "not known yet", true/false is the real answer.
  const [serviceOk, setServiceOk] = useState<boolean | null>(null);
  const [modelOk, setModelOk] = useState<boolean | null>(null);
  // The model only counts as verified once it has answered in the playground.
  const [responded, setResponded] = useState<boolean | null>(null);

  useEffect(() => {
    window.piko.system.checkOllama().then(setServiceOk);

    window.piko.system
      .listInstalledModels()
      .then((installed) => setModelOk(installed.some((name) => name.startsWith(model.name))));
  }, [model.name]);

  const checksPassed = serviceOk === true && modelOk === true;

  let buttonLabel = "Send a message to continue";
  if (serviceOk === null || modelOk === null) buttonLabel = "Checking...";
  else if (!checksPassed) buttonLabel = "Checks failed";
  else if (responded) buttonLabel = "Finish Setup";

  return (
    <div>
      <StepHeading
        title="Say hello to your model"
        description={`Send a message to make sure ${model.label} is up and responding.`}
      />

      <div className="space-y-2">
        <CheckRow label="Ollama service running" state={serviceOk} />
        <CheckRow label={`"${model.label}" model available`} state={modelOk} />
        <CheckRow label="Model responds" state={responded} />
      </div>

      {checksPassed && (
        // Once it has answered, a later failure doesn't undo that.
        <ChatPlayground model={model} onReply={(ok) => setResponded((current) => current || ok)} />
      )}

      <div className="mt-5">
        <PrimaryButton onClick={onNext} disabled={responded !== true} icon={ArrowRight}>
          {buttonLabel}
        </PrimaryButton>
      </div>
    </div>
  );
}

export default VerifyStep;
