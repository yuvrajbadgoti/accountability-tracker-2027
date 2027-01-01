import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { X } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AppShell } from './components/AppShell';
import { CalendarView } from './components/CalendarView';
import { DailyView } from './components/DailyView';
import { DashboardView } from './components/DashboardView';
import { GrowthView } from './components/GrowthView';
import { JournalView } from './components/JournalView';
import { SettingsView } from './components/SettingsView';
import { StatisticsView } from './components/StatisticsView';
import { SundayView } from './components/SundayView';
import { TopicsView } from './components/TopicsView';
import {
  clearAllTrackerData,
  createLocalAccount,
  deleteDailyLog,
  deleteGrowthEntry,
  deleteJournal,
  deleteLocalAccount,
  deleteSundayLog,
  deleteTopic,
  getActiveAccountId,
  importTrackerSnapshot,
  listLocalAccounts,
  loadTrackerSnapshot,
  putCustomHabit,
  putDailyLog,
  putGrowthEntry,
  putJournal,
  putSundayLog,
  putTopic,
  saveSettings,
  setActiveAccountId,
  updateLocalAccount,
} from './db/indexedDb';
import { auth, googleProvider, testConnection } from './firebase';
import {
  deleteCloudDailyLog,
  deleteCloudGrowthEntry,
  deleteCloudJournal,
  deleteCloudSundayLog,
  deleteCloudTopic,
  loadCloudSnapshot,
  saveCloudCustomHabit,
  saveCloudDailyLog,
  saveCloudGrowthEntry,
  saveCloudJournal,
  saveCloudSettings,
  saveCloudSundayLog,
  saveCloudTopic,
  uploadSnapshotToCloud,
} from './services/cloudSync';
import {
  ACCOUNT_COLORS,
  DEFAULT_ACCOUNT_ID,
  type AccountCustomizations,
  type AppSettings,
  type CustomHabit,
  type DailyHabitDef,
  type DailyLogRecord,
  type GrowthEntry,
  type JournalEntry,
  type NavSection,
  type RemindersState,
  type SundayCategoryKey,
  type SundayLogRecord,
  type SundayTaskDef,
  type ThemeMode,
  type TopicItem,
  type TrackerAccount,
  type TrackerDatabaseSnapshot,
} from './types/tracker';
import {
  addDays,
  createDefaultCustomizations,
  createDefaultSettings,
  createEmptyDailyLog,
  createEmptySundayLog,
  formatDateKeyInTimeZone,
  formatShortDate,
  formatTimeZoneLabel,
  generateId,
  getActiveHabitsForDate,
  getAllActiveSundayTaskIds,
  getSundayForDateKey,
  getTimePartsInTimeZone,
  resolveStartupDateKey,
  resolveTimeZone,
  sanitizeCustomizations,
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
    growthEntries: [],
  };
}

function fallbackDefaultAccount(): TrackerAccount {
  return {
    id: DEFAULT_ACCOUNT_ID,
    name: 'Personal',
    kind: 'local',
    color: ACCOUNT_COLORS[0],
    createdAt: new Date().toISOString(),
  };
}

function userToCloudAccount(user: FirebaseUser): TrackerAccount {
  return {
    id: user.uid,
    name: user.displayName || user.email?.split('@')[0] || 'Cloud Account',
    email: user.email || undefined,
    kind: 'cloud',
    color: '#2563eb',
    createdAt: new Date().toISOString(),
  };
}

