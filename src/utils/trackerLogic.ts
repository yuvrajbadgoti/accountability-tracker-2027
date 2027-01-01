import {
  ALL_SUNDAY_TASK_IDS,
  CORE_DAILY_HABITS,
  DEFAULT_REMINDERS,
  GROWTH_PROGRAMS,
  SUNDAY_CATEGORIES,
  type AccountCustomizations,
  type AppSettings,
  type CustomHabit,
  type DailyHabitDef,
  type DailyLogRecord,
  type DayCompletionStatus,
  type ExportBundle,
  type GrowthEntry,
  type GrowthEntryKind,
  type GrowthProgramId,
  type JournalEntry,
  type StatsTimeframe,
  type SundayCategoryDef,
  type SundayCategoryKey,
  type SundayLogRecord,
  type TopicItem,
  type TrackerDatabaseSnapshot,
} from '../types/tracker';

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function isValidTimeZone(tz: string): boolean {
  const trimmed = tz.trim();
  if (!trimmed || trimmed.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(override?: string): string {
  if (override && isValidTimeZone(override)) return override.trim();
  return getDeviceTimeZone();
}

export function formatDateKeyInTimeZone(date: Date, timeZone?: string): string {
  const tz = resolveTimeZone(timeZone);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to local clock formatting
  }
  return formatDateKey(date);
}

export function getTimePartsInTimeZone(
  date: Date,
  timeZone?: string,
): { dateKey: string; hh: string; mm: string; isSunday: boolean } {
  const tz = resolveTimeZone(timeZone);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    const rawHour = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const hh = rawHour === '24' ? '00' : rawHour.padStart(2, '0');
    const mm = (parts.find((p) => p.type === 'minute')?.value ?? '00').padStart(2, '0');
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
    if (y && m && d) {
      return {
        dateKey: `${y}-${m}-${d}`,
        hh,
        mm,
        isSunday: weekday === 'Sun',
      };
    }
  } catch {
    // Fallback to device local Date getters
  }
  return {
    dateKey: formatDateKey(date),
    hh: String(date.getHours()).padStart(2, '0'),
    mm: String(date.getMinutes()).padStart(2, '0'),
    isSunday: date.getDay() === 0,
  };
}

export function formatTimeZoneLabel(timeZone: string, date: Date = new Date()): string {
  const safeTz = resolveTimeZone(timeZone);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const offset = parts.find((p) => p.type === 'timeZoneName')?.value;
    if (offset) return `${safeTz.replace(/_/g, ' ')} (${offset})`;
  } catch {
    // Ignore offset lookup failures
  }
  return safeTz.replace(/_/g, ' ');
}

const COMMON_TIME_ZONES: readonly string[] = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Australia/Sydney',
  'Pacific/Auckland',
  'UTC',
];

export function getTimeZoneOptions(detectedTz: string = getDeviceTimeZone()): string[] {
  const unique = new Set<string>([detectedTz, ...COMMON_TIME_ZONES]);
  return Array.from(unique).filter((tz) => isValidTimeZone(tz));
}

export function resolveStartupDateKey(
  storedDateKey: string | undefined,
  realTodayKey: string,
): string {
  if (!storedDateKey || !isValidDateKey(storedDateKey)) return realTodayKey;
  // Always advance stale past dates to the user's actual local today on load/resume
  if (storedDateKey < realTodayKey) return realTodayKey;
  return storedDateKey;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseDateKey(value);
  return formatDateKey(parsed) === value;
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return formatDateKey(date);
}

export function addMonths(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(1);
  date.setMonth(date.getMonth() + delta);
  return formatDateKey(date);
}

export function getSundayForDateKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const dow = date.getDay(); // 0 = Sunday
  if (dow === 0) return dateKey;
  return addDays(dateKey, 7 - dow);
}

export function getMostRecentSundayKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const dow = date.getDay();
  return addDays(dateKey, -dow);
}

export function isSundayDate(dateKey: string): boolean {
  return parseDateKey(dateKey).getDay() === 0;
}

export function formatFullDate(dateKey: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(parseDateKey(dateKey));
}

