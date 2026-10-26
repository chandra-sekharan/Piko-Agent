import { RotateCcw } from 'lucide-react';
import Card from '../components/card';
import PageHeader from '../components/pageHeader';

function SettingsPage({
  activeModel,
  onRerunSetup,
}: {
  activeModel: string | null;
  onRerunSetup: () => void;
}) {
  return (
    <div>
      <PageHeader title="Settings" description="Manage how Piko runs on this computer." />

      <Card className="max-w-[520px]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#38333F]">Active model</p>
            <p className="mt-0.5 font-mono text-[10px] text-[#716C79]">{activeModel ?? 'None'}</p>
          </div>
        </div>

        <div className="my-4 h-px bg-[#EEEAF2]" />

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium text-[#38333F]">Run setup again</p>
            <p className="mt-0.5 text-[10px] text-[#716C79]">
              Go back through the Ollama setup, e.g. to pick a different model.
            </p>
          </div>

          <button
            type="button"
            onClick={onRerunSetup}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#DED9E5] px-3 text-[11px] font-medium text-[#45414E] transition hover:bg-[#F8F6FB]"
          >
            <RotateCcw size={12} strokeWidth={2.4} />
            Run setup
          </button>
        </div>
      </Card>
    </div>
  );
}

export default SettingsPage;
