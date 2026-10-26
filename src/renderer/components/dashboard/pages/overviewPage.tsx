import { useEffect, useState } from 'react';
import { Activity, Boxes, ChartColumn, Cpu } from 'lucide-react';
import Card from '../components/card';
import PageHeader from '../components/pageHeader';
import PikoLauncher from '../components/pikoLauncher';
import StatCard from '../components/statCard';

function OverviewPage({ activeModel }: { activeModel: string | null }) {
  const [ollamaOk, setOllamaOk] = useState<boolean | null>(null);
  const [modelCount, setModelCount] = useState<number | null>(null);

  useEffect(() => {
    window.piko.system
      .checkOllama()
      .then(setOllamaOk)
      .catch(() => setOllamaOk(false));

    window.piko.system
      .listInstalledModels()
      .then((models) => setModelCount(models.length))
      .catch(() => setModelCount(0));
  }, []);

  return (
    <div>
      <PageHeader title="Dashboard" description="An overview of Piko on this computer." />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          icon={Activity}
          label="Ollama"
          value={ollamaOk === null ? 'Checking...' : ollamaOk ? 'Running' : 'Not available'}
          status={ollamaOk}
        />
        <StatCard icon={Cpu} label="Active model" value={activeModel ?? 'None'} />
        <StatCard
          icon={Boxes}
          label="Models downloaded"
          value={modelCount === null ? '...' : String(modelCount)}
        />
      </div>

      <Card className="mt-3">
        <div className="flex items-center gap-2">
          <ChartColumn size={14} strokeWidth={2.3} className="text-[#6342ED]" />
          <h2 className="text-[12px] font-semibold text-[#302C39]">Daily usage</h2>
        </div>
        <div className="mt-3 flex h-[160px] items-center justify-center rounded-md border border-dashed border-[#E4E0EA] bg-[#F8F7FB]">
          <p className="text-[10px] text-[#9B96A3]">Usage analytics will show up here.</p>
        </div>
      </Card>

      <PikoLauncher />
    </div>
  );
}

export default OverviewPage;
