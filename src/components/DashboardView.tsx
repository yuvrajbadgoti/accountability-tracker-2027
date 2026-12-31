import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import {
  type AccountCustomizations,
  type CustomHabit,
  type DailyLogRecord,
  type JournalEntry,
  type NavSection,
  type SundayLogRecord,
  type TopicItem,
} from '../types/tracker';
import {
  calculatePercentage,
  formatFullDate,
  formatShortDate,
  getActiveHabitsForDate,
  getAllActiveSundayTaskIds,
  getCurrentStreak,
  getDayCompletionStatus,
  getMonthlyProgress,
  getSundayForDateKey,
  getYearDateKeys,
  hasJournalContent,
} from '../utils/trackerLogic';

interface DashboardViewProps {
  todayKey: string;
  activeDateKey: string;
  dailyLogs: Record<string, DailyLogRecord>;
  sundayLogs: Record<string, SundayLogRecord>;
  customHabits: CustomHabit[];
  customizations?: AccountCustomizations;
  journals: Record<string, JournalEntry>;
  topics: TopicItem[];
  onNavigate: (section: NavSection) => void;
  onInspectDate: (dateKey: string) => void;
}

export function DashboardView({
  todayKey,
  activeDateKey,
  dailyLogs,
  sundayLogs,
  customHabits,
  customizations,
  journals,
  topics,
  onNavigate,
  onInspectDate,
}: DashboardViewProps) {
  const habitsToday = getActiveHabitsForDate(customHabits, activeDateKey, customizations);
  const dailyLog = dailyLogs[activeDateKey];
  const dailyDone = habitsToday.filter((h) => dailyLog?.completedIds.includes(h.id)).length;
  const dailyTotal = Math.max(habitsToday.length, dailyLog?.totalTasks ?? habitsToday.length);
  const dailyPct = calculatePercentage(dailyDone, dailyTotal);

  const sundayKey = getSundayForDateKey(activeDateKey);
  const sundayLog = sundayLogs[sundayKey];
  const activeSundayIds = getAllActiveSundayTaskIds(customizations);
  const sundayDone = activeSundayIds.filter((id) => sundayLog?.completedIds.includes(id)).length;
  const sundayTotal = activeSundayIds.length;
  const sundayPct = calculatePercentage(sundayDone, sundayTotal);

  const streak = getCurrentStreak(dailyLogs, customHabits, activeDateKey);
  const monthly = getMonthlyProgress(dailyLogs, customHabits, activeDateKey);

  const completedHabits = habitsToday.filter((h) => dailyLog?.completedIds.includes(h.id));
  const pendingHabits = habitsToday.filter((h) => !dailyLog?.completedIds.includes(h.id));

  const recentJournals = Object.values(journals)
    .filter(hasJournalContent)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 3);

  const heatmapYear = activeDateKey.startsWith('2027') ? 2027 : Number(activeDateKey.slice(0, 4));
  const yearDays = getYearDateKeys(heatmapYear);
  const activeTopicsCount = topics.filter((t) => t.status !== 'completed').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            {activeDateKey === todayKey ? 'Today' : activeDateKey} · What did I actually accomplish today?
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatFullDate(activeDateKey)}
          </h1>
          {customizations?.tagline && (
            <p className="text-sm text-[#545a56] dark:text-[#a2a8a4]">
              {customizations.tagline}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('daily')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <span>Open daily checklist</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#e0e3de] dark:border-[#242926]">
        <div className="py-4 pr-4 lg:pr-6 border-r border-b lg:border-b-0 border-[#e0e3de] dark:border-[#242926] space-y-2">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">Daily progress</div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums">
              {dailyDone}/{dailyTotal}
            </span>
            <span className="font-mono text-xs tabular-nums text-[#15803d] dark:text-[#4ade80]">
              {dailyPct}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#e4e7e2] dark:bg-[#232825] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${dailyPct / 100})` }}
            />
          </div>
        </div>

        <div className="py-4 pl-4 lg:px-6 border-b lg:border-b-0 lg:border-r border-[#e0e3de] dark:border-[#242926] space-y-2">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">Weekly Sunday</div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums">
              {sundayDone}/{sundayTotal}
            </span>
            <span className="font-mono text-xs tabular-nums text-[#616763] dark:text-[#969d98]">
              {sundayPct}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#e4e7e2] dark:bg-[#232825] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${sundayPct / 100})` }}
            />
          </div>
        </div>

        <div className="py-4 pr-4 lg:px-6 border-r border-[#e0e3de] dark:border-[#242926] space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">Current streak</div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tabular-nums">{streak}</span>
            <span className="text-xs text-[#616763] dark:text-[#969d98]">
              {streak === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div className="text-xs text-[#6f7671] dark:text-[#868e88]">
            {activeTopicsCount} open {activeTopicsCount === 1 ? 'topic' : 'topics'} in backlog
          </div>
        </div>

        <div className="py-4 pl-4 lg:pl-6 space-y-2">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">Monthly consistency</div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold tabular-nums">
              {monthly.percentage}%
            </span>
            <span className="font-mono text-xs tabular-nums text-[#616763] dark:text-[#969d98]">
              {monthly.completedTasks}/{monthly.totalPossible}
            </span>
          </div>
          <div className="text-xs text-[#6f7671] dark:text-[#868e88] font-mono tabular-nums">
            {monthly.completedDays} full · {monthly.partialDays} partial
          </div>
        </div>
      </section>

      {/* Yearly Consistency Heatmap */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold">{heatmapYear} consistency heatmap</h2>
            <p className="text-xs text-[#616763] dark:text-[#969d98]">
              Click any date to inspect its record without overwriting history.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#616763] dark:text-[#969d98]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#dfe3dd] dark:bg-[#232825]" />
              <span>None</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#eab308]" />
              <span>Partial</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#16a34a] dark:bg-[#22c55e]" />
              <span>Complete</span>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1 min-w-[740px]">
            {yearDays.map((key) => {
              const log = dailyLogs[key];
              const activeCount = getActiveHabitsForDate(customHabits, key, customizations).length;
              const status = getDayCompletionStatus(log, activeCount);
              const count = log?.completedIds.length ?? 0;
              const target = log?.totalTasks ?? activeCount;
              const colorClass =
                status === 'completed'
                  ? 'bg-[#16a34a] dark:bg-[#22c55e]'
                  : status === 'partial'
                    ? 'bg-[#eab308] dark:bg-[#facc15]'
                    : 'bg-[#e6e9e4] dark:bg-[#202522]';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onInspectDate(key)}
                  title={`${key}: ${count}/${target} (${status})`}
                  aria-label={`${formatFullDate(key)}: ${count} of ${target} completed`}
                  className={`w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-[2px] transition-transform hover:scale-125 cursor-pointer ${colorClass}`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Tasks Split + Recent Journal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522] flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Today&apos;s tasks</h2>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="text-xs font-medium text-[#15803d] dark:text-[#4ade80] hover:underline cursor-pointer"
            >
              Manage checklist
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#ecefe9] dark:divide-[#202522]">
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-[#616763] dark:text-[#969d98]">
                <span>Completed</span>
                <span className="font-mono tabular-nums">{completedHabits.length}</span>
              </div>
              {completedHabits.length === 0 ? (
                <p className="text-xs text-[#707772] dark:text-[#7f8782]">
                  Nothing checked off yet today.
                </p>
              ) : (
                <ul className="space-y-2">
                  {completedHabits.map((h) => (
                    <li key={h.id} className="flex items-start gap-2 text-sm">
                      <CheckCircle2
                        className="w-4 h-4 mt-0.5 shrink-0 text-[#16a34a] dark:text-[#4ade80]"
                        aria-hidden="true"
                      />
                      <span className="text-[#4a514d] dark:text-[#c7ccc8] leading-snug">
                        {h.label}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-medium text-[#616763] dark:text-[#969d98]">
                <span>Pending</span>
                <span className="font-mono tabular-nums">{pendingHabits.length}</span>
              </div>
              {pendingHabits.length === 0 ? (
                <p className="text-xs text-[#15803d] dark:text-[#4ade80] font-medium">
                  All habits complete for today.
                </p>
              ) : (
                <ul className="space-y-2">
                  {pendingHabits.map((h) => (
                    <li key={h.id} className="flex items-start gap-2 text-sm">
                      <Circle
                        className="w-4 h-4 mt-0.5 shrink-0 text-[#9ca39e] dark:text-[#666f69]"
                        aria-hidden="true"
                      />
                      <span className="text-[#1f2421] dark:text-[#e1e5e1] leading-snug">
                        {h.label}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522] flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Recent journal entries</h2>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="text-xs font-medium text-[#15803d] dark:text-[#4ade80] hover:underline cursor-pointer"
            >
              Write entry
            </button>
          </div>

          {recentJournals.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#3c423e] dark:text-[#cfd4d0]">
                No journal entries yet.
              </p>
              <p className="text-xs text-[#6a716c] dark:text-[#89918b]">
                Capture what you learned, built, accomplished, and want to improve.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ecefe9] dark:divide-[#202522]">
              {recentJournals.map((entry) => {
                const snippet =
                  entry.accomplished.trim() ||
                  entry.learned.trim() ||
                  entry.built.trim() ||
                  entry.improve.trim();
                return (
                  <li key={entry.dateKey}>
                    <button
                      type="button"
                      onClick={() => onInspectDate(entry.dateKey)}
                      className="w-full text-left px-5 py-3.5 hover:bg-[#f6f8f5] dark:hover:bg-[#1a1e1c] transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{formatShortDate(entry.dateKey)}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#707772] dark:text-[#848c86]">
                          {entry.dateKey}
                        </span>
                      </div>
                      <p className="text-xs text-[#5b625d] dark:text-[#9ca39e] line-clamp-2 leading-relaxed">
                        {snippet}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
