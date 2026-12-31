import { ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, Circle } from 'lucide-react';
import {
  type AccountCustomizations,
  type CustomHabit,
  type DailyLogRecord,
  type JournalEntry,
  type SundayLogRecord,
} from '../types/tracker';
import {
  addMonths,
  formatFullDate,
  formatMonthYear,
  getActiveHabitsForDate,
  getAllActiveSundayTaskIds,
  getDayCompletionStatus,
  getMonthGridCells,
  hasJournalContent,
  isSundayDate,
  parseDateKey,
} from '../utils/trackerLogic';

interface CalendarViewProps {
  todayKey: string;
  monthAnchorKey: string;
  selectedDateKey: string;
  dailyLogs: Record<string, DailyLogRecord>;
  sundayLogs: Record<string, SundayLogRecord>;
  customHabits: CustomHabit[];
  customizations?: AccountCustomizations;
  journals: Record<string, JournalEntry>;
  onChangeMonth: (nextMonthKey: string) => void;
  onSelectDate: (dateKey: string) => void;
  onOpenDailyForDate: (dateKey: string) => void;
  onOpenJournalForDate: (dateKey: string) => void;
  onOpenSundayForWeek: (weekKey: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  todayKey,
  monthAnchorKey,
  selectedDateKey,
  dailyLogs,
  sundayLogs,
  customHabits,
  customizations,
  journals,
  onChangeMonth,
  onSelectDate,
  onOpenDailyForDate,
  onOpenJournalForDate,
  onOpenSundayForWeek,
}: CalendarViewProps) {
  const anchor = parseDateKey(monthAnchorKey);
  const cells = getMonthGridCells(anchor.getFullYear(), anchor.getMonth());
  const sundayTotal = getAllActiveSundayTaskIds(customizations).length;

  const selectedLog = dailyLogs[selectedDateKey];
  const selectedHabits = getActiveHabitsForDate(customHabits, selectedDateKey, customizations);
  const selectedDone = selectedLog?.completedIds.length ?? 0;
  const selectedTotal = Math.max(selectedHabits.length, selectedLog?.totalTasks ?? selectedHabits.length);
  const selectedJournal = journals[selectedDateKey];
  const selectedIsSunday = isSundayDate(selectedDateKey);
  const selectedSundayLog = selectedIsSunday ? sundayLogs[selectedDateKey] : undefined;

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Monthly calendar · Click any date to inspect historical records
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatMonthYear(monthAnchorKey)}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Navigate month"
            className="inline-flex items-center rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onChangeMonth(addMonths(monthAnchorKey, -1))}
              aria-label="Previous month"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeMonth(todayKey);
                onSelectDate(todayKey);
              }}
              className="px-3 min-h-[40px] text-xs font-medium border-x border-[#d8dcd6] dark:border-[#2a2f2c] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onChangeMonth(addMonths(monthAnchorKey, 1))}
              aria-label="Next month"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Calendar Grid */}
        <section className="xl:col-span-8 bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-4 text-xs text-[#616763] dark:text-[#969d98] flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a] dark:bg-[#22c55e]" />
              <span>Completed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#eab308] dark:bg-[#facc15]" />
              <span>Partial</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#cbd1ca] dark:bg-[#3a413c]" />
              <span>No tasks</span>
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-[#616763] dark:text-[#969d98]">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map(({ dateKey, inCurrentMonth }) => {
              const log = dailyLogs[dateKey];
              const habitsCount = getActiveHabitsForDate(customHabits, dateKey, customizations).length;
              const status = getDayCompletionStatus(log, habitsCount);
              const done = log?.completedIds.length ?? 0;
              const total = Math.max(habitsCount, log?.totalTasks ?? habitsCount);
              const isSelected = dateKey === selectedDateKey;
              const isToday = dateKey === todayKey;
              const dayNum = parseInt(dateKey.slice(8, 10), 10);
              const sundayLog = isSundayDate(dateKey) ? sundayLogs[dateKey] : undefined;

              const cellColor =
                status === 'completed'
                  ? 'bg-[#e6f6ec] dark:bg-[#162f20] border-[#86efac] dark:border-[#22643a] text-[#14532d] dark:text-[#bbf7d0]'
                  : status === 'partial'
                    ? 'bg-[#fef9e7] dark:bg-[#2c2510] border-[#fcd34d] dark:border-[#6e5614] text-[#78350f] dark:text-[#fde68a]'
                    : 'bg-[#f6f7f5] dark:bg-[#191d1b] border-[#e4e7e2] dark:border-[#242926] text-[#3f4641] dark:text-[#b2b9b4]';

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => onSelectDate(dateKey)}
                  aria-label={`${formatFullDate(dateKey)}: ${done} of ${total} tasks`}
                  className={`min-h-[60px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-lg border text-left flex flex-col justify-between transition-all cursor-pointer ${cellColor} ${
                    inCurrentMonth ? 'opacity-100' : 'opacity-40'
                  } ${
                    isSelected
                      ? 'ring-2 ring-[#16a34a] dark:ring-[#4ade80] ring-offset-1 dark:ring-offset-[#141715]'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday ? 'font-bold underline underline-offset-2' : 'font-medium'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {hasJournalContent(journals[dateKey]) && (
                      <span className="text-[10px] font-medium opacity-75" title="Has journal entry">
                        J
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-mono text-[10px] sm:text-[11px] tabular-nums font-medium">
                      {done}/{total}
                    </div>
                    {sundayLog && sundayLog.completedIds.length > 0 && (
                      <div className="font-mono text-[9px] tabular-nums opacity-80 hidden sm:block">
                        Sun {sundayLog.completedIds.length}/{sundayTotal}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Date Record Inspector */}
        <section className="xl:col-span-4 bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522] space-y-1">
            <div className="text-xs text-[#616763] dark:text-[#969d98] font-mono tabular-nums">
              {selectedDateKey}
            </div>
            <h2 className="text-base font-semibold">{formatFullDate(selectedDateKey)}</h2>
          </div>

          <div className="p-5 space-y-5">
            {/* Daily snapshot */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#545a56] dark:text-[#a2a8a4]">
                  Daily habits ({selectedDone}/{selectedTotal})
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenDailyForDate(selectedDateKey)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] dark:text-[#4ade80] hover:underline cursor-pointer"
                >
                  <span>Open</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <ul className="space-y-2">
                {selectedHabits.map((h) => {
                  const checked = selectedLog?.completedIds.includes(h.id) ?? false;
                  const note = selectedLog?.notes[h.id]?.trim();
                  return (
                    <li key={h.id} className="flex items-start gap-2 text-xs">
                      {checked ? (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0 text-[#16a34a] dark:text-[#4ade80] mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-4 h-4 shrink-0 text-[#9ca39e] dark:text-[#5c645e] mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <div className={checked ? 'font-medium' : 'text-[#616763] dark:text-[#969d98]'}>
                          {h.label}
                        </div>
                        {note && (
                          <div className="text-[11px] text-[#6d746f] dark:text-[#868e88] mt-0.5">
                            {note}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {selectedLog && selectedLog.linkedinMessages > 0 && (
                <div className="text-xs text-[#616763] dark:text-[#969d98] font-mono tabular-nums">
                  LinkedIn messages sent: {selectedLog.linkedinMessages}
                </div>
              )}
            </div>

            {/* Sunday snapshot */}
            {selectedIsSunday && (
              <div className="pt-4 border-t border-[#ecefe9] dark:border-[#202522] flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-[#545a56] dark:text-[#a2a8a4]">
                    Sunday commitments
                  </h3>
                  <p className="font-mono text-sm tabular-nums mt-0.5">
                    {selectedSundayLog?.completedIds.length ?? 0}/{sundayTotal} completed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSundayForWeek(selectedDateKey)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] dark:text-[#4ade80] hover:underline cursor-pointer"
                >
                  <span>View week</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Journal snapshot */}
            <div className="pt-4 border-t border-[#ecefe9] dark:border-[#202522] space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#545a56] dark:text-[#a2a8a4]">
                  Daily journal
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenJournalForDate(selectedDateKey)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] dark:text-[#4ade80] hover:underline cursor-pointer"
                >
                  <span>{hasJournalContent(selectedJournal) ? 'Edit' : 'Write'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {hasJournalContent(selectedJournal) && selectedJournal ? (
                <div className="space-y-2 text-xs text-[#4a514d] dark:text-[#b5bbb7]">
                  {selectedJournal.accomplished && (
                    <p>
                      <span className="font-medium text-[#151716] dark:text-[#eceeea]">
                        Accomplished:
                      </span>{' '}
                      {selectedJournal.accomplished}
                    </p>
                  )}
                  {selectedJournal.learned && (
                    <p>
                      <span className="font-medium text-[#151716] dark:text-[#eceeea]">Learned:</span>{' '}
                      {selectedJournal.learned}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#6a716c] dark:text-[#89918b]">No journal entry saved.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
