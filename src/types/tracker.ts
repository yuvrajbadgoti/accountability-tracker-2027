export type NavSection =
  | 'dashboard'
  | 'daily'
  | 'sunday'
  | 'growth'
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
  timeZone?: string;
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

export type GrowthProgramId =
  | 'weekly-win'
  | 'linkedin-thought'
  | 'mentor-coffee'
  | 'industry-pulse'
  | 'monthly-build'
  | 'cold-outreach'
  | 'weekly-publish'
  | 'skill-sprint';

export type GrowthEntryKind = GrowthProgramId | 'pulse-leader';

export interface GrowthEntry {
  id: string;
  programId: GrowthEntryKind;
  periodKey: string; // YYYY-MM-DD (weekly/leader) or YYYY-MM (monthly)
  title: string;
  notes: string;
  link: string;
  status: 'active' | 'done';
  createdAt: string;
  updatedAt: string;
}

export interface GrowthProgramDef {
  id: GrowthProgramId;
  index: string;
  title: string;
  shortTitle: string;
  cadence: 'weekly' | 'monthly';
  cadenceLabel: string;
  yearlyTarget: number;
  description: string;
  titleLabel: string;
  titlePlaceholder: string;
  notesLabel: string;
  notesPlaceholder: string;
  linkPlaceholder: string;
  hasStatus?: boolean;
  activeStatusLabel?: string;
  doneStatusLabel?: string;
}

