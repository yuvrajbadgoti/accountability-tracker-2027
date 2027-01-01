import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Bell,
  Database,
  Download,
  Globe,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  RemindersState,
  ThemeMode,
  TrackerAccount,
  TrackerDatabaseSnapshot,
} from '../types/tracker';
import {
  buildCsvExport,
  buildExportBundle,
  formatFullDate,
  formatTimeZoneLabel,
  getAccountInitials,
  getDeviceTimeZone,
  getTimeZoneOptions,
  validateImportBundle,
} from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  settings: AppSettings;
  snapshot: TrackerDatabaseSnapshot;
  storageAvailable: boolean;
  activeAccount: TrackerAccount;
  accountCount: number;
  todayKey: string;
  activeDateKey: string;
  effectiveTimeZone: string;
  onOpenAccounts: () => void;
  onSaveTagline: (tagline: string) => void;
  onSaveTimeZone: (timeZone: string) => void;
  onSyncToToday: () => void;
  onToggleTheme: (mode: ThemeMode) => void;
  onUpdateReminders: (reminders: RemindersState) => void;
  onNotify: (title: string, message: string) => void;
  onImportSnapshot: (incoming: TrackerDatabaseSnapshot, mode: 'merge' | 'replace') => Promise<void>;
  onClearAllData: () => Promise<void>;
}

const REMINDER_META: {
  key: keyof RemindersState;
  label: string;
  hint: string;
}[] = [
  {
    key: 'daily',
    label: 'Daily habit reminder',
    hint: 'Sent every day at your selected time.',
  },
  {
    key: 'sunday',
    label: 'Sunday commitment reminder',
    hint: 'Sent every Sunday for content, research, and building.',
  },
  {
    key: 'evening',
    label: 'Evening review reminder',
    hint: 'Prompt to answer: "What did I actually accomplish today?"',
  },
];

