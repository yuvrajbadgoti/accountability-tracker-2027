export type NavSection =
  | 'dashboard'
  | 'daily'
  | 'sunday'
  | 'topics'
  | 'calendar'
  | 'statistics'
  | 'journal'
  | 'settings';

export type ThemeMode = 'dark' | 'light';

export type AccountKind = 'local' | 'cloud';

export const DEFAULT_ACCOUNT_ID = 'local_default';

export const ACCOUNT_COLORS = [
  '#256348', // forest green
  '#2563eb', // cobalt blue
  '#7c3aed', // violet
  '#b45309', // amber
  '#be123c', // crimson
  '#0f766e', // teal
] as const;

export interface TrackerAccount {
  id: string;
  name: string;
  email?: string;
  kind: AccountKind;
  color: string;
  createdAt: string;
}

export type CoreDailyHabitId =
  | 'read-book'
  | 'daily-record'
  | 'take-photo'
  | 'solve-ctf'
  | 'write-ctf'
  | 'linkedin-messages';

export type SundayTaskId =
  | 'yt-video'
  | 'linkedin-post'
  | 'x-post'
  | 'write-topics'
  | 'start-learning'
  | 'select-deep-topic'
  | 'work-github'
  | 'push-code'
  | 'doc-progress';

export type SundayCategoryKey = 'content' | 'research' | 'development';
export type TopicPriority = 'high' | 'medium' | 'low';
export type TopicStatus = 'pending' | 'learning' | 'completed';
export type StatsTimeframe = 'month' | 'year' | 'all';
export type DayCompletionStatus = 'completed' | 'partial' | 'empty';

export interface DailyHabitDef {
  id: string;
  label: string;
  category: string;
  notePlaceholder: string;
  isCore: boolean;
  hasLinkedinCounter?: boolean;
}

export interface CustomHabit {
  id: string;
  label: string;
  category: string;
  createdAt: string; // YYYY-MM-DD
  archived: boolean;
}

export interface DailyLogRecord {
  dateKey: string; // YYYY-MM-DD
  completedIds: string[];
  totalTasks: number;
  linkedinMessages: number; // 0..50 manual count (default target 5)
  notes: Record<string, string>;
  updatedAt: string;
}

export interface SundayTaskDef {
  id: string;
  label: string;
  category: SundayCategoryKey;
  isCustom?: boolean;
}

export interface SundayCategoryDef {
  key: SundayCategoryKey;
  index: string;
  title: string;
  description: string;
  notePlaceholder: string;
  tasks: SundayTaskDef[];
}

export interface SundayLogRecord {
  weekKey: string; // Sunday YYYY-MM-DD
  completedIds: string[];
  notes: Record<SundayCategoryKey, string>;
  deepDiveTopicId: string;
  updatedAt: string;
}

export interface TaskOverride {
  label?: string;
  category?: string;
  notePlaceholder?: string;
}

export interface CustomSundayTask {
  id: string;
  category: SundayCategoryKey;
  label: string;
}

export interface AccountCustomizations {
  tagline: string;
  hiddenCoreHabitIds: string[];
  coreHabitOverrides: Record<string, TaskOverride>;
  hiddenSundayTaskIds: string[];
  sundayTaskOverrides: Record<string, string>;
  customSundayTasks: CustomSundayTask[];
}