export const GROWTH_PROGRAMS: readonly GrowthProgramDef[] = [
  {
    id: 'weekly-win',
    index: '01',
    title: 'Your Weekly Wins Archive',
    shortTitle: 'Weekly Wins',
    cadence: 'weekly',
    cadenceLabel: 'Every Friday',
    yearlyTarget: 52,
    description:
      'Every Friday, write down one win from the week. A project you shipped, a skill you learned, a conversation that mattered. By December, you’ll have 52 proof points for your next promotion or job search.',
    titleLabel: 'Win of the week',
    titlePlaceholder: 'e.g., Shipped v2 multi-account sync ahead of schedule',
    notesLabel: 'Why it mattered / proof details',
    notesPlaceholder: 'Impact, numbers, feedback, or link to evidence…',
    linkPlaceholder: 'Optional proof link (https://...)',
  },
  {
    id: 'linkedin-thought',
    index: '02',
    title: 'LinkedIn Thought Library',
    shortTitle: 'Thought Library',
    cadence: 'weekly',
    cadenceLabel: 'Weekly',
    yearlyTarget: 52,
    description:
      'Once a week, save one industry insight, lesson learned, or observation about your work. Not polished posts. Just raw notes. By Q4, you’ll have a year’s worth of content ideas and a clear POV in your field.',
    titleLabel: 'Raw idea / insight',
    titlePlaceholder: 'e.g., Why small daily logs beat big quarterly plans',
    notesLabel: 'Raw notes',
    notesPlaceholder: 'Unpolished thoughts, examples, or a sharp takeaway…',
    linkPlaceholder: 'Optional source URL (https://...)',
  },
  {
    id: 'mentor-coffee',
    index: '03',
    title: 'The Monthly Mentor Coffee',
    shortTitle: 'Mentor Coffee',
    cadence: 'monthly',
    cadenceLabel: 'Monthly',
    yearlyTarget: 12,
    description:
      'Once a month, reach out to someone whose career you admire. Ask one thoughtful question. 12 conversations = a network that actually opens doors and a clearer picture of where you’re headed.',
    titleLabel: 'Person & role',
    titlePlaceholder: 'e.g., Maya Patel — Staff Security Engineer',
    notesLabel: 'Question asked & takeaways',
    notesPlaceholder: 'Your thoughtful question and what you learned from the conversation…',
    linkPlaceholder: 'Optional LinkedIn / profile URL (https://...)',
    hasStatus: true,
    activeStatusLabel: 'Reached out',
    doneStatusLabel: 'Completed',
  },
  {
    id: 'industry-pulse',
    index: '04',
    title: 'The Industry Pulse Tracker',
    shortTitle: 'Industry Pulse',
    cadence: 'weekly',
    cadenceLabel: 'Every Sunday · 15m',
    yearlyTarget: 52,
    description:
      'Pick 5 leaders or publications in your field. Spend 15 minutes every Sunday seeing what they’re talking about. By December, you’ll spot trends before your peers and have informed opinions that make you stand out.',
    titleLabel: 'Key trend or topic spotted',
    titlePlaceholder: 'e.g., Shift toward local-first apps and zero-trust defaults',
    notesLabel: 'Sunday 15-min review notes',
    notesPlaceholder: 'What your 5 leaders/publications discussed and your take on it…',
    linkPlaceholder: 'Optional article or post URL (https://...)',
  },
  {
    id: 'monthly-build',
    index: '05',
    title: 'Build One Thing Per Month',
    shortTitle: 'Monthly Build',
    cadence: 'monthly',
    cadenceLabel: 'Monthly',
    yearlyTarget: 12,
    description:
      'January through December, ship something every 30 days. A side project, a new process at work, a presentation, a piece of content. 12 months = 12 tangible proof points that you execute, not just plan.',
    titleLabel: 'What you’re building / shipping',
    titlePlaceholder: 'e.g., Automated CTF write-up generator CLI',
    notesLabel: 'Scope, progress & outcome',
    notesPlaceholder: 'What it solves, milestones hit, and lessons from shipping…',
    linkPlaceholder: 'Optional repo or live demo URL (https://...)',
    hasStatus: true,
    activeStatusLabel: 'Building',
    doneStatusLabel: 'Shipped',
  },
  {
    id: 'cold-outreach',
    index: '06',
    title: 'The Cold Outreach Challenge',
    shortTitle: 'Cold Outreach',
    cadence: 'weekly',
    cadenceLabel: 'Weekly',
    yearlyTarget: 52,
    description:
      'Send one cold email or DM every week to someone you want to learn from or work with. No asks, just value or genuine curiosity. 52 messages = opportunities you never would’ve had by waiting to be discovered.',
    titleLabel: 'Person & company / context',
    titlePlaceholder: 'e.g., Sam Lee at Acme — appreciated their eBPF post',
    notesLabel: 'Message value / follow-up',
    notesPlaceholder: 'No asks — what insight, compliment, or genuine question you shared…',
    linkPlaceholder: 'Optional profile / email reference URL',
    hasStatus: true,
    activeStatusLabel: 'Sent',
    doneStatusLabel: 'Replied',
  },
  {
    id: 'weekly-publish',
    index: '07',
    title: 'Publish Your Work Weekly',
    shortTitle: 'Weekly Publish',
    cadence: 'weekly',
    cadenceLabel: 'Weekly',
    yearlyTarget: 52,
    description:
      'Every week, share something publicly. A LinkedIn post, a project update, a lesson learned, a portfolio piece. 52 posts = visibility, credibility, and inbound opportunities you can’t get by staying quiet.',
    titleLabel: 'Published piece title',
    titlePlaceholder: 'e.g., LinkedIn post: 3 lessons from solving 20 CTFs',
    notesLabel: 'Summary & response',
    notesPlaceholder: 'Platform, angle used, and any notable comments or inbound leads…',
    linkPlaceholder: 'Published post URL (https://...)',
  },
  {
    id: 'skill-sprint',
    index: '08',
    title: 'The Monthly Skill Sprint',
    shortTitle: 'Skill Sprint',
    cadence: 'monthly',
    cadenceLabel: 'Monthly · 30 days',
    yearlyTarget: 12,
    description:
      'Pick one skill gap that’s holding you back. Spend 30 days closing it by taking a course, building a project, practicing daily. 12 months = 12 new capabilities that completely change what you’re qualified for.',
    titleLabel: 'Skill gap target',
    titlePlaceholder: 'e.g., Kubernetes security & network policies',
    notesLabel: '30-day plan & practice log',
    notesPlaceholder: 'Course, mini-project, daily drills, and proof of completion…',
    linkPlaceholder: 'Optional course or project URL (https://...)',
    hasStatus: true,
    activeStatusLabel: 'In progress',
    doneStatusLabel: 'Completed',
  },
] as const;

export interface TrackerDatabaseSnapshot {
  settings: AppSettings;
  customHabits: CustomHabit[];
  dailyLogs: Record<string, DailyLogRecord>;
  sundayLogs: Record<string, SundayLogRecord>;
  topics: TopicItem[];
  journals: Record<string, JournalEntry>;
  growthEntries?: GrowthEntry[];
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
