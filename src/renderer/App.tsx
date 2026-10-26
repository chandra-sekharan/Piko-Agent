import { useEffect, useState } from 'react';
import './styles/global.css';
import SetupChoice from './components/setupchoice/Setupchoice';
import OllamaConfigure from './components/ollamaconfigure/OllamaConfigure';
import Dashboard from './components/dashboard/Dashboard';
import PikoBot from './components/pikobot/PikoBot';
import type { AppSettings } from './piko';

// Which full-screen view is currently showing.
// 'choice' - the "how should Piko think" picker (Ollama vs. API key); an API key finishes setup right there
// 'ollama-setup' - the step-by-step Ollama install wizard
// 'dashboard' - the main app, once setup has been completed
type View = 'choice' | 'ollama-setup' | 'dashboard';

// The floating desktop companion loads this same page with `#piko`.
const isPikoWindow = window.location.hash === '#piko';

const App = () => (isPikoWindow ? <PikoBot /> : <MainApp />);

const MainApp = () => {
  // `null` until the saved settings have loaded, so we don't flash the setup
  // screen for users who already finished it.
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [view, setView] = useState<View>('choice');

  useEffect(() => {
    window.piko.settings
      .get()
      .then((saved) => {
        setSettings(saved);
        setView(saved.setupComplete ? 'dashboard' : 'choice');
      })
      .catch(() => {
        setSettings({ setupComplete: false, activeModel: null, provider: 'ollama' });
      });
  }, []);

  const handleSetupFinished = async (modelName: string, provider = 'ollama') => {
    setSettings(await window.piko.settings.completeSetup(modelName, provider));
    setView('dashboard');
  };

  const handleRerunSetup = async () => {
    setSettings(await window.piko.settings.resetSetup());
    setView('choice');
  };

  if (!settings) {
    return <main className="min-h-screen bg-white" />;
  }

  return (
    <main className="relative min-h-screen bg-white">
      {view === 'choice' && (
        <SetupChoice onSetupOllama={() => setView('ollama-setup')} onApiConnected={handleSetupFinished} />
      )}

      {view === 'ollama-setup' && (
        <OllamaConfigure
          onBack={() => setView('choice')}
          onFinish={handleSetupFinished}
        />
      )}

      {view === 'dashboard' && (
        <Dashboard settings={settings} onRerunSetup={handleRerunSetup} />
      )}
    </main>
  );
}

export default App;