export function formatShortDate(dateKey: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(parseDateKey(dateKey));
}

export function formatMonthYear(dateKey: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(parseDateKey(dateKey));
}

export function getMonthGridCells(year: number, monthIndex: number): {
  dateKey: string;
  inCurrentMonth: boolean;
}[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startOffset = firstOfMonth.getDay(); // Sunday-first
  const startDate = new Date(year, monthIndex, 1 - startOffset, 12, 0, 0, 0);
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();
  const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: { dateKey: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const cur = new Date(startDate);
    cur.setDate(startDate.getDate() + i);
    cells.push({
      dateKey: formatDateKey(cur),
      inCurrentMonth: cur.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function getYearDateKeys(year: number): string[] {
  const start = new Date(year, 0, 1, 12, 0, 0, 0);
  const end = new Date(year, 11, 31, 12, 0, 0, 0);
  const keys: string[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    keys.push(formatDateKey(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return keys;
}

export function getMonthDateKeys(year: number, monthIndex: number): string[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();
  const keys: string[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    keys.push(formatDateKey(new Date(year, monthIndex, d, 12, 0, 0, 0)));
  }
  return keys;
}

export function createDefaultCustomizations(): AccountCustomizations {
  return {
    tagline: '',
    timeZone: '',
    hiddenCoreHabitIds: [],
    coreHabitOverrides: {},
    hiddenSundayTaskIds: [],
    sundayTaskOverrides: {},
    customSundayTasks: [],
  };
}

export function getActiveHabitsForDate(
  customHabits: readonly CustomHabit[],
  dateKey: string,
  customizations?: AccountCustomizations,
): DailyHabitDef[] {
  const hidden = new Set(customizations?.hiddenCoreHabitIds ?? []);
  const overrides = customizations?.coreHabitOverrides ?? {};

  const core: DailyHabitDef[] = CORE_DAILY_HABITS.filter((h) => !hidden.has(h.id)).map((h) => {
    const ov = overrides[h.id];
    return {
      ...h,
      label: ov?.label?.trim() || h.label,
      category: ov?.category?.trim() || h.category,
      notePlaceholder: ov?.notePlaceholder?.trim() || h.notePlaceholder,
    };
  });

  const activeCustom: DailyHabitDef[] = customHabits
    .filter((h) => !h.archived && h.createdAt <= dateKey)
    .map((h) => ({
      id: h.id,
      label: h.label,
      category: h.category || 'Custom',
      notePlaceholder: 'Add a quick note for this habit',
      isCore: false,
    }));
  return [...core, ...activeCustom];
}

export function getActiveSundayCategories(
  customizations?: AccountCustomizations,
): SundayCategoryDef[] {
  const hidden = new Set(customizations?.hiddenSundayTaskIds ?? []);
  const overrides = customizations?.sundayTaskOverrides ?? {};
  const customTasks = customizations?.customSundayTasks ?? [];

  return SUNDAY_CATEGORIES.map((cat) => {
    const coreTasks = cat.tasks
      .filter((t) => !hidden.has(t.id))
      .map((t) => ({
        ...t,
        label: overrides[t.id]?.trim() || t.label,
        isCustom: false,
      }));
    const addedTasks = customTasks
      .filter((ct) => ct.category === cat.key)
      .map((ct) => ({
        id: ct.id,
        label: ct.label,
        category: ct.category,
        isCustom: true,
      }));
    return {
      ...cat,
      tasks: [...coreTasks, ...addedTasks],
    };
  });
}

export function getAllActiveSundayTaskIds(customizations?: AccountCustomizations): string[] {
  return getActiveSundayCategories(customizations).flatMap((c) => c.tasks.map((t) => t.id));
}

export function createEmptyDailyLog(dateKey: string, totalTasks = CORE_DAILY_HABITS.length): DailyLogRecord {
  return {
    dateKey,
    completedIds: [],
    totalTasks,
    linkedinMessages: 0,
    notes: {},
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptySundayLog(weekKey: string): SundayLogRecord {
  return {
    weekKey,
    completedIds: [],
    notes: { content: '', research: '', development: '' },
    deepDiveTopicId: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyJournal(dateKey: string): JournalEntry {
  return {
    dateKey,
    learned: '',
    built: '',
    accomplished: '',
    improve: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultSettings(todayKey: string): AppSettings {
  return {
    id: 'app_prefs',
    theme: 'dark',
    activeDateKey: todayKey,
    reminders: {
      daily: { ...DEFAULT_REMINDERS.daily },
      sunday: { ...DEFAULT_REMINDERS.sunday },
      evening: { ...DEFAULT_REMINDERS.evening },
    },
    lastReminderFired: {},
    customizations: createDefaultCustomizations(),
  };
}

// Strict manual toggle: NEVER automatically toggles any other task.
export function toggleDailyCheckbox(
  log: DailyLogRecord,
  habitId: string,
  totalTasks: number,
): DailyLogRecord {
  const next = new Set(log.completedIds);
  if (next.has(habitId)) {
    next.delete(habitId);
  } else {
    next.add(habitId);
  }
  return {
    ...log,
    completedIds: Array.from(next),
    totalTasks: Math.max(1, totalTasks),
    updatedAt: new Date().toISOString(),
  };
}

// Manual LinkedIn message count: NEVER auto-marks the checkbox as completed.
export function updateLinkedinMessages(log: DailyLogRecord, nextValue: number): DailyLogRecord {
  const clamped = Number.isFinite(nextValue) ? Math.max(0, Math.min(50, Math.round(nextValue))) : 0;
  return {
    ...log,
    linkedinMessages: clamped,
    updatedAt: new Date().toISOString(),
  };
}

export function toggleSundayCheckbox(
  log: SundayLogRecord,
  taskId: string,
  allowedIds?: readonly string[],
): SundayLogRecord {
  const next = new Set(log.completedIds);
  if (next.has(taskId)) {
    next.delete(taskId);
  } else {
    next.add(taskId);
  }
  const filterList = allowedIds ?? [...ALL_SUNDAY_TASK_IDS, taskId];
  return {
    ...log,
    completedIds: Array.from(next).filter((id) => filterList.includes(id) || id.startsWith('sun_custom_')),
    updatedAt: new Date().toISOString(),
  };
}

export function calculatePercentage(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.max(0, Math.min(total, completed)) / total) * 100);
}

export function getDayCompletionStatus(
  log: DailyLogRecord | undefined,
  activeHabitCount: number,
): DayCompletionStatus {
  if (!log || log.completedIds.length === 0) return 'empty';
  const target = Math.max(1, log.totalTasks || activeHabitCount);
  if (log.completedIds.length >= target) return 'completed';
  return 'partial';
}

export function getCurrentStreak(
  dailyLogs: Record<string, DailyLogRecord>,
  customHabits: readonly CustomHabit[],
  referenceDateKey: string,
): number {
  const isComplete = (key: string) => {
    const habitsCount = getActiveHabitsForDate(customHabits, key).length;
    return getDayCompletionStatus(dailyLogs[key], habitsCount) === 'completed';
  };

  let cursor = referenceDateKey;
  if (!isComplete(cursor)) {
    const yesterday = addDays(referenceDateKey, -1);
    if (!isComplete(yesterday)) return 0;
    cursor = yesterday;
  }

  let streak = 0;
  while (isComplete(cursor) && streak < 3660) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function getMonthlyProgress(
  dailyLogs: Record<string, DailyLogRecord>,
  customHabits: readonly CustomHabit[],
  referenceDateKey: string,
): { completedTasks: number; totalPossible: number; percentage: number; completedDays: number; partialDays: number } {
  const date = parseDateKey(referenceDateKey);
  const year = date.getFullYear();
  const monthIndex = date.getMonth();
  const dayLimit = date.getDate();
  let completedTasks = 0;
  let totalPossible = 0;
  let completedDays = 0;
  let partialDays = 0;

  for (let d = 1; d <= dayLimit; d += 1) {
    const key = formatDateKey(new Date(year, monthIndex, d, 12, 0, 0, 0));
    const log = dailyLogs[key];
    const activeCount = getActiveHabitsForDate(customHabits, key).length;
    const expected = log ? Math.max(activeCount, log.totalTasks) : activeCount;
    completedTasks += log?.completedIds.length ?? 0;
    totalPossible += expected;
    const status = getDayCompletionStatus(log, expected);
    if (status === 'completed') completedDays += 1;
    if (status === 'partial') partialDays += 1;
  }

  return {
    completedTasks,
    totalPossible,
    percentage: calculatePercentage(completedTasks, totalPossible),
    completedDays,
    partialDays,
  };
}

export function hasJournalContent(entry: JournalEntry | undefined): boolean {
  if (!entry) return false;
  return Boolean(
    entry.learned.trim() ||
      entry.built.trim() ||
      entry.accomplished.trim() ||
      entry.improve.trim(),
  );
}

export function sanitizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export interface StatisticsSummary {
  booksRead: number;
  photographsTaken: number;
  ctfChallengesSolved: number;
  ctfWriteupsWritten: number;
  linkedinMessagesSent: number;
  youtubeVideosPublished: number;
  linkedinPostsPublished: number;
  xPostsPublished: number;
  researchTopicsExplored: number;
  githubCodingSessions: number;
  monthlySeries: { month: string; completed: number; possible: number; pct: number }[];
  dailyDaysCompleted: number;
  dailyDaysPartial: number;
  sundayWeeksLogged: number;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeStatistics(
  snapshot: Pick<TrackerDatabaseSnapshot, 'dailyLogs' | 'sundayLogs' | 'topics' | 'customHabits'>,
  referenceDateKey: string,
  timeframe: StatsTimeframe,
): StatisticsSummary {
  const refPrefixMonth = referenceDateKey.slice(0, 7); // YYYY-MM
  const refYear = referenceDateKey.slice(0, 4); // YYYY

  const inRange = (dateKey: string) => {
    if (timeframe === 'month') return dateKey.startsWith(refPrefixMonth);
    if (timeframe === 'year') return dateKey.startsWith(refYear);
    return true;
  };

  let booksRead = 0;
  let photographsTaken = 0;
  let ctfChallengesSolved = 0;
  let ctfWriteupsWritten = 0;
  let linkedinMessagesSent = 0;
  let dailyDaysCompleted = 0;
  let dailyDaysPartial = 0;

  for (const log of Object.values(snapshot.dailyLogs)) {
    if (!inRange(log.dateKey)) continue;
    if (log.completedIds.includes('read-book')) booksRead += 1;
    if (log.completedIds.includes('take-photo')) photographsTaken += 1;
    if (log.completedIds.includes('solve-ctf')) ctfChallengesSolved += 1;
    if (log.completedIds.includes('write-ctf')) ctfWriteupsWritten += 1;
    // Count manual LinkedIn messages if logged; otherwise if checkbox is checked count 5
    linkedinMessagesSent +=
      log.linkedinMessages > 0
        ? log.linkedinMessages
        : log.completedIds.includes('linkedin-messages')
          ? 5
          : 0;

    const activeCount = getActiveHabitsForDate(snapshot.customHabits, log.dateKey).length;
    const status = getDayCompletionStatus(log, activeCount);
    if (status === 'completed') dailyDaysCompleted += 1;
    if (status === 'partial') dailyDaysPartial += 1;
  }

  let youtubeVideosPublished = 0;
  let linkedinPostsPublished = 0;
  let xPostsPublished = 0;
  let githubCodingSessions = 0;
  let sundayWeeksLogged = 0;

  for (const sLog of Object.values(snapshot.sundayLogs)) {
    if (!inRange(sLog.weekKey)) continue;
    if (sLog.completedIds.length > 0) sundayWeeksLogged += 1;
    if (sLog.completedIds.includes('yt-video')) youtubeVideosPublished += 1;
    if (sLog.completedIds.includes('linkedin-post')) linkedinPostsPublished += 1;
    if (sLog.completedIds.includes('x-post')) xPostsPublished += 1;
    if (sLog.completedIds.includes('work-github') || sLog.completedIds.includes('push-code')) {
      githubCodingSessions += 1;
    }
  }

  const researchTopicsExplored = snapshot.topics.filter(
    (t) => inRange(t.weekKey) && (t.status === 'learning' || t.status === 'completed' || t.isDeepDive),
  ).length;

  const yearNum = Number(refYear);
  const monthlySeries = MONTH_NAMES.map((month, idx) => {
    const keys = getMonthDateKeys(yearNum, idx);
    let completed = 0;
    let possible = 0;
    for (const key of keys) {
      const log = snapshot.dailyLogs[key];
      const activeCount = getActiveHabitsForDate(snapshot.customHabits, key).length;
      if (log) {
        completed += log.completedIds.length;
        possible += Math.max(activeCount, log.totalTasks);
      } else {
        possible += activeCount;
      }
    }
    return {
      month,
      completed,
      possible,
      pct: calculatePercentage(completed, possible),
    };
  });

  return {
    booksRead,
    photographsTaken,
    ctfChallengesSolved,
    ctfWriteupsWritten,
    linkedinMessagesSent,
    youtubeVideosPublished,
    linkedinPostsPublished,
    xPostsPublished,
    researchTopicsExplored,
    githubCodingSessions,
    monthlySeries,
    dailyDaysCompleted,
    dailyDaysPartial,
    sundayWeeksLogged,
  };
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function buildExportBundle(snapshot: TrackerDatabaseSnapshot): ExportBundle {
  return {
    app: 'My Accountability Tracker 2027',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: snapshot,
  };
}

export function validateImportBundle(rawText: string): TrackerDatabaseSnapshot | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ExportBundle>;
    const data = parsed.data ?? (parsed as unknown as Partial<TrackerDatabaseSnapshot>);
    if (!data || typeof data !== 'object') return null;

    const todayKey = formatDateKey(new Date());
    const defaults = createDefaultSettings(todayKey);
    const settings: AppSettings = {
      id: 'app_prefs',
      theme: data.settings?.theme === 'light' ? 'light' : 'dark',
      activeDateKey:
        typeof data.settings?.activeDateKey === 'string' && isValidDateKey(data.settings.activeDateKey)
          ? data.settings.activeDateKey
          : todayKey,
      reminders: {
        daily: data.settings?.reminders?.daily ?? defaults.reminders.daily,
        sunday: data.settings?.reminders?.sunday ?? defaults.reminders.sunday,
        evening: data.settings?.reminders?.evening ?? defaults.reminders.evening,
      },
      lastReminderFired:
        data.settings?.lastReminderFired && typeof data.settings.lastReminderFired === 'object'
          ? data.settings.lastReminderFired
          : {},
      customizations: sanitizeCustomizations(data.settings?.customizations),
    };

    const customHabits: CustomHabit[] = Array.isArray(data.customHabits)
      ? data.customHabits.filter(
          (h): h is CustomHabit => Boolean(h && typeof h.id === 'string' && typeof h.label === 'string'),
        )
      : [];

    const dailyLogs: Record<string, DailyLogRecord> = {};
    if (data.dailyLogs && typeof data.dailyLogs === 'object') {
      for (const [key, val] of Object.entries(data.dailyLogs)) {
        if (!isValidDateKey(key) || !val || typeof val !== 'object') continue;
        dailyLogs[key] = {
          dateKey: key,
          completedIds: Array.isArray(val.completedIds) ? val.completedIds.map(String) : [],
          totalTasks: typeof val.totalTasks === 'number' ? Math.max(1, val.totalTasks) : CORE_DAILY_HABITS.length,
          linkedinMessages: typeof val.linkedinMessages === 'number' ? val.linkedinMessages : 0,
          notes: val.notes && typeof val.notes === 'object' ? val.notes : {},
          updatedAt: typeof val.updatedAt === 'string' ? val.updatedAt : new Date().toISOString(),
        };
      }
    }

    const sundayLogs: Record<string, SundayLogRecord> = {};
    if (data.sundayLogs && typeof data.sundayLogs === 'object') {
      for (const [key, val] of Object.entries(data.sundayLogs)) {
        if (!isValidDateKey(key) || !val || typeof val !== 'object') continue;
        sundayLogs[key] = {
          weekKey: key,
          completedIds: Array.isArray(val.completedIds) ? val.completedIds.map(String) : [],
          notes: {
            content: String(val.notes?.content ?? ''),
            research: String(val.notes?.research ?? ''),
            development: String(val.notes?.development ?? ''),
          },
          deepDiveTopicId: String(val.deepDiveTopicId ?? ''),
          updatedAt: typeof val.updatedAt === 'string' ? val.updatedAt : new Date().toISOString(),
        };
      }
    }

    const topics: TopicItem[] = Array.isArray(data.topics)
      ? data.topics
          .filter((t): t is TopicItem => Boolean(t && typeof t.id === 'string' && typeof t.title === 'string'))
          .map((t) => ({
            id: t.id,
            title: t.title,
            description: String(t.description ?? ''),
            links: Array.isArray(t.links) ? t.links.filter((l) => typeof l === 'string') : [],
            priority: t.priority === 'high' || t.priority === 'low' ? t.priority : 'medium',
            status: t.status === 'learning' || t.status === 'completed' ? t.status : 'pending',
            isDeepDive: Boolean(t.isDeepDive),
            weekKey: isValidDateKey(t.weekKey) ? t.weekKey : getSundayForDateKey(todayKey),
            createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
            updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : new Date().toISOString(),
          }))
      : [];

    const journals: Record<string, JournalEntry> = {};
    if (data.journals && typeof data.journals === 'object') {
      for (const [key, val] of Object.entries(data.journals)) {
        if (!isValidDateKey(key) || !val || typeof val !== 'object') continue;
        journals[key] = {
          dateKey: key,
          learned: String(val.learned ?? ''),
          built: String(val.built ?? ''),
          accomplished: String(val.accomplished ?? ''),
          improve: String(val.improve ?? ''),
          updatedAt: typeof val.updatedAt === 'string' ? val.updatedAt : new Date().toISOString(),
        };
      }
    }

    const growthEntries: GrowthEntry[] = Array.isArray(data.growthEntries)
      ? data.growthEntries
          .map((raw) => sanitizeGrowthEntry(raw))
          .filter((g): g is GrowthEntry => g !== null)
      : [];

    return { settings, customHabits, dailyLogs, sundayLogs, topics, journals, growthEntries };
  } catch {
    return null;
  }
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvExport(snapshot: TrackerDatabaseSnapshot): string {
  const rows: string[] = [
    [
      'Record Type',
      'Date',
      'Completed',
      'Total',
      'Percentage',
      'LinkedIn Messages',
      'Tasks Completed',
      'Notes / Journal',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  const sortedDaily = Object.values(snapshot.dailyLogs).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey),
  );
  for (const log of sortedDaily) {
    const pct = calculatePercentage(log.completedIds.length, log.totalTasks);
    const notesText = Object.entries(log.notes)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => `${k}: ${v.trim()}`)
      .join(' | ');
    rows.push(
      [
        'Daily',
        log.dateKey,
        log.completedIds.length,
        log.totalTasks,
        `${pct}%`,
        log.linkedinMessages,
        log.completedIds.join('; '),
        notesText,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  const sortedSunday = Object.values(snapshot.sundayLogs).sort((a, b) =>
    a.weekKey.localeCompare(b.weekKey),
  );
  for (const sLog of sortedSunday) {
    const pct = calculatePercentage(sLog.completedIds.length, ALL_SUNDAY_TASK_IDS.length);
    const notesText = [
      sLog.notes.content && `content: ${sLog.notes.content}`,
      sLog.notes.research && `research: ${sLog.notes.research}`,
      sLog.notes.development && `development: ${sLog.notes.development}`,
    ]
      .filter(Boolean)
      .join(' | ');
    rows.push(
      [
        'Sunday',
        sLog.weekKey,
        sLog.completedIds.length,
        ALL_SUNDAY_TASK_IDS.length,
        `${pct}%`,
        '',
        sLog.completedIds.join('; '),
        notesText,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  const sortedJournals = Object.values(snapshot.journals)
    .filter(hasJournalContent)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  for (const j of sortedJournals) {
    const body = [
      j.learned && `Learned: ${j.learned}`,
      j.built && `Built: ${j.built}`,
      j.accomplished && `Accomplished: ${j.accomplished}`,
      j.improve && `Improve: ${j.improve}`,
    ]
      .filter(Boolean)
      .join(' | ');
    rows.push(['Journal', j.dateKey, '', '', '', '', '', body].map(escapeCsvCell).join(','));
  }

  const sortedGrowth = [...(snapshot.growthEntries ?? [])].sort((a, b) =>
    b.periodKey.localeCompare(a.periodKey),
  );
  for (const g of sortedGrowth) {
    const details = [g.title, g.notes, g.link].filter(Boolean).join(' | ');
    rows.push(
      [`Growth:${g.programId}`, g.periodKey, g.status === 'done' ? 1 : 0, 1, '', '', g.status, details]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

export function getAccountInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'P';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function validateAccountName(
  raw: string,
  existingNames: readonly string[],
  excludeName?: string,
): { valid: boolean; name: string; error?: string } {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) return { valid: false, name: '', error: 'Please enter a name for this account.' };
  if (name.length > 40) {
    return { valid: false, name, error: 'Account name must be 40 characters or fewer.' };
  }
  const normalized = name.toLowerCase();
  const excluded = excludeName?.trim().replace(/\s+/g, ' ').toLowerCase();
  const duplicate = existingNames.some((n) => {
    const k = n.trim().replace(/\s+/g, ' ').toLowerCase();
    return k === normalized && k !== excluded;
  });
  if (duplicate) {
    return { valid: false, name, error: 'An account with this name already exists.' };
  }
  return { valid: true, name };
}

export function sanitizeTimeString(raw: string, fallback = '09:00'): string {
  return /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
}

export function sanitizeRemindersForCloud(
  reminders: TrackerDatabaseSnapshot['settings']['reminders'],
): TrackerDatabaseSnapshot['settings']['reminders'] {
  return {
    daily: {
      enabled: Boolean(reminders.daily?.enabled),
      time: sanitizeTimeString(reminders.daily?.time ?? '09:00', '09:00'),
      message: String(reminders.daily?.message ?? '').slice(0, 240),
    },
    sunday: {
      enabled: Boolean(reminders.sunday?.enabled),
      time: sanitizeTimeString(reminders.sunday?.time ?? '10:00', '10:00'),
      message: String(reminders.sunday?.message ?? '').slice(0, 240),
    },
    evening: {
      enabled: Boolean(reminders.evening?.enabled),
      time: sanitizeTimeString(reminders.evening?.time ?? '21:00', '21:00'),
      message: String(reminders.evening?.message ?? '').slice(0, 240),
    },
  };
}

export function sanitizeCustomizations(raw?: Partial<AccountCustomizations> | null): AccountCustomizations {
  const base = createDefaultCustomizations();
  if (!raw || typeof raw !== 'object') return base;

  const validCategories: SundayCategoryKey[] = ['content', 'research', 'development'];

  const coreHabitOverrides: AccountCustomizations['coreHabitOverrides'] = {};
  if (raw.coreHabitOverrides && typeof raw.coreHabitOverrides === 'object') {
    for (const [k, v] of Object.entries(raw.coreHabitOverrides).slice(0, 20)) {
      if (!v || typeof v !== 'object') continue;
      coreHabitOverrides[k.slice(0, 64)] = {
        ...(typeof v.label === 'string' && v.label.trim() ? { label: v.label.trim().slice(0, 140) } : {}),
        ...(typeof v.category === 'string' && v.category.trim() ? { category: v.category.trim().slice(0, 40) } : {}),
        ...(typeof v.notePlaceholder === 'string' ? { notePlaceholder: v.notePlaceholder.trim().slice(0, 140) } : {}),
      };
    }
  }

  const sundayTaskOverrides: Record<string, string> = {};
  if (raw.sundayTaskOverrides && typeof raw.sundayTaskOverrides === 'object') {
    for (const [k, v] of Object.entries(raw.sundayTaskOverrides).slice(0, 30)) {
      if (typeof v === 'string' && v.trim()) {
        sundayTaskOverrides[k.slice(0, 64)] = v.trim().slice(0, 140);
      }
    }
  }

  const customSundayTasks: AccountCustomizations['customSundayTasks'] = Array.isArray(raw.customSundayTasks)
    ? raw.customSundayTasks
        .filter(
          (ct) =>
            ct &&
            typeof ct.id === 'string' &&
            typeof ct.label === 'string' &&
            ct.label.trim() &&
            validCategories.includes(ct.category),
        )
        .slice(0, 30)
        .map((ct) => ({
          id: ct.id.slice(0, 128),
          category: ct.category,
          label: ct.label.trim().slice(0, 140),
        }))
    : [];

  return {
    tagline: typeof raw.tagline === 'string' ? raw.tagline.trim().slice(0, 140) : '',
    timeZone:
      typeof raw.timeZone === 'string' && isValidTimeZone(raw.timeZone)
        ? raw.timeZone.trim()
        : '',
    hiddenCoreHabitIds: Array.isArray(raw.hiddenCoreHabitIds)
      ? Array.from(new Set(raw.hiddenCoreHabitIds.map((id) => String(id).slice(0, 64)))).slice(0, 20)
      : [],
    coreHabitOverrides,
    hiddenSundayTaskIds: Array.isArray(raw.hiddenSundayTaskIds)
      ? Array.from(new Set(raw.hiddenSundayTaskIds.map((id) => String(id).slice(0, 64)))).slice(0, 30)
      : [],
    sundayTaskOverrides,
    customSundayTasks,
  };
}

const VALID_GROWTH_KINDS: readonly GrowthEntryKind[] = [
  'weekly-win',
  'linkedin-thought',
  'mentor-coffee',
  'industry-pulse',
  'monthly-build',
  'cold-outreach',
  'weekly-publish',
  'skill-sprint',
  'pulse-leader',
];

export function sanitizeGrowthEntry(raw: unknown): GrowthEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 128) : '';
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 180) : '';
  const programId = obj.programId as GrowthEntryKind;
  if (!id || !title || !VALID_GROWTH_KINDS.includes(programId)) return null;

  const rawPeriod = typeof obj.periodKey === 'string' ? obj.periodKey.trim() : '';
  const periodKey = /^\d{4}-\d{2}(-\d{2})?$/.test(rawPeriod)
    ? rawPeriod
    : formatDateKey(new Date());

  const nowIso = new Date().toISOString();
  return {
    id,
    programId,
    periodKey,
    title,
    notes: typeof obj.notes === 'string' ? obj.notes.slice(0, 2000) : '',
    link: typeof obj.link === 'string' ? (sanitizeUrl(obj.link) ?? '') : '',
    status: obj.status === 'done' ? 'done' : 'active',
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : nowIso,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : nowIso,
  };
}

export function computeGrowthProgress(
  entries: readonly GrowthEntry[],
  year: string,
): {
  byProgram: Record<GrowthProgramId, number>;
  leadersCount: number;
  totalLogged: number;
} {
  const byProgram: Record<GrowthProgramId, number> = {
    'weekly-win': 0,
    'linkedin-thought': 0,
    'mentor-coffee': 0,
    'industry-pulse': 0,
    'monthly-build': 0,
    'cold-outreach': 0,
    'weekly-publish': 0,
    'skill-sprint': 0,
  };
  let leadersCount = 0;
  let totalLogged = 0;

  for (const entry of entries) {
    if (entry.programId === 'pulse-leader') {
      leadersCount += 1;
      continue;
    }
    if (year !== 'all' && !entry.periodKey.startsWith(year)) continue;
    if (entry.programId in byProgram) {
      byProgram[entry.programId as GrowthProgramId] += 1;
      totalLogged += 1;
    }
  }

  return { byProgram, leadersCount, totalLogged };
}

export function getGrowthProgramDef(id: GrowthProgramId) {
  return GROWTH_PROGRAMS.find((p) => p.id === id) ?? GROWTH_PROGRAMS[0];
}