export default function App() {
  const [todayKey, setTodayKey] = useState<string>(() => formatDateKeyInTimeZone(new Date()));
  const currentSundayKey = useMemo(() => getSundayForDateKey(todayKey), [todayKey]);

  const [localAccounts, setLocalAccounts] = useState<TrackerAccount[]>(() => [
    fallbackDefaultAccount(),
  ]);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [activeAccountId, setActiveAccountIdState] = useState<string>(DEFAULT_ACCOUNT_ID);
  const [accountsModalOpen, setAccountsModalOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);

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

  const cloudAccount = useMemo(
    () => (firebaseUser ? userToCloudAccount(firebaseUser) : null),
    [firebaseUser],
  );

  const activeAccount: TrackerAccount = useMemo(() => {
    if (cloudAccount && activeAccountId === cloudAccount.id) return cloudAccount;
    return (
      localAccounts.find((a) => a.id === activeAccountId) ??
      localAccounts[0] ??
      fallbackDefaultAccount()
    );
  }, [activeAccountId, cloudAccount, localAccounts]);

  const isCloudActive = activeAccount.kind === 'cloud' && firebaseUser !== null;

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

  const applyLoadedSnapshot = useCallback(
    (data: TrackerDatabaseSnapshot, accountIdToPersist?: string) => {
      const tz = resolveTimeZone(data.settings.customizations?.timeZone);
      const realToday = formatDateKeyInTimeZone(new Date(), tz);
      const startDate = resolveStartupDateKey(data.settings.activeDateKey, realToday);
      const nextSettings: AppSettings =
        startDate !== data.settings.activeDateKey
          ? { ...data.settings, activeDateKey: startDate }
          : data.settings;
      const normalized: TrackerDatabaseSnapshot =
        nextSettings !== data.settings ? { ...data, settings: nextSettings } : data;

      setTodayKey(realToday);
      setSnapshot(normalized);
      setCalendarMonthKey(`${startDate.slice(0, 7)}-01`);
      setCalendarSelectedDateKey(startDate);
      setSelectedWeekKey(getSundayForDateKey(startDate));
      setJournalDateKey(startDate);

      if (accountIdToPersist && startDate !== data.settings.activeDateKey) {
        saveSettings(accountIdToPersist, nextSettings).catch(() => {});
      }
    },
    [],
  );

  // Initial boot: test Firestore connection + load local accounts & active account snapshot
  useEffect(() => {
    testConnection().catch(() => {});
    let active = true;

    (async () => {
      try {
        const [accounts, storedActiveId] = await Promise.all([
          listLocalAccounts(),
          getActiveAccountId(),
        ]);
        if (!active) return;

        setLocalAccounts(accounts);
        const resolvedId = accounts.some((a) => a.id === storedActiveId)
          ? storedActiveId
          : accounts[0]?.id ?? DEFAULT_ACCOUNT_ID;
        setActiveAccountIdState(resolvedId);

        const data = await loadTrackerSnapshot(resolvedId);
        if (!active) return;
        applyLoadedSnapshot(data, resolvedId);
        setStorageAvailable(true);
        setLoaded(true);
      } catch {
        if (!active) return;
        setStorageAvailable(false);
        setLoaded(true);
        showToast(
          'IndexedDB unavailable',
          'Running in memory for this session. Export JSON to save backups.',
        );
      }
    })();

    return () => {
      active = false;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [applyLoadedSnapshot, showToast]);

  // Listen to Firebase Auth state (keeps Google account available in switcher)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
    });
    return unsub;
  }, []);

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
          // Fall back to in-app toast
        }
      }
      showToast(title, message);
    },
    [showToast],
  );

  const reportCloudError = useCallback(
    (label: string) => {
      showToast('Cloud sync issue', `Could not ${label}. Changes remain saved on this device.`);
    },
    [showToast],
  );

  const activeAccountIdRef = useRef(activeAccount.id);
  activeAccountIdRef.current = activeAccount.id;
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const isCloudActiveRef = useRef(isCloudActive);
  isCloudActiveRef.current = isCloudActive;

  const persistSettings = useCallback(
    (nextSettings: AppSettings) => {
      const targetId = activeAccountIdRef.current;
      setSnapshot((prev) => ({ ...prev, settings: nextSettings }));
      saveSettings(targetId, nextSettings).catch(() => setStorageAvailable(false));
      if (isCloudActiveRef.current && firebaseUserRef.current) {
        saveCloudSettings(firebaseUserRef.current, nextSettings).catch(() =>
          reportCloudError('update preferences'),
        );
      }
    },
    [reportCloudError],
  );

  // Reminder scheduler checking every 30s in the active/local timezone
  const settingsRef = useRef(snapshot.settings);
  settingsRef.current = snapshot.settings;
  const todayKeyRef = useRef(todayKey);
  todayKeyRef.current = todayKey;

  const effectiveTimeZone = useMemo(
    () => resolveTimeZone(snapshot.settings.customizations?.timeZone),
    [snapshot.settings.customizations?.timeZone],
  );

  // Automatically update today's date at local midnight, on tab resume, or on timezone change
  useEffect(() => {
    if (!loaded) return;

    const syncLocalDate = () => {
      const realToday = formatDateKeyInTimeZone(new Date(), effectiveTimeZone);
      const previousToday = todayKeyRef.current;
      const curSettings = settingsRef.current;
      const curActive = curSettings.activeDateKey;

      if (realToday !== previousToday) {
        setTodayKey(realToday);
      }

      if (!curActive || (realToday !== previousToday && (curActive < realToday || curActive === previousToday))) {
        persistSettings({ ...curSettings, activeDateKey: realToday });
        setCalendarMonthKey((prev) =>
          prev === `${previousToday.slice(0, 7)}-01` || prev < `${realToday.slice(0, 7)}-01`
            ? `${realToday.slice(0, 7)}-01`
            : prev,
        );
        setCalendarSelectedDateKey((prev) => (prev === previousToday || prev < realToday ? realToday : prev));
        setJournalDateKey((prev) => (prev === previousToday || prev < realToday ? realToday : prev));
        setSelectedWeekKey((prev) =>
          prev === getSundayForDateKey(previousToday) ? getSundayForDateKey(realToday) : prev,
        );
      }
    };

    syncLocalDate();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncLocalDate();
    };
    window.addEventListener('focus', syncLocalDate);
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(syncLocalDate, 30_000);
    return () => {
      window.removeEventListener('focus', syncLocalDate);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(timer);
    };
  }, [loaded, effectiveTimeZone, persistSettings]);

  useEffect(() => {
    if (!loaded) return;

    const checkReminders = () => {
      const { dateKey: nowDateKey, hh, mm, isSunday } = getTimePartsInTimeZone(
        new Date(),
        effectiveTimeZone,
      );
      const currentTime = `${hh}:${mm}`;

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
  }, [loaded, effectiveTimeZone, dispatchNotification, persistSettings]);

  const handleSwitchAccount = useCallback(
    async (target: TrackerAccount) => {
      if (target.id === activeAccount.id) return;
      if (target.kind === 'cloud' && firebaseUser) {
        setSyncingCloud(true);
        try {
          const cloudData = await loadCloudSnapshot(firebaseUser);
          await importTrackerSnapshot(target.id, cloudData, 'replace').catch(() => {});
          setActiveAccountIdState(target.id);
          applyLoadedSnapshot(cloudData);
          showToast('Switched to cloud account', `Loaded ${target.name}.`);
        } catch {
          showToast('Cloud load failed', 'Could not load cloud data. Please try again.');
        } finally {
          setSyncingCloud(false);
        }
        return;
      }

      try {
        const data = await loadTrackerSnapshot(target.id);
        setActiveAccountIdState(target.id);
        await setActiveAccountId(target.id).catch(() => {});
        applyLoadedSnapshot(data, target.id);
        showToast('Account switched', `Now recording for ${target.name}.`);
      } catch {
        setStorageAvailable(false);
        setActiveAccountIdState(target.id);
        applyLoadedSnapshot(createEmptySnapshot(todayKey));
      }
    },
    [activeAccount.id, applyLoadedSnapshot, firebaseUser, showToast, todayKey],
  );

  const handleCreateLocalAccount = async (name: string, color: string) => {
    try {
      const created = await createLocalAccount(name, color);
      setLocalAccounts((prev) => [...prev, created]);
      setActiveAccountIdState(created.id);
      await setActiveAccountId(created.id);
      applyLoadedSnapshot(createEmptySnapshot(todayKey));
      showToast('Account created', `Switched to ${created.name}.`);
    } catch {
      const fallback: TrackerAccount = {
        id: generateId('local'),
        name,
        kind: 'local',
        color,
        createdAt: new Date().toISOString(),
      };
      setLocalAccounts((prev) => [...prev, fallback]);
      setActiveAccountIdState(fallback.id);
      applyLoadedSnapshot(createEmptySnapshot(todayKey));
      setStorageAvailable(false);
    }
  };

  const handleUpdateLocalAccount = async (
    account: TrackerAccount,
    newName: string,
    newColor: string,
  ) => {
    const updated: TrackerAccount = { ...account, name: newName, color: newColor };
    setLocalAccounts((prev) => prev.map((a) => (a.id === account.id ? updated : a)));
    await updateLocalAccount(updated).catch(() => setStorageAvailable(false));
    showToast('Account updated', `Saved profile for "${newName}".`);
  };

  const handleDeleteLocalAccount = async (account: TrackerAccount) => {
    if (localAccounts.length <= 1) return;
    const remaining = localAccounts.filter((a) => a.id !== account.id);
    await deleteLocalAccount(account.id).catch(() => setStorageAvailable(false));
    setLocalAccounts(remaining);

    if (activeAccountId === account.id) {
      const next = remaining[0];
      setActiveAccountIdState(next.id);
      await setActiveAccountId(next.id).catch(() => {});
      const data = await loadTrackerSnapshot(next.id).catch(() => createEmptySnapshot(todayKey));
      applyLoadedSnapshot(data);
    }
    showToast('Account deleted', `"${account.name}" and its local records were removed.`);
  };

  const handleSignInGoogle = async () => {
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      setFirebaseUser(user);
      setSyncingCloud(true);
      const cloudData = await loadCloudSnapshot(user);
      await importTrackerSnapshot(user.uid, cloudData, 'replace').catch(() => {});
      setActiveAccountIdState(user.uid);
      applyLoadedSnapshot(cloudData);
      showToast('Signed in', `Synced with ${user.displayName || user.email || 'Google account'}.`);
      setAccountsModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Sign-in failed', 'Please allow pop-ups and try again.');
      }
    } finally {
      setSyncingCloud(false);
      setAuthBusy(false);
    }
  };

  const handleSignOutGoogle = async () => {
    setAuthBusy(true);
    try {
      const wasCloud = isCloudActive;
      await signOut(auth);
      setFirebaseUser(null);
      if (wasCloud) {
        const fallback = localAccounts[0] ?? fallbackDefaultAccount();
        setActiveAccountIdState(fallback.id);
        const data = await loadTrackerSnapshot(fallback.id).catch(() =>
          createEmptySnapshot(todayKey),
        );
        applyLoadedSnapshot(data);
      }
      showToast('Signed out', 'Back on local device accounts.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCopyLocalToCloud = async () => {
    if (!firebaseUser) return;
    setSyncingCloud(true);
    try {
      await uploadSnapshotToCloud(firebaseUser, snapshot);
      const cloudData = await loadCloudSnapshot(firebaseUser);
      await importTrackerSnapshot(firebaseUser.uid, cloudData, 'replace').catch(() => {});
      setActiveAccountIdState(firebaseUser.uid);
      applyLoadedSnapshot(cloudData);
      showToast('Uploaded to cloud', 'Your local records are now synced to your Google account.');
    } catch {
      reportCloudError('upload local profile');
    } finally {
      setSyncingCloud(false);
    }
  };

  const customizations: AccountCustomizations = useMemo(
    () => sanitizeCustomizations(snapshot.settings.customizations ?? createDefaultCustomizations()),
    [snapshot.settings.customizations],
  );

  const activeDateKey = snapshot.settings.activeDateKey || todayKey;
  const activeHabits = useMemo(
    () => getActiveHabitsForDate(snapshot.customHabits, activeDateKey, customizations),
    [snapshot.customHabits, activeDateKey, customizations],
  );
  const activeSundayIds = useMemo(
    () => getAllActiveSundayTaskIds(customizations),
    [customizations],
  );

  const currentDailyLog: DailyLogRecord =
    snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
  const currentSundayLog: SundayLogRecord =
    snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);

  const activeDailyDoneCount = activeHabits.filter((h) =>
    currentDailyLog.completedIds.includes(h.id),
  ).length;
  const dailyCounterLabel = `${activeDailyDoneCount}/${activeHabits.length}`;
  const activeSundayDoneCount = activeSundayIds.filter((id) =>
    currentSundayLog.completedIds.includes(id),
  ).length;
  const sundayCounterLabel = `${activeSundayDoneCount}/${activeSundayIds.length}`;

  const updateCustomizations = (
    updater: (curr: AccountCustomizations) => AccountCustomizations,
  ) => {
    const next = sanitizeCustomizations(updater(customizations));
    persistSettings({ ...snapshot.settings, customizations: next });
  };

  const handleSaveTagline = (tagline: string) => {
    updateCustomizations((curr) => ({ ...curr, tagline }));
    showToast('Goal saved', `Updated personal goal for ${activeAccount.name}.`);
  };

  const handleSaveTimeZone = (rawTz: string) => {
    const nextTz = rawTz.trim();
    const resolved = resolveTimeZone(nextTz);
    const newToday = formatDateKeyInTimeZone(new Date(), resolved);
    const nextCustom = sanitizeCustomizations({ ...customizations, timeZone: nextTz });
    setTodayKey(newToday);
    persistSettings({
      ...snapshot.settings,
      activeDateKey: newToday,
      customizations: nextCustom,
    });
    setCalendarMonthKey(`${newToday.slice(0, 7)}-01`);
    setCalendarSelectedDateKey(newToday);
    setSelectedWeekKey(getSundayForDateKey(newToday));
    setJournalDateKey(newToday);
    showToast(
      'Timezone updated',
      `Now using ${formatTimeZoneLabel(resolved)} · ${formatShortDate(newToday)}.`,
    );
  };

  const handleSyncToToday = () => {
    const realToday = formatDateKeyInTimeZone(new Date(), effectiveTimeZone);
    setTodayKey(realToday);
    persistSettings({ ...snapshot.settings, activeDateKey: realToday });
    setCalendarMonthKey(`${realToday.slice(0, 7)}-01`);
    setCalendarSelectedDateKey(realToday);
    setSelectedWeekKey(getSundayForDateKey(realToday));
    setJournalDateKey(realToday);
    showToast('Synced to today', `Updated to ${formatShortDate(realToday)}.`);
  };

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
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [activeDateKey]: updated },
    }));
    putDailyLog(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudDailyLog(firebaseUser.uid, updated).catch(() => reportCloudError('save daily log'));
    }
  };

  const handleSetLinkedinMessages = (value: number) => {
    const base =
      snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
    const updated = updateLinkedinMessages(base, value);
    // Strict: totalTasks preserved, completedIds untouched (never auto-checks!)
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [activeDateKey]: updated },
    }));
    putDailyLog(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudDailyLog(firebaseUser.uid, updated).catch(() =>
        reportCloudError('update message count'),
      );
    }
  };

  const handleSaveDailyNote = (habitId: string, note: string) => {
    const base =
      snapshot.dailyLogs[activeDateKey] ?? createEmptyDailyLog(activeDateKey, activeHabits.length);
    const nextNotes = { ...base.notes };
    if (note.trim() === '') {
      delete nextNotes[habitId];
    } else {
      nextNotes[habitId] = note;
    }
    const updated: DailyLogRecord = {
      ...base,
      totalTasks: Math.max(base.totalTasks, activeHabits.length),
      notes: nextNotes,
      updatedAt: new Date().toISOString(),
    };
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      dailyLogs: { ...prev.dailyLogs, [activeDateKey]: updated },
    }));
    putDailyLog(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudDailyLog(firebaseUser.uid, updated).catch(() => reportCloudError('save note'));
    }
  };

  const handleDeleteDailyNote = (habitId: string) => {
    handleSaveDailyNote(habitId, '');
    showToast('Note deleted', `Removed note for ${formatShortDate(activeDateKey)}.`);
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
    const nextTotal = getActiveHabitsForDate(nextHabits, activeDateKey, customizations).length;
    const existingLog = snapshot.dailyLogs[activeDateKey];
    const updatedLog: DailyLogRecord | null = existingLog
      ? { ...existingLog, totalTasks: Math.max(existingLog.totalTasks, nextTotal) }
      : null;

    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      customHabits: nextHabits,
      dailyLogs: updatedLog
        ? { ...prev.dailyLogs, [activeDateKey]: updatedLog }
        : prev.dailyLogs,
    }));
    putCustomHabit(accId, newHabit).catch(() => setStorageAvailable(false));
    if (updatedLog) putDailyLog(accId, updatedLog).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudCustomHabit(firebaseUser.uid, newHabit).catch(() =>
        reportCloudError('save custom habit'),
      );
      if (updatedLog) {
        saveCloudDailyLog(firebaseUser.uid, updatedLog).catch(() =>
          reportCloudError('update daily total'),
        );
      }
    }
    showToast('Habit added', `"${label}" added starting ${formatShortDate(activeDateKey)}.`);
  };

  const handleEditHabit = (habit: DailyHabitDef, label: string, category: string) => {
    if (habit.isCore) {
      updateCustomizations((curr) => ({
        ...curr,
        coreHabitOverrides: {
          ...curr.coreHabitOverrides,
          [habit.id]: { label, category },
        },
      }));
      showToast('Habit updated', `Saved "${label}" for ${activeAccount.name}.`);
      return;
    }

    const target = snapshot.customHabits.find((h) => h.id === habit.id);
    if (!target) return;
    const updated: CustomHabit = { ...target, label, category };
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      customHabits: prev.customHabits.map((h) => (h.id === habit.id ? updated : h)),
    }));
    putCustomHabit(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudCustomHabit(firebaseUser.uid, updated).catch(() =>
        reportCloudError('update custom habit'),
      );
    }
    showToast('Habit updated', `Saved "${label}".`);
  };

  const handleHideCoreHabit = (habitId: string) => {
    updateCustomizations((curr) => ({
      ...curr,
      hiddenCoreHabitIds: curr.hiddenCoreHabitIds.includes(habitId)
        ? curr.hiddenCoreHabitIds
        : [...curr.hiddenCoreHabitIds, habitId],
    }));
    showToast('Habit hidden', `Removed from ${activeAccount.name}'s checklist.`);
  };

  const handleRestoreDefaultDailyHabits = () => {
    updateCustomizations((curr) => ({
      ...curr,
      hiddenCoreHabitIds: [],
      coreHabitOverrides: {},
    }));
    showToast('Defaults restored', 'Original 6 daily habits restored for this account.');
  };

  const handleArchiveCustomHabit = (habitId: string) => {
    const target = snapshot.customHabits.find((h) => h.id === habitId);
    if (!target) return;
    const archived: CustomHabit = { ...target, archived: true };
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      customHabits: prev.customHabits.map((h) => (h.id === habitId ? archived : h)),
    }));
    putCustomHabit(accId, archived).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudCustomHabit(firebaseUser.uid, archived).catch(() =>
        reportCloudError('archive custom habit'),
      );
    }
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
    const accId = activeAccount.id;
    const nextDailyLogs = { ...snapshot.dailyLogs };
    delete nextDailyLogs[activeDateKey];
    setSnapshot((prev) => ({ ...prev, dailyLogs: nextDailyLogs }));
    deleteDailyLog(accId, activeDateKey).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      deleteCloudDailyLog(firebaseUser.uid, activeDateKey).catch(() =>
        reportCloudError('clear day log'),
      );
    }
    showToast('Day cleared', `${formatShortDate(activeDateKey)} checklist was cleared.`);
  };

  const handleToggleSundayTask = (taskId: string) => {
    const base = snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);
    const updated = toggleSundayCheckbox(base, taskId, activeSundayIds);
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: updated },
    }));
    putSundayLog(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudSundayLog(firebaseUser.uid, updated).catch(() =>
        reportCloudError('save Sunday task'),
      );
    }
  };

  const handleSaveSundayNote = (category: SundayCategoryKey, value: string) => {
    const base = snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);
    const updated: SundayLogRecord = {
      ...base,
      notes: { ...base.notes, [category]: value },
      updatedAt: new Date().toISOString(),
    };
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: updated },
    }));
    putSundayLog(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudSundayLog(firebaseUser.uid, updated).catch(() =>
        reportCloudError('save Sunday note'),
      );
    }
  };

  const handleDeleteSundayNote = (category: SundayCategoryKey) => {
    handleSaveSundayNote(category, '');
    showToast('Note deleted', `Removed ${category} notes for ${formatShortDate(selectedWeekKey)}.`);
  };

  const handleAddCustomSundayTask = (category: SundayCategoryKey, label: string) => {
    const taskId = generateId('sun_custom');
    updateCustomizations((curr) => ({
      ...curr,
      customSundayTasks: [...curr.customSundayTasks, { id: taskId, category, label }],
    }));
    showToast('Task added', `"${label}" added to Sunday commitments.`);
  };

  const handleEditSundayTask = (task: SundayTaskDef, label: string) => {
    if (task.isCustom) {
      updateCustomizations((curr) => ({
        ...curr,
        customSundayTasks: curr.customSundayTasks.map((t) =>
          t.id === task.id ? { ...t, label } : t,
        ),
      }));
    } else {
      updateCustomizations((curr) => ({
        ...curr,
        sundayTaskOverrides: {
          ...curr.sundayTaskOverrides,
          [task.id]: label,
        },
      }));
    }
    showToast('Task updated', `Saved "${label}".`);
  };

  const handleDeleteSundayTask = (task: SundayTaskDef) => {
    if (task.isCustom) {
      updateCustomizations((curr) => ({
        ...curr,
        customSundayTasks: curr.customSundayTasks.filter((t) => t.id !== task.id),
      }));
      showToast('Task deleted', `"${task.label}" removed.`);
    } else {
      updateCustomizations((curr) => ({
        ...curr,
        hiddenSundayTaskIds: curr.hiddenSundayTaskIds.includes(task.id)
          ? curr.hiddenSundayTaskIds
          : [...curr.hiddenSundayTaskIds, task.id],
      }));
      showToast('Task hidden', `Removed from ${activeAccount.name}'s Sunday checklist.`);
    }
  };

  const handleRestoreDefaultSundayTasks = () => {
    updateCustomizations((curr) => ({
      ...curr,
      hiddenSundayTaskIds: [],
      sundayTaskOverrides: {},
      customSundayTasks: [],
    }));
    showToast('Defaults restored', 'Original 9 Sunday commitments restored.');
  };

  const handleDeleteSundayLog = (weekKey: string) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => {
      const next = { ...prev.sundayLogs };
      delete next[weekKey];
      return { ...prev, sundayLogs: next };
    });
    deleteSundayLog(accId, weekKey).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      deleteCloudSundayLog(firebaseUser.uid, weekKey).catch(() =>
        reportCloudError('delete Sunday record'),
      );
    }
    showToast('Sunday record deleted', `Removed record for ${formatShortDate(weekKey)}.`);
  };

  const handleSelectDeepDiveTopic = (topicId: string) => {
    const base = snapshot.sundayLogs[selectedWeekKey] ?? createEmptySundayLog(selectedWeekKey);
    const updated: SundayLogRecord = {
      ...base,
      deepDiveTopicId: topicId,
      updatedAt: new Date().toISOString(),
    };
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: updated },
    }));
    putSundayLog(accId, updated).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudSundayLog(firebaseUser.uid, updated).catch(() =>
        reportCloudError('save deep-dive topic'),
      );
    }
  };

  const handleResetSunday = () => {
    const cleared = createEmptySundayLog(selectedWeekKey);
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      sundayLogs: { ...prev.sundayLogs, [selectedWeekKey]: cleared },
    }));
    putSundayLog(accId, cleared).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudSundayLog(firebaseUser.uid, cleared).catch(() =>
        reportCloudError('reset Sunday log'),
      );
    }
    showToast('Sunday cleared', `${formatShortDate(selectedWeekKey)} commitments reset.`);
  };

  const handleSaveTopic = (topic: TopicItem) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => {
      const exists = prev.topics.some((t) => t.id === topic.id);
      const nextTopics = exists
        ? prev.topics.map((t) => (t.id === topic.id ? topic : t))
        : [topic, ...prev.topics];
      nextTopics.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { ...prev, topics: nextTopics };
    });
    putTopic(accId, topic).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudTopic(firebaseUser.uid, topic).catch(() => reportCloudError('save topic'));
    }
  };

  const handleDeleteTopic = (topicId: string) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      topics: prev.topics.filter((t) => t.id !== topicId),
    }));
    deleteTopic(accId, topicId).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      deleteCloudTopic(firebaseUser.uid, topicId).catch(() => reportCloudError('delete topic'));
    }
    showToast('Topic deleted');
  };

  const handleSaveJournal = (entry: JournalEntry) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      journals: { ...prev.journals, [entry.dateKey]: entry },
    }));
    putJournal(accId, entry).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudJournal(firebaseUser.uid, entry).catch(() => reportCloudError('save journal'));
    }
  };

  const handleDeleteJournal = (dateKey: string) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => {
      const nextJournals = { ...prev.journals };
      delete nextJournals[dateKey];
      return { ...prev, journals: nextJournals };
    });
    deleteJournal(accId, dateKey).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      deleteCloudJournal(firebaseUser.uid, dateKey).catch(() => reportCloudError('delete journal'));
    }
    showToast('Journal deleted', `${formatShortDate(dateKey)} entry removed.`);
  };

  const handleSaveGrowthEntry = (entry: GrowthEntry) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => {
      const current = prev.growthEntries ?? [];
      const exists = current.some((g) => g.id === entry.id);
      const next = exists
        ? current.map((g) => (g.id === entry.id ? entry : g))
        : [entry, ...current];
      next.sort((a, b) => b.periodKey.localeCompare(a.periodKey) || b.updatedAt.localeCompare(a.updatedAt));
      return { ...prev, growthEntries: next };
    });
    putGrowthEntry(accId, entry).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      saveCloudGrowthEntry(firebaseUser.uid, entry).catch(() =>
        reportCloudError('save growth entry'),
      );
    }
    showToast(
      entry.programId === 'pulse-leader' ? 'Leader saved' : 'Growth entry saved',
      entry.title,
    );
  };

  const handleDeleteGrowthEntry = (entryId: string) => {
    const accId = activeAccount.id;
    setSnapshot((prev) => ({
      ...prev,
      growthEntries: (prev.growthEntries ?? []).filter((g) => g.id !== entryId),
    }));
    deleteGrowthEntry(accId, entryId).catch(() => setStorageAvailable(false));
    if (isCloudActive && firebaseUser) {
      deleteCloudGrowthEntry(firebaseUser.uid, entryId).catch(() =>
        reportCloudError('delete growth entry'),
      );
    }
    showToast('Entry deleted');
  };

  const handleUpdateReminders = (reminders: RemindersState) => {
    persistSettings({ ...snapshot.settings, reminders });
  };

  const handleImportSnapshot = async (
    incoming: TrackerDatabaseSnapshot,
    mode: 'merge' | 'replace',
  ) => {
    const accId = activeAccount.id;
    try {
      await importTrackerSnapshot(accId, incoming, mode);
      const fresh = await loadTrackerSnapshot(accId);
      setSnapshot(fresh);
      if (isCloudActive && firebaseUser) {
        await uploadSnapshotToCloud(firebaseUser, fresh);
      }
      showToast(
        mode === 'replace' ? 'Backup restored' : 'Backup merged',
        `Updated records for ${activeAccount.name}.`,
      );
    } catch {
      setStorageAvailable(false);
      if (mode === 'replace') {
        setSnapshot(incoming);
      } else {
        setSnapshot((prev) => {
          const mergedHabits = new Map(prev.customHabits.map((h) => [h.id, h]));
          for (const h of incoming.customHabits) mergedHabits.set(h.id, h);
          const mergedTopics = new Map(prev.topics.map((t) => [t.id, t]));
          for (const t of incoming.topics) mergedTopics.set(t.id, t);
          const mergedGrowth = new Map((prev.growthEntries ?? []).map((g) => [g.id, g]));
          for (const g of incoming.growthEntries ?? []) mergedGrowth.set(g.id, g);
          return {
            settings: incoming.settings,
            customHabits: Array.from(mergedHabits.values()),
            dailyLogs: { ...prev.dailyLogs, ...incoming.dailyLogs },
            sundayLogs: { ...prev.sundayLogs, ...incoming.sundayLogs },
            topics: Array.from(mergedTopics.values()).sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt),
            ),
            journals: { ...prev.journals, ...incoming.journals },
            growthEntries: Array.from(mergedGrowth.values()).sort(
              (a, b) => b.periodKey.localeCompare(a.periodKey) || b.updatedAt.localeCompare(a.updatedAt),
            ),
          };
        });
      }
      showToast('Imported in memory', 'IndexedDB was unavailable for persistent storage.');
    }
  };

  const handleClearAllData = async () => {
    const accId = activeAccount.id;
    try {
      await clearAllTrackerData(accId);
    } catch {
      setStorageAvailable(false);
    }
    if (isCloudActive && firebaseUser) {
      // Clear active cloud user's subcollections cleanly
      await Promise.all([
        ...Object.keys(snapshot.dailyLogs).map((k) =>
          deleteCloudDailyLog(firebaseUser.uid, k).catch(() => {}),
        ),
        ...Object.keys(snapshot.sundayLogs).map((k) =>
          deleteCloudSundayLog(firebaseUser.uid, k).catch(() => {}),
        ),
        ...snapshot.topics.map((t) => deleteCloudTopic(firebaseUser.uid, t.id).catch(() => {})),
        ...Object.keys(snapshot.journals).map((k) =>
          deleteCloudJournal(firebaseUser.uid, k).catch(() => {}),
        ),
        ...(snapshot.growthEntries ?? []).map((g) =>
          deleteCloudGrowthEntry(firebaseUser.uid, g.id).catch(() => {}),
        ),
      ]);
    }
    const fresh = createEmptySnapshot(todayKey);
    setSnapshot(fresh);
    setSelectedWeekKey(currentSundayKey);
    setCalendarMonthKey(`${todayKey.slice(0, 7)}-01`);
    setCalendarSelectedDateKey(todayKey);
    setJournalDateKey(todayKey);
    showToast('Account data cleared', `Cleared all records for ${activeAccount.name}.`);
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
      activeAccount={activeAccount}
      accountCount={localAccounts.length + (cloudAccount ? 1 : 0)}
      onOpenAccounts={() => setAccountsModalOpen(true)}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          todayKey={todayKey}
          activeDateKey={activeDateKey}
          dailyLogs={snapshot.dailyLogs}
          sundayLogs={snapshot.sundayLogs}
          customHabits={snapshot.customHabits}
          customizations={customizations}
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
          customizations={customizations}
          accountName={activeAccount.name}
          onSelectDate={handleSelectActiveDate}
          onToggleHabit={handleToggleDailyHabit}
          onSetLinkedinMessages={handleSetLinkedinMessages}
          onSaveNote={handleSaveDailyNote}
          onDeleteNote={handleDeleteDailyNote}
          onAddCustomHabit={handleAddCustomHabit}
          onEditHabit={handleEditHabit}
          onHideCoreHabit={handleHideCoreHabit}
          onDeleteCustomHabit={handleArchiveCustomHabit}
          onRestoreDefaultHabits={handleRestoreDefaultDailyHabits}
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
          customizations={customizations}
          accountName={activeAccount.name}
          onSelectWeek={setSelectedWeekKey}
          onToggleTask={handleToggleSundayTask}
          onSaveNote={handleSaveSundayNote}
          onDeleteNote={handleDeleteSundayNote}
          onSelectDeepDiveTopic={handleSelectDeepDiveTopic}
          onAddCustomTask={handleAddCustomSundayTask}
          onEditTask={handleEditSundayTask}
          onDeleteTask={handleDeleteSundayTask}
          onRestoreDefaultTasks={handleRestoreDefaultSundayTasks}
          onDeleteSundayRecord={handleDeleteSundayLog}
          onResetSunday={handleResetSunday}
        />
      )}

      {activeSection === 'growth' && (
        <GrowthView
          activeDateKey={activeDateKey}
          entries={snapshot.growthEntries ?? []}
          accountName={activeAccount.name}
          onSaveEntry={handleSaveGrowthEntry}
          onDeleteEntry={handleDeleteGrowthEntry}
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
          customizations={customizations}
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
          accountName={activeAccount.name}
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
          activeAccount={activeAccount}
          accountCount={localAccounts.length + (cloudAccount ? 1 : 0)}
          todayKey={todayKey}
          activeDateKey={activeDateKey}
          effectiveTimeZone={effectiveTimeZone}
          onOpenAccounts={() => setAccountsModalOpen(true)}
          onSaveTagline={handleSaveTagline}
          onSaveTimeZone={handleSaveTimeZone}
          onSyncToToday={handleSyncToToday}
          onToggleTheme={handleSetTheme}
          onUpdateReminders={handleUpdateReminders}
          onNotify={dispatchNotification}
          onImportSnapshot={handleImportSnapshot}
          onClearAllData={handleClearAllData}
        />
      )}

      <AccountModal
        open={accountsModalOpen}
        onClose={() => setAccountsModalOpen(false)}
        localAccounts={localAccounts}
        cloudAccount={cloudAccount}
        activeAccountId={activeAccount.id}
        authBusy={authBusy}
        syncingCloud={syncingCloud}
        onSwitchAccount={handleSwitchAccount}
        onCreateLocalAccount={handleCreateLocalAccount}
        onUpdateLocalAccount={handleUpdateLocalAccount}
        onDeleteLocalAccount={handleDeleteLocalAccount}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onCopyLocalToCloud={handleCopyLocalToCloud}
      />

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
