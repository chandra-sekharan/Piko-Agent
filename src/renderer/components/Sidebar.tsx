import { AlarmClock, LayoutDashboard, NotepadText, Settings, type LucideIcon } from 'lucide-react';
import Logo from '../assets/logo.png';

export type DashboardPage = 'dashboard' | 'reminders' | 'notes' | 'settings';

interface MenuItem {
  key: DashboardPage;
  label: string;
  icon: LucideIcon;
}

const MENU_ITEMS: MenuItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'reminders', label: 'Reminders', icon: AlarmClock },
  { key: 'notes', label: 'Notes', icon: NotepadText },
];

// Pinned to the bottom of the sidebar, away from the main sections.
const SETTINGS_ITEM: MenuItem = { key: 'settings', label: 'Settings', icon: Settings };

interface SidebarProps {
  activePage: DashboardPage;
  onNavigate: (page: DashboardPage) => void;
}

const Sidebar = ({ activePage, onNavigate }: SidebarProps) => {
  const renderItem = ({ key, label, icon: Icon }: MenuItem) => {
    const isActive = key === activePage;

    return (
      <button
        key={key}
        type="button"
        title={label}
        aria-label={label}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onNavigate(key)}
        className={`group flex h-11 w-11 items-center justify-center rounded-[13px] transition-all duration-200 ease-out active:scale-95 ${
          isActive
            ? 'bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)]'
            : 'hover:bg-black/[0.04]'
        }`}
      >
        <Icon
          size={19}
          strokeWidth={isActive ? 2.1 : 1.8}
          className={`transition-colors duration-200 ${
            isActive ? 'text-[#6342ED]' : 'text-black/45 group-hover:text-black/70'
          }`}
        />
      </button>
    );
  };

  return (
    <div className="sidebar fixed top-0 left-0 flex h-screen w-[76px] flex-col items-center border-r border-black/[0.06] bg-[#F5F5F7]/80 py-4 backdrop-blur-xl">
      <div className="mb-6 h-10 w-10 overflow-hidden rounded-[11px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06),0_0_0_1px_rgba(0,0,0,0.04)]">
        <img src={Logo} alt="Logo" className="h-full w-full object-contain p-1.5" />
      </div>

      <nav className="flex flex-1 flex-col items-center gap-1.5">
        {MENU_ITEMS.map(renderItem)}
      </nav>

      {renderItem(SETTINGS_ITEM)}
    </div>
  );
};

export default Sidebar;
