import { useState } from 'react';
import Sidebar, { type DashboardPage } from '../Sidebar';
import type { AppSettings } from '../../piko';
import OverviewPage from './pages/overviewPage';
import NotesPage from './pages/notesPage';
import RemindersPage from './pages/remindersPage';
import SettingsPage from './pages/settingsPage';

interface DashboardProps {
  settings: AppSettings;
  onRerunSetup: () => void;
}

const Dashboard = ({ settings, onRerunSetup }: DashboardProps) => {
  const [page, setPage] = useState<DashboardPage>('dashboard');

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#252331]">
      <Sidebar activePage={page} onNavigate={setPage} />
      <main className="ml-[76px] px-8 py-7">
        {page === 'dashboard' && <OverviewPage activeModel={settings.activeModel} />}
        {page === 'reminders' && <RemindersPage />}

        {page === 'notes' && <NotesPage />}

        {page === 'settings' && (
          <SettingsPage activeModel={settings.activeModel} onRerunSetup={onRerunSetup} />
        )}
      </main>
    </div>
  );
};

export default Dashboard;
