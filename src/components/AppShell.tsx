import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  Compass,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  Sun,
  SunMedium,
  TrendingUp,
  X,
} from 'lucide-react';
import type { NavSection, ThemeMode, TrackerAccount } from '../types/tracker';
import { getAccountInitials } from '../utils/trackerLogic';

interface AppShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  dailyCounterLabel: string;
  sundayCounterLabel: string;
  activeAccount: TrackerAccount;
  accountCount: number;
  onOpenAccounts: () => void;
  children: ReactNode;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  mobilePrimary?: boolean;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, mobilePrimary: true },
  { id: 'daily', label: 'Daily', icon: CheckSquare, mobilePrimary: true },
  { id: 'sunday', label: 'Sunday', icon: SunMedium, mobilePrimary: true },
  { id: 'growth', label: 'Growth', icon: TrendingUp },
  { id: 'topics', label: 'Topics', icon: Compass },
  { id: 'calendar', label: 'Calendar', icon: Calendar, mobilePrimary: true },
  { id: 'statistics', label: 'Statistics', icon: BarChart3 },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  dailyCounterLabel,
  sundayCounterLabel,
  activeAccount,
  accountCount,
  onOpenAccounts,
  children,
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryMobile = NAV_ITEMS.filter((i) => i.mobilePrimary);
  const secondaryMobile = NAV_ITEMS.filter((i) => !i.mobilePrimary);
  const isSecondaryActive = secondaryMobile.some((i) => i.id === activeSection);

  const handleNav = (section: NavSection) => {
    onSelectSection(section);
    setMoreOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f4f5f4] dark:bg-[#0e100f] text-[#151716] dark:text-[#eceeea] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-white dark:bg-[#141715] border-r border-[#e0e3de] dark:border-[#242926] z-30">
        <div className="px-5 py-6 border-b border-[#ecefe9] dark:border-[#202522]">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="text-left group cursor-pointer"
          >
            <div className="font-display text-[17px] font-bold tracking-tight text-[#151716] dark:text-[#eceeea] leading-tight">
              My Accountability
            </div>
            <div className="font-mono text-xs text-[#15803d] dark:text-[#4ade80] font-medium mt-0.5 tabular-nums">
              Tracker 2027
            </div>
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const rightLabel =
              item.id === 'daily'
                ? dailyCounterLabel
                : item.id === 'sunday'
                  ? sundayCounterLabel
                  : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#eaf5ee] dark:bg-[#18291f] text-[#14532d] dark:text-[#86efac]'
                    : 'text-[#545a56] dark:text-[#9ea5a0] hover:bg-[#f2f4f1] dark:hover:bg-[#1c201e] hover:text-[#151716] dark:hover:text-[#eceeea]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {rightLabel && (
                  <span className="font-mono text-[11px] tabular-nums opacity-80 shrink-0">
                    {rightLabel}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#ecefe9] dark:border-[#202522] space-y-1.5">
          <button
            type="button"
            onClick={onOpenAccounts}
            aria-label={`Switch account (currently ${activeAccount.name})`}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#e2e5df] dark:border-[#242926] hover:bg-[#eaede8] dark:hover:bg-[#1b201d] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                style={{ backgroundColor: activeAccount.color }}
              >
                {getAccountInitials(activeAccount.name)}
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-xs font-semibold truncate text-[#151716] dark:text-[#eceeea]">
                  {activeAccount.name}
                </span>
                <span className="block text-[10px] text-[#616763] dark:text-[#969d98]">
                  {activeAccount.kind === 'cloud' ? 'Cloud' : `${accountCount} account${accountCount === 1 ? '' : 's'}`}
                </span>
              </span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#616763] dark:text-[#969d98] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium text-[#545a56] dark:text-[#9ea5a0] hover:bg-[#f2f4f1] dark:hover:bg-[#1c201e] hover:text-[#151716] dark:hover:text-[#eceeea] transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Mobile Top Header */}
        <header className="lg:hidden sticky top-0 z-30 h-12 bg-white/95 dark:bg-[#141715]/95 backdrop-blur-md border-b border-[#e0e3de] dark:border-[#242926] px-4 flex items-center justify-between gap-2">
          <span className="font-display text-sm font-bold tracking-tight truncate">
            My Accountability Tracker 2027
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenAccounts}
              aria-label={`Switch account (${activeAccount.name})`}
              className="min-h-[34px] px-2 inline-flex items-center gap-1.5 rounded-lg border border-[#e2e5df] dark:border-[#262c28] bg-[#f4f5f4] dark:bg-[#0e100f] text-xs font-medium cursor-pointer"
            >
              <span
                className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                style={{ backgroundColor: activeAccount.color }}
              >
                {getAccountInitials(activeAccount.name)}
              </span>
              <span className="max-w-[72px] truncate">{activeAccount.name}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#f0f2ee] dark:hover:bg-[#202522] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-15 bg-white/95 dark:bg-[#141715]/95 backdrop-blur-md border-t border-[#e0e3de] dark:border-[#242926] grid grid-cols-5 items-center"
      >
        {primaryMobile.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-[#15803d] dark:text-[#4ade80]'
                  : 'text-[#626864] dark:text-[#969d98]'
              }`}
            >
              <Icon className="w-4.5 h-4.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
            isSecondaryActive || moreOpen
              ? 'text-[#15803d] dark:text-[#4ade80]'
              : 'text-[#626864] dark:text-[#969d98]'
          }`}
        >
          {moreOpen ? (
            <X className="w-4.5 h-4.5" aria-hidden="true" />
          ) : (
            <Menu className="w-4.5 h-4.5" aria-hidden="true" />
          )}
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-white dark:bg-[#171a18] border-t border-[#e0e3de] dark:border-[#2a2f2c] p-4 pb-6 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#d4d8d2] dark:bg-[#313733] mx-auto mb-2" />
            <div className="grid grid-cols-2 gap-2">
              {secondaryMobile.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`min-h-[48px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#eaf5ee] dark:bg-[#18291f] border-[#b7e1c4] dark:border-[#264b34] text-[#14532d] dark:text-[#86efac]'
                        : 'border-[#e4e7e2] dark:border-[#262b28] text-[#2a2e2b] dark:text-[#d5dad6]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
