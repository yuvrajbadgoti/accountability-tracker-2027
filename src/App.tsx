import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { CalendarView } from './components/CalendarView';
import { DailyView } from './components/DailyView';
import { DashboardView } from './components/DashboardView';
import { JournalView } from './components/JournalView';
import { SettingsView } from './components/SettingsView';
import { StatisticsView } from './components/StatisticsView';
import { SundayView } from './components/SundayView';
import { TopicsView } from './components/TopicsView';
import {
  clearAllTrackerData,
  deleteDailyLog,
  deleteJournal,
  deleteTopic,
  importTrackerSnapshot,
  loadTrackerSnapshot,
  putCustomHabit,
  putDailyLog,
  putJournal,
  putSundayLog,
  putTopic,
  saveSettings,
} from './db/indexedDb';
import {
  ALL_SUNDAY_TASK_IDS,
  type AppSettings,
  type CustomHabit,
  type DailyLogRecord,
  type JournalEntry,
  type NavSection,
  type RemindersState,
  type SundayCategoryKey,
  type SundayLogRecord,
  type SundayTaskId,
  type ThemeMode,
  type TopicItem,
  type TrackerDatabaseSnapshot,
} from './types/tracker';
import {
  addDays,
  createDefaultSettings,
  createEmptyDailyLog,
  createEmptySundayLog,
  formatDateKey,
  formatShortDate,
  generateId,
  getActiveHabitsForDate,
  getSundayForDateKey,
  toggleDailyCheckbox,
  toggleSundayCheckbox,
  updateLinkedinMessages,
} from './utils/trackerLogic';