export interface TopicItem {
  id: string;
  title: string;
  description: string;
  links: string[];
  priority: TopicPriority;
  status: TopicStatus;
  isDeepDive: boolean;
  weekKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntry {
  dateKey: string; // YYYY-MM-DD
  learned: string;
  built: string;
  accomplished: string;
  improve: string;
  updatedAt: string;
}

export interface ReminderConfig {
  enabled: boolean;
  time: string; // HH:MM (24h)
  message: string;
}

export interface RemindersState {
  daily: ReminderConfig;
  sunday: ReminderConfig;
  evening: ReminderConfig;
}

export interface AppSettings {
  id: 'app_prefs';
  theme: ThemeMode;
  activeDateKey: string;
  reminders: RemindersState;
  lastReminderFired: Record<string, string>; // key -> YYYY-MM-DD
  customizations?: AccountCustomizations;
}

export interface TrackerDatabaseSnapshot {
  settings: AppSettings;
  customHabits: CustomHabit[];
  dailyLogs: Record<string, DailyLogRecord>;
  sundayLogs: Record<string, SundayLogRecord>;
  topics: TopicItem[];
  journals: Record<string, JournalEntry>;
}

export interface ExportBundle {
  app: 'My Accountability Tracker 2027';
  version: 1;
  exportedAt: string;
  data: TrackerDatabaseSnapshot;
}

export const CORE_DAILY_HABITS: readonly DailyHabitDef[] = [
  {
    id: 'read-book',
    label: 'Read a book.',
    category: 'Reading',
    notePlaceholder: 'Book title, pages read, or key takeaway',
    isCore: true,
  },
  {
    id: 'daily-record',
    label: 'Record something / maintain a daily record.',
    category: 'Record',
    notePlaceholder: 'Brief note about what you captured today',
    isCore: true,
  },
  {
    id: 'take-photo',
    label: 'Take at least one photograph.',
    category: 'Photography',
    notePlaceholder: 'Subject, location, or camera note',
    isCore: true,
  },
  {
    id: 'solve-ctf',
    label: 'Solve a CTF challenge.',
    category: 'CTF',
    notePlaceholder: 'Platform, challenge name, category, or flag notes',
    isCore: true,
  },
  {
    id: 'write-ctf',
    label: 'Write a CTF solution / write-up.',
    category: 'Write-up',
    notePlaceholder: 'Write-up title, summary, or link',
    isCore: true,
  },
  {
    id: 'linkedin-messages',
    label: 'Send 5 LinkedIn messages for networking and earning opportunities.',
    category: 'Networking',
    notePlaceholder: 'Who you reached out to and any follow-ups',
    isCore: true,
    hasLinkedinCounter: true,
  },
] as const;

export const SUNDAY_CATEGORIES: readonly SundayCategoryDef[] = [
  {
    key: 'content',
    index: '01',
    title: 'Content creation',
    description: 'Publish consistently across video, LinkedIn, and X.',
    notePlaceholder: 'Video title, post angles, or published URLs',
    tasks: [
      { id: 'yt-video', label: 'Create and publish one YouTube video.', category: 'content' },
      { id: 'linkedin-post', label: 'Publish one LinkedIn post.', category: 'content' },
      { id: 'x-post', label: 'Publish one X post.', category: 'content' },
    ],
  },
  {
    key: 'research',
    index: '02',
    title: 'Research and learning',
    description: 'Collect unfamiliar concepts, begin studying, and pick a deep dive.',
    notePlaceholder: 'Notes, references, or questions surfaced this week',
    tasks: [
      {
        id: 'write-topics',
        label: 'Write down unfamiliar or unexplored topics.',
        category: 'research',
      },
      { id: 'start-learning', label: 'Start learning collected topics.', category: 'research' },
      {
        id: 'select-deep-topic',
        label: 'Select a topic for deeper exploration.',
        category: 'research',
      },
    ],
  },
  {
    key: 'development',
    index: '03',
    title: 'Project development',
    description: 'Build on a GitHub repository, push real code, and document progress.',
    notePlaceholder: 'Repository, commits, pull requests, or next milestone',
    tasks: [
      { id: 'work-github', label: 'Work on a GitHub project.', category: 'development' },
      { id: 'push-code', label: 'Write and push actual code.', category: 'development' },
      { id: 'doc-progress', label: 'Document project progress.', category: 'development' },
    ],
  },
] as const;

export const ALL_SUNDAY_TASK_IDS: readonly string[] = SUNDAY_CATEGORIES.flatMap((c) =>
  c.tasks.map((t) => t.id),
);

export const DEFAULT_REMINDERS: RemindersState = {
  daily: {
    enabled: false,
    time: '09:00',
    message: 'Check in on your 6 daily habits for today.',
  },
  sunday: {
    enabled: false,
    time: '10:00',
    message: 'Review your Sunday commitments: publish, research, and build.',
  },
  evening: {
    enabled: false,
    time: '21:00',
    message: 'Evening check-in: What did you actually accomplish today?',
  },
};

export const PRIORITY_LABELS: Record<TopicPriority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const TOPIC_STATUS_LABELS: Record<TopicStatus, string> = {
  pending: 'Pending',
  learning: 'Learning',
  completed: 'Completed',
};