function getNotificationStatus(): 'granted' | 'denied' | 'default' | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsView({
  settings,
  snapshot,
  storageAvailable,
  activeAccount,
  accountCount,
  todayKey,
  activeDateKey,
  effectiveTimeZone,
  onOpenAccounts,
  onSaveTagline,
  onSaveTimeZone,
  onSyncToToday,
  onToggleTheme,
  onUpdateReminders,
  onNotify,
  onImportSnapshot,
  onClearAllData,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [notifPermission, setNotifPermission] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(
    () => getNotificationStatus(),
  );
  const [importError, setImportError] = useState('');
  const [pendingImport, setPendingImport] = useState<TrackerDatabaseSnapshot | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [taglineDraft, setTaglineDraft] = useState(settings.customizations?.tagline ?? '');
  const [taglineSaved, setTaglineSaved] = useState(false);

  useEffect(() => {
    setTaglineDraft(settings.customizations?.tagline ?? '');
    setTaglineSaved(false);
  }, [activeAccount.id, settings.customizations?.tagline]);

  const handleSaveTaglineSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveTagline(taglineDraft.trim().slice(0, 140));
    setTaglineSaved(true);
    window.setTimeout(() => setTaglineSaved(false), 2200);
  };

  const handleRequestPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      onNotify('Notifications unavailable', 'Your browser does not support desktop notifications. In-app reminders remain active.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        onNotify('Notifications enabled', 'Browser alerts are now active for your enabled reminders.');
      } else {
        onNotify('Permission not granted', 'Reminders will appear as in-app alerts while the app is open.');
      }
    } catch {
      onNotify('Permission check failed', 'Reminders will fall back to in-app alerts.');
    }
  };

  const handleTestNotification = () => {
    onNotify(
      'My Accountability Tracker 2027',
      'Test reminder: What did you actually accomplish today?',
    );
  };

  const handleReminderField = (
    key: keyof RemindersState,
    patch: Partial<RemindersState[keyof RemindersState]>,
  ) => {
    onUpdateReminders({
      ...settings.reminders,
      [key]: {
        ...settings.reminders[key],
        ...patch,
      },
    });
  };

  const handleExportJson = () => {
    const bundle = buildExportBundle(snapshot);
    triggerFileDownload(
      JSON.stringify(bundle, null, 2),
      `accountability-tracker-2027-${todayKey}.json`,
      'application/json',
    );
    onNotify('JSON exported', 'Backup file downloaded with all local records.');
  };

  const handleExportCsv = () => {
    const csv = buildCsvExport(snapshot);
    triggerFileDownload(
      csv,
      `accountability-tracker-2027-${todayKey}.csv`,
      'text/csv;charset=utf-8',
    );
    onNotify('CSV exported', 'Spreadsheet export downloaded.');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const validated = validateImportBundle(raw);
      if (!validated) {
        setImportError('Invalid backup file. Please select a valid JSON export from My Accountability Tracker 2027.');
        return;
      }
      setImportMode('merge');
      setPendingImport(validated);
    } catch {
      setImportError('Could not read the selected file.');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    const toImport = pendingImport;
    setPendingImport(null);
    await onImportSnapshot(toImport, importMode);
  };

  const handleConfirmClear = async () => {
    setConfirmClearOpen(false);
    await onClearAllData();
  };

  const dailyCount = Object.keys(snapshot.dailyLogs).length;
  const sundayCount = Object.keys(snapshot.sundayLogs).length;
  const habitsCount = snapshot.customHabits.filter((h) => !h.archived).length;
  const topicsCount = snapshot.topics.length;
  const journalCount = Object.keys(snapshot.journals).length;
  const growthCount = (snapshot.growthEntries ?? []).length;

  const pendingDailyCount = pendingImport ? Object.keys(pendingImport.dailyLogs).length : 0;
  const pendingSundayCount = pendingImport ? Object.keys(pendingImport.sundayLogs).length : 0;
  const pendingTopicsCount = pendingImport ? pendingImport.topics.length : 0;
  const pendingJournalsCount = pendingImport ? Object.keys(pendingImport.journals).length : 0;
  const pendingGrowthCount = pendingImport ? (pendingImport.growthEntries ?? []).length : 0;

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <div className="text-xs text-[#616763] dark:text-[#969d98]">
          Settings · Accounts, reminders, theme, and backups
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Preferences & storage</h1>
      </section>

      {/* Active Account */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0"
              style={{ backgroundColor: activeAccount.color }}
            >
              {getAccountInitials(activeAccount.name)}
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold truncate">{activeAccount.name}</h2>
              <p className="text-xs text-[#616763] dark:text-[#969d98] truncate">
                {activeAccount.kind === 'cloud'
                  ? `${activeAccount.email || 'Google account'} · Synced to cloud`
                  : `Local profile · ${accountCount} account${accountCount === 1 ? '' : 's'} on this device`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAccounts}
            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] text-white whitespace-nowrap self-start sm:self-center cursor-pointer transition-colors"
          >
            Manage accounts
          </button>
        </div>

        <form
          onSubmit={handleSaveTaglineSubmit}
          className="pt-4 border-t border-[#eaede8] dark:border-[#202522] flex flex-col sm:flex-row sm:items-end gap-2.5"
        >
          <div className="flex-1 space-y-1">
            <label
              htmlFor="account-tagline-input"
              className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
            >
              Personal goal / tagline for {activeAccount.name}
            </label>
            <input
              id="account-tagline-input"
              type="text"
              maxLength={140}
              value={taglineDraft}
              onChange={(e) => {
                setTaglineDraft(e.target.value);
                if (taglineSaved) setTaglineSaved(false);
              }}
              placeholder="e.g., Ship one meaningful project every month in 2027"
              className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea]"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] bg-white dark:bg-[#171a18] hover:bg-[#f0f2ef] dark:hover:bg-[#212623] cursor-pointer whitespace-nowrap"
            >
              Save goal
            </button>
            {taglineSaved && (
              <span className="text-xs font-medium text-[#15803d] dark:text-[#4ade80]">
                Saved
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Date & Timezone */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#256348] dark:text-[#4eb37e]" aria-hidden="true" />
              <h2 className="text-base font-semibold">Date &amp; timezone</h2>
            </div>
            <p className="text-xs text-[#616763] dark:text-[#969d98]">
              Today is{' '}
              <span className="font-medium text-[#151716] dark:text-[#eceeea]">
                {formatFullDate(todayKey)}
              </span>{' '}
              ({formatTimeZoneLabel(effectiveTimeZone)}). Dates update automatically at midnight and
              whenever you reopen the app.
            </p>
          </div>

          <button
            type="button"
            onClick={onSyncToToday}
            disabled={activeDateKey === todayKey}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] bg-white dark:bg-[#171a18] hover:bg-[#f0f2ef] dark:hover:bg-[#212623] whitespace-nowrap self-start shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{activeDateKey === todayKey ? 'Synced to today' : 'Sync to today'}</span>
          </button>
        </div>

        <div className="space-y-1.5 max-w-md">
          <label
            htmlFor="account-timezone-select"
            className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
          >
            Location timezone
          </label>
          <select
            id="account-timezone-select"
            value={settings.customizations?.timeZone ?? ''}
            onChange={(e) => onSaveTimeZone(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea]"
          >
            <option value="">
              Automatic (device location — {formatTimeZoneLabel(getDeviceTimeZone())})
            </option>
            {getTimeZoneOptions().map((tz) => (
              <option key={tz} value={tz}>
                {formatTimeZoneLabel(tz)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Appearance */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">Theme</h2>
          <p className="text-xs text-[#616763] dark:text-[#969d98]">
            Choose between the default dark interface and optional light theme.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#e8ebe6] dark:bg-[#1a1f1c] rounded-lg self-start">
          <button
            type="button"
            onClick={() => onToggleTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
              settings.theme === 'dark'
                ? 'bg-white dark:bg-[#141715] text-[#151716] dark:text-[#eceeea] shadow-sm'
                : 'text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark
          </button>
          <button
            type="button"
            onClick={() => onToggleTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
              settings.theme === 'light'
                ? 'bg-white dark:bg-[#141715] text-[#151716] dark:text-[#eceeea] shadow-sm'
                : 'text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light
          </button>
        </div>
      </section>

      {/* Reminders & Browser Notifications */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#256348] dark:text-[#4eb37e]" />
              <h2 className="text-base font-semibold">Reminders & notifications</h2>
            </div>
            <p className="text-xs text-[#616763] dark:text-[#969d98]">
              Browser notification permission:{' '}
              <span className="font-mono font-medium text-[#151716] dark:text-[#eceeea]">
                {notifPermission}
              </span>
              {notifPermission === 'denied'
                ? '. Desktop alerts are blocked in browser settings — in-app alerts remain active.'
                : '. Alerts check every 30 seconds while this tab is open.'}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            {notifPermission === 'default' && (
              <button
                type="button"
                onClick={handleRequestPermission}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] text-white whitespace-nowrap cursor-pointer transition-colors"
              >
                Enable browser notifications
              </button>
            )}
            <button
              type="button"
              onClick={handleTestNotification}
              className="px-3 py-2 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] hover:bg-[#f0f2ef] dark:hover:bg-[#1c211e] whitespace-nowrap cursor-pointer transition-colors"
            >
              Send test notification
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#eaede8] dark:divide-[#202522]">
          {REMINDER_META.map(({ key, label, hint }) => {
            const cfg = settings.reminders[key];
            return (
              <div key={key} className="py-4 first:pt-2 last:pb-1 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg.enabled}
                      onChange={(e) => handleReminderField(key, { enabled: e.target.checked })}
                      className="mt-0.5 w-4 h-4 accent-[#256348] cursor-pointer"
                    />
                    <span>
                      <span className="block text-sm font-medium">{label}</span>
                      <span className="block text-xs text-[#616763] dark:text-[#969d98]">{hint}</span>
                    </span>
                  </label>

                  <div className="flex items-center gap-2 pl-7 sm:pl-0">
                    <label
                      htmlFor={`reminder-time-${key}`}
                      className="text-xs text-[#616763] dark:text-[#969d98]"
                    >
                      Time
                    </label>
                    <input
                      id={`reminder-time-${key}`}
                      type="time"
                      value={cfg.time}
                      onChange={(e) => handleReminderField(key, { time: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-mono bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea]"
                    />
                  </div>
                </div>

                <div className="pl-7">
                  <input
                    type="text"
                    value={cfg.message}
                    onChange={(e) => handleReminderField(key, { message: e.target.value })}
                    aria-label={`${label} message`}
                    placeholder="Reminder message"
                    className="w-full px-3 py-2 rounded-lg text-xs bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Storage & Backups */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#256348] dark:text-[#4eb37e]" />
            <h2 className="text-base font-semibold">IndexedDB storage & backups</h2>
          </div>
          <p className="text-xs text-[#616763] dark:text-[#969d98]">
            {storageAvailable
              ? 'All records are stored locally in your browser using IndexedDB. No backend is required and historical records are never automatically deleted.'
              : 'IndexedDB is currently unavailable in this browser session. Changes are held in memory; export JSON to keep a backup.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Daily logs', value: dailyCount },
            { label: 'Sunday logs', value: sundayCount },
            { label: 'Custom habits', value: habitsCount },
            { label: 'Topics', value: topicsCount },
            { label: 'Journals', value: journalCount },
            { label: 'Growth entries', value: growthCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#e6e8e4] dark:border-[#202522] p-3"
            >
              <div className="text-[11px] text-[#616763] dark:text-[#969d98]">{stat.label}</div>
              <div className="font-mono text-lg font-semibold tabular-nums mt-0.5">{stat.value}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] text-white cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] hover:bg-[#f0f2ef] dark:hover:bg-[#1c211e] cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] hover:bg-[#f0f2ef] dark:hover:bg-[#1c211e] cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importError && (
          <p role="alert" className="text-xs text-[#b42318] dark:text-[#f97066]">
            {importError}
          </p>
        )}

        <div className="pt-4 border-t border-[#eaede8] dark:border-[#202522] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-medium text-[#9f2b22] dark:text-[#f07b72]">
              Clear data for {activeAccount.name}
            </div>
            <p className="text-xs text-[#616763] dark:text-[#969d98]">
              Removes habits, daily logs, Sunday reviews, growth entries, topics, and journal entries for this account only. Other accounts stay untouched.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#e3b8b4] dark:border-[#4b2725] text-[#9f2b22] dark:text-[#f07b72] hover:bg-[#fef2f1] dark:hover:bg-[#2a1716] self-start cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear all data
          </button>
        </div>
      </section>

      {/* Import Confirmation Modal */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#171a18] border border-[#dcdfd9] dark:border-[#2a2f2c] p-6 space-y-5 shadow-2xl">
            <div className="space-y-2">
              <h2 id="import-dialog-title" className="text-lg font-semibold">
                Import JSON backup
              </h2>
              <p className="text-xs text-[#5c625e] dark:text-[#a2a8a4] leading-relaxed">
                Found {pendingDailyCount} daily logs · {pendingSundayCount} Sunday logs ·{' '}
                {pendingTopicsCount} topics · {pendingJournalsCount} journal entries ·{' '}
                {pendingGrowthCount} growth entries. Choose how to apply this backup:
              </p>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#d6dad4] dark:border-[#2c332f] cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="mt-0.5 accent-[#256348]"
                />
                <span className="text-xs">
                  <span className="block font-semibold text-[#151716] dark:text-[#eceeea]">
                    Merge with existing records
                  </span>
                  <span className="block text-[#616763] dark:text-[#969d98]">
                    Keeps your current history and adds or updates matching records from the file.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#d6dad4] dark:border-[#2c332f] cursor-pointer">
                <input
                  type="radio"
                  name="import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="mt-0.5 accent-[#b42318]"
                />
                <span className="text-xs">
                  <span className="block font-semibold text-[#151716] dark:text-[#eceeea]">
                    Replace all existing records
                  </span>
                  <span className="block text-[#616763] dark:text-[#969d98]">
                    Deletes current local data before restoring everything from the backup file.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] hover:bg-[#f0f2ef] dark:hover:bg-[#1c211e] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className={`px-4 py-2 rounded-lg text-xs font-medium text-white cursor-pointer ${
                  importMode === 'replace'
                    ? 'bg-[#b42318] hover:bg-[#991d14]'
                    : 'bg-[#256348] hover:bg-[#1f533c]'
                }`}
              >
                {importMode === 'replace' ? 'Replace & import' : 'Merge & import'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Delete all local data?"
        description="This permanently removes all daily checklists, Sunday reviews, growth entries, custom habits, research topics, and journal entries stored in IndexedDB. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Delete everything"
        danger
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