interface ToastState {
  id: number;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

function createEmptySnapshot(todayKey: string): TrackerDatabaseSnapshot {
  return {
    settings: createDefaultSettings(todayKey),
    customHabits: [],
    dailyLogs: {},
    sundayLogs: {},
    topics: [],
    journals: {},
  };
}

export default function App() {
  const todayKey = useMemo(() => formatDateKey(new Date()), []);
  const currentSundayKey = useMemo(() => getSundayForDateKey(todayKey), [todayKey]);

  const [snapshot, setSnapshot] = useState<TrackerDatabaseSnapshot>(() =>
    createEmptySnapshot(todayKey),
  );
  const [loaded, setLoaded] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(currentSundayKey);
  const [calendarMonthKey, setCalendarMonthKey] = useState<string>(`${todayKey.slice(0, 7)}-01`);
  const [calendarSelectedDateKey, setCalendarSelectedDateKey] = useState<string>(todayKey);
  const [journalDateKey, setJournalDateKey] = useState<string>(todayKey);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (title: string, message?: string, action?: { label: string; onAction: () => void }) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        title,
        message,
        actionLabel: action?.label,
        onAction: action?.onAction,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 4500);
    },
    [],
  );

  // Load initial snapshot from IndexedDB
  useEffect(() => {
    let active = true;
    loadTrackerSnapshot()
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        setStorageAvailable(true);
        const startDate = data.settings.activeDateKey || todayKey;
        setCalendarMonthKey(`${startDate.slice(0, 7)}-01`);
        setCalendarSelectedDateKey(startDate);
        setSelectedWeekKey(getSundayForDateKey(startDate));
        setJournalDateKey(startDate);
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setStorageAvailable(false);
        setLoaded(true);
        showToast(
          'IndexedDB unavailable',
          'Running in memory for this session. Export JSON to save backups.',
        );
      });

    return () => {
      active = false;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [todayKey, showToast]);

  // Sync Tailwind dark mode class
  useEffect(() => {
    document.documentElement.classList.toggle('dark', snapshot.settings.theme === 'dark');
  }, [snapshot.settings.theme]);

  const dispatchNotification = useCallback(
    (title: string, message: string) => {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body: message });
          return;
        } catch {
          // Fall back to in-app toast below
        }
      }
      showToast(title, message);
    },
    [showToast],
  );

  const persistSettings = useCallback((nextSettings: AppSettings) => {
    setSnapshot((prev) => ({ ...prev, settings: nextSettings }));
    saveSettings(nextSettings).catch(() => {
      setStorageAvailable(false);
    });
  }, []);

  // Reminder scheduler checking every 30s
  const settingsRef = useRef(snapshot.settings);
  settingsRef.current = snapshot.settings;

  useEffect(() => {
    if (!loaded) return;

    const checkReminders = () => {
      const now = new Date();
      const nowDateKey = formatDateKey(now);
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;
      const isSunday = now.getDay() === 0;

      const curSettings = settingsRef.current;
      const checks: { key: keyof RemindersState; title: string; allow: boolean }[] = [
        { key: 'daily', title: 'Daily Habits Reminder', allow: true },
        { key: 'sunday', title: 'Sunday Commitments Reminder', allow: isSunday },
        { key: 'evening', title: 'Evening Review Reminder', allow: true },
      ];

      let updatedFired: Record<string, string> | null = null;

      for (const item of checks) {
        const cfg = curSettings.reminders[item.key];
        if (!item.allow || !cfg.enabled || cfg.time !== currentTime) continue;
        if (curSettings.lastReminderFired[item.key] === nowDateKey) continue;

        dispatchNotification(item.title, cfg.message);
        updatedFired = {
          ...(updatedFired ?? curSettings.lastReminderFired),
          [item.key]: nowDateKey,
        };
      }

      if (updatedFired) {
        persistSettings({ ...curSettings, lastReminderFired: updatedFired });
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(timer);
  }, [loaded, dispatchNotification, persistSettings]);

  const activeDateKey = snapshot.settings.activeDateKey || todayKey;
  const activeHabits = useMemo(
    () => getActiveHabitsForDate(snapshot.customHabits, activeDateKey),
    [snapshot.customHabits, activeDateKey],
  );
  const currentDailyLog: DailyLogRecord =
    snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
  const currentSundayLog: SundayLogRecord =
    snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);

  const dailyTotalCount = Math.max(activeHabits.length, currentDailyLog.totalTasks);
  const dailyCounterLabel = `${currentDailyLog.completedIds.length}/${dailyTotalCount}`;
  const sundayCounterLabel = `${currentSundayLog.completedIds.length}/${ALL_SUNDAY_TASK_IDS.length}`;

  const handleSetTheme = (theme: ThemeMode) => {
    persistSettings({ ...snapshot.settings, theme });
  };

  const handleToggleTheme = () => {
    handleSetTheme(snapshot.settings.theme === 'dark' ? 'light' : 'dark');
  };

  const handleSelectActiveDate = (dateKey: string) => {
    persistSettings({ ...snapshot.settings, activeDateKey: dateKey });
  };

  const handleToggleDailyHabit = (habitId: string) => {
    const base =
      snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
    const updated = toggleDailyCheckbox(base, habitId, activeHabits.length);
    setSnapshot((prev) => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [activeDateKey]: updated },
    }));
    putDailyLog(updated).catch(() => setStorageAvailable(false));
  };

  const handleSetLinkedinMessages = (value: number) => {
    const base =
      snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
    const updated = updateLinkedinMessages(base, value);
    // Strict: totalTasks preserved, completedIds untouched (never auto-checks!)
    setSnapshot((prev) => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [activeDateKey]: updated },
    }));
    putDailyLog(updated).catch(() => setStorageAvailable(false));
  };

  const handleSaveDailyNote = (habitId: string, note: string) => {
    const base =
      snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
    const updated: DailyLogRecord = {
      ...base,
      totalTasks: Math.max(base.totalTasks, activeHabits.length),
      notes: { ...base.notes, [habitId]: note },
      updatedAt: new Date().toISOString(),
    };
    setSnapshot((prev) => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [activeDateKey]: updated },
    }));
    putDailyLog(updated).catch(() => setStorageAvailable(false));
  };

  const handleAddCustomHabit = (label: string, category: string) => {
    const newHabit: CustomHabit = {
      id: generateId('habit'),
      label,
      category: category || 'Personal',
      createdAt: activeDateKey,
      archived: false,
    };
    const nextHabits = [...snapshot.customHabits, newHabit];
    const nextTotal = getActiveHabitsForDate(nextHabits, activeDateKey).length;
    const existingLog = snapshot.dailyLogs[activeDateKey];
    const updatedLog: DailyLogRecord | null = existingLog
      ? { ...existingLog, totalTasks: Math.max(existingLog.totalTasks, nextTotal) }
      : null;

    setSnapshot((prev) => ({
      ...prev,
      customHabits: nextHabits,
      dailyLogs: updatedLog
        ? { ...prev.dailyLogs, [activeDateKey]: updatedLog }
        : prev.dailyLogs,
    }));
    putCustomHabit(newHabit).catch(() => setStorageAvailable(false));
    if (updatedLog) putDailyLog(updatedLog).catch(() => setStorageAvailable(false));
    showToast('Habit added', `"${label}" added starting ${formatShortDate(activeDateKey)}.`);
  };

  const handleArchiveCustomHabit = (habitId: string) => {
    const target = snapshot.customHabits.find((h) => h.id === habitId);
    if (!target) return;
    const archived: CustomHabit = { ...target, archived: true };
    setSnapshot((prev) => ({
      ...prev,
      customHabits: prev.customHabits.map((h) => (h.id === habitId ? archived : h)),
    }));
    putCustomHabit(archived).catch(() => setStorageAvailable(false));
    showToast('Habit archived', 'Previous daily records remain preserved.');
  };

  const handleResetForTomorrow = () => {
    const previousDateKey = activeDateKey;
    const nextDateKey = addDays(activeDateKey, 1);
    persistSettings({ ...snapshot.settings, activeDateKey: nextDateKey });
    showToast(
      `Ready for ${formatShortDate(nextDateKey)}`,
      `Your ${formatShortDate(previousDateKey)} record is saved in history.`,
      {
        label: 'Back',
        onAction: () => persistSettings({ ...settingsRef.current, activeDateKey: previousDateKey }),
      },
    );
  };

  const handleClearDay = () => {
    const nextDailyLogs = { ...snapshot.dailyLogs };
    delete nextDailyLogs[activeDateKey];
    setSnapshot((prev) => ({ ...prev, dailyLogs: nextDailyLogs }));
    deleteDailyLog(activeDateKey).catch(() => setStorageAvailable(false));
    showToast('Day cleared', `${formatShortDate(activeDateKey)} checklist was cleared.`);
  };

  const handleToggleSundayTask = (taskId: SundayTaskId) => {
    const base = snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);
    const updated = toggleSundayCheckbox(base, taskId);
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: updated },
    }));
    putSundayLog(updated).catch(() => setStorageAvailable(false));
  };

  const handleSaveSundayNote = (category: SundayCategoryKey, value: string) => {
    const base = snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);
    const updated: SundayLogRecord = {
      ...base,
      notes: { ...base.notes, [category]: value },
      updatedAt: new Date().toISOString(),
    };
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: updated },
    }));
    putSundayLog(updated).catch(() => setStorageAvailable(false));
  };

  const handleSelectDeepDiveTopic = (topicId: string) => {
    const base = snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);
    const updated: SundayLogRecord = {
      ...base,
      deepDiveTopicId: topicId,
      updatedAt: new Date().toISOString(),
    };
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: updated },
    }));
    putSundayLog(updated).catch(() => setStorageAvailable(false));
  };

  const handleResetSunday = () => {
    const cleared = createEmptySundayLog(selectedWeekKey);
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: cleared },
    }));
    putSundayLog(cleared).catch(() => setStorageAvailable(false));
    showToast('Sunday cleared', `${formatShortDate(selectedWeekKey)} commitments reset.`);
  };

  const handleSaveTopic = (topic: TopicItem) => {
    setSnapshot((prev) => {
      const exists = prev.topics.some((t) => t.id === topic.id);
      const nextTopics = exists
        ? prev.topics.map((t) => (t.id === topic.id ? topic : t))
        : [topic, ...prev.topics];
      nextTopics.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { ...prev, topics: nextTopics };
    });
    putTopic(topic).catch(() => setStorageAvailable(false));
  };

  const handleDeleteTopic = (topicId: string) => {
    setSnapshot((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== topicId),
    }));
    deleteTopic(topicId).catch(() => setStorageAvailable(false));
    showToast('Topic deleted');
  };

  const handleSaveJournal = (entry: JournalEntry) => {
    setSnapshot((prev) => ({
      ...prev,
      journals: { ...prev.journals, [entry.dateKey]: entry },
    }));
    putJournal(entry).catch(() => setStorageAvailable(false));
  };

  const handleDeleteJournal = (dateKey: string) => {
    setSnapshot((prev) => {
      const nextJournals = { ...prev.journals };
      delete nextJournals[dateKey];
      return { ...prev, journals: nextJournals };
    });
    deleteJournal(dateKey).catch(() => setStorageAvailable(false));
    showToast('Journal deleted', `${formatShortDate(dateKey)} entry removed.`);
  };

  const handleUpdateReminders = (reminders: RemindersState) => {
    persistSettings({ ...snapshot.settings, reminders });
  };

  const handleImportSnapshot = async (
    incoming: TrackerDatabaseSnapshot,
    mode: 'merge' | 'replace',
  ) => {
    try {
      await importTrackerSnapshot(incoming, mode);
      const fresh = await loadTrackerSnapshot();
      setSnapshot(fresh);
      showToast(
        mode === 'replace' ? 'Backup restored' : 'Backup merged',
        'IndexedDB records have been updated.',
      );
    } catch {
      // Fallback in-memory update if IndexedDB fails
      setStorageAvailable(false);
      if (mode === 'replace') {
        setSnapshot(incoming);
      } else {
        setSnapshot((prev) => {
          const mergedHabits = new Map(prev.customHabits.map((h) => [h.id, h]));
          for (const h of incoming.customHabits) mergedHabits.set(h.id, h);
          const mergedTopics = new Map(prev.topics.map((t) => [t.id, t]));
          for (const t of incoming.topics) mergedTopics.set(t.id, t);
          return {
            settings: incoming.settings,
            customHabits: Array.from(mergedHabits.values()),
            dailyLogs: { ...prev.dailyLogs, ...incoming.dailyLogs },
            sundayLogs: { ...prev.sundayLogs, ...incoming.sundayLogs },
            topics: Array.from(mergedTopics.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt),
            ),
            journals: { ...prev.journals, ...incoming.journals },
          };
        });
      }
      showToast('Imported in memory', 'IndexedDB was unavailable for persistent storage.');
    }
  };

  const handleClearAllData = async () => {
    try {
      await clearAllTrackerData();
    } catch {
      setStorageAvailable(false);
    }
    const fresh = createEmptySnapshot(todayKey);
    setSnapshot(fresh);
    setSelectedWeekKey(currentSundayKey);
    setCalendarMonthKey(`${todayKey.slice(0, 7)}-01`);
    setCalendarSelectedDateKey(todayKey);
    setJournalDateKey(todayKey);
    showToast('All local data cleared', 'Your tracker has been reset to a clean slate.');
  };

  const handleInspectDate = (dateKey: string) => {
    setCalendarSelectedDateKey(dateKey);
    setCalendarMonthKey(`${dateKey.slice(0, 7)}-01`);
    setActiveSection('calendar');
  };

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f5f4] dark:bg-[#0e100f] text-[#151716] dark:text-[#eceeea]">
        <div className="text-sm text-[#616763] dark:text-[#969d98]">
          Loading My Accountability Tracker 2027…
        </div>
      </div>
    );
  }

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      theme={snapshot.settings.theme}
      onToggleTheme={handleToggleTheme}
      dailyCounterLabel={dailyCounterLabel}
      sundayCounterLabel={sundayCounterLabel}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          todayKey={todayKey}
          activeDateKey={activeDateKey}
          dailyLogs={snapshot.dailyLogs}
          sundayLogs={snapshot.sundayLogs}
          customHabits={snapshot.customHabits}
          journals={snapshot.journals}
          topics={snapshot.topics}
          onNavigate={setActiveSection}
          onInspectDate={handleInspectDate}
        />
      )}

      {activeSection === 'daily' && (
        <DailyView
          activeDateKey={activeDateKey}
          todayKey={todayKey}
          dailyLog={currentDailyLog}
          customHabits={snapshot.customHabits}
          onSelectDate={handleSelectActiveDate}
          onToggleHabit={handleToggleDailyHabit}
          onSetLinkedinMessages={handleSetLinkedinMessages}
          onSaveNote={handleSaveDailyNote}
          onAddCustomHabit={handleAddCustomHabit}
          onDeleteCustomHabit={handleArchiveCustomHabit}
          onResetForTomorrow={handleResetForTomorrow}
          onClearDay={handleClearDay}
        />
      )}

      {activeSection === 'sunday' && (
        <SundayView
          selectedWeekKey={selectedWeekKey}
          currentSundayKey={currentSundayKey}
          sundayLog={currentSundayLog}
          allSundayLogs={snapshot.sundayLogs}
          topics={snapshot.topics}
          onSelectWeek={setSelectedWeekKey}
          onToggleTask={handleToggleSundayTask}
          onSaveNote={handleSaveSundayNote}
          onSelectDeepDiveTopic={handleSelectDeepDiveTopic}
          onResetSunday={handleResetSunday}
        />
      )}

      {activeSection === 'topics' && (
        <TopicsView
          topics={snapshot.topics}
          currentSundayKey={selectedWeekKey}
          onSaveTopic={handleSaveTopic}
          onDeleteTopic={handleDeleteTopic}
        />
      )}

      {activeSection === 'calendar' && (
        <CalendarView
          todayKey={todayKey}
          monthAnchorKey={calendarMonthKey}
          selectedDateKey={calendarSelectedDateKey}
          dailyLogs={snapshot.dailyLogs}
          sundayLogs={snapshot.sundayLogs}
          customHabits={snapshot.customHabits}
          journals={snapshot.journals}
          onChangeMonth={setCalendarMonthKey}
          onSelectDate={setCalendarSelectedDateKey}
          onOpenDailyForDate={(dk) => {
            handleSelectActiveDate(dk);
            setActiveSection('daily');
          }}
          onOpenJournalForDate={(dk) => {
            setJournalDateKey(dk);
            setActiveSection('journal');
          }}
          onOpenSundayForWeek={(wk) => {
            setSelectedWeekKey(wk);
            setActiveSection('sunday');
          }}
        />
      )}

      {activeSection === 'statistics' && (
        <StatisticsView referenceDateKey={activeDateKey} snapshot={snapshot} />
      )}

      {activeSection === 'journal' && (
        <JournalView
          todayKey={todayKey}
          selectedDateKey={journalDateKey}
          journals={snapshot.journals}
          onSelectDate={setJournalDateKey}
          onSaveJournal={handleSaveJournal}
          onDeleteJournal={handleDeleteJournal}
        />
      )}

      {activeSection === 'settings' && (
        <SettingsView
          settings={snapshot.settings}
          snapshot={snapshot}
          storageAvailable={storageAvailable}
          onToggleTheme={handleSetTheme}
          onUpdateReminders={handleUpdateReminders}
          onNotify={dispatchNotification}
          onImportSnapshot={handleImportSnapshot}
          onClearAllData={handleClearAllData}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-80 z-40 rounded-xl bg-[#151716] dark:bg-[#1f2421] text-white border border-[#2c332f] px-4 py-3 shadow-xl flex items-start justify-between gap-3"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm font-medium leading-snug">{toast.title}</div>
            {toast.message && (
              <div className="text-xs text-[#b4bbb6] leading-snug">{toast.message}</div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="text-xs font-semibold text-[#5cc98f] hover:text-[#7edba9] cursor-pointer"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-[#969d98] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
