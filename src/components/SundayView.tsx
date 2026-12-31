import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import {
  ALL_SUNDAY_TASK_IDS,
  SUNDAY_CATEGORIES,
  type SundayCategoryKey,
  type SundayLogRecord,
  type SundayTaskId,
  type TopicItem,
} from '../types/tracker';
import {
  addDays,
  calculatePercentage,
  formatFullDate,
  formatShortDate,
} from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface SundayViewProps {
  selectedWeekKey: string;
  currentSundayKey: string;
  sundayLog: SundayLogRecord;
  allSundayLogs: Record<string, SundayLogRecord>;
  topics: TopicItem[];
  onSelectWeek: (weekKey: string) => void;
  onToggleTask: (taskId: SundayTaskId) => void;
  onSaveNote: (category: SundayCategoryKey, value: string) => void;
  onSelectDeepDiveTopic: (topicId: string) => void;
  onResetSunday: () => void;
}

export function SundayView({
  selectedWeekKey,
  currentSundayKey,
  sundayLog,
  allSundayLogs,
  topics,
  onSelectWeek,
  onToggleTask,
  onSaveNote,
  onSelectDeepDiveTopic,
  onResetSunday,
}: SundayViewProps) {
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [confirmReset, setConfirmReset] = useState(false);

  const doneCount = sundayLog.completedIds.length;
  const totalCount = ALL_SUNDAY_TASK_IDS.length;
  const pct = calculatePercentage(doneCount, totalCount);

  const historicalSundays = Object.values(allSundayLogs)
    .filter((s) => s.completedIds.length > 0 || s.notes.content || s.notes.research || s.notes.development)
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey));

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Sunday commitments · What did I publish, research and build this week?
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatFullDate(selectedWeekKey)}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div
            role="group"
            aria-label="Navigate Sunday week"
            className="inline-flex items-center rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onSelectWeek(addDays(selectedWeekKey, -7))}
              aria-label="Previous Sunday"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelectWeek(currentSundayKey)}
              className="px-3 min-h-[40px] text-xs font-medium border-x border-[#d8dcd6] dark:border-[#2a2f2c] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer whitespace-nowrap"
            >
              This Sunday
            </button>
            <button
              type="button"
              onClick={() => onSelectWeek(addDays(selectedWeekKey, 7))}
              aria-label="Next Sunday"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Sunday</span>
          </button>
        </div>
      </section>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#616763] dark:text-[#969d98]">
          <span>Weekly commitment progress ({selectedWeekKey})</span>
          <span
            data-testid="sunday-counter"
            className="font-mono font-semibold tabular-nums text-[#151716] dark:text-[#eceeea]"
          >
            {doneCount}/{totalCount} · {pct}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={doneCount}
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-label="Sunday completion"
          className="h-2 w-full bg-[#e4e7e2] dark:bg-[#232825] rounded-full overflow-hidden"
        >
          <div
            className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full transition-transform duration-200 origin-left"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
      </div>

      {/* 3 Category Columns */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {SUNDAY_CATEGORIES.map((category) => {
          const catDone = category.tasks.filter((t) =>
            sundayLog.completedIds.includes(t.id),
          ).length;
          const draftKey = `${selectedWeekKey}:${category.key}`;
          const noteVal = draftNotes[draftKey] ?? sundayLog.notes[category.key];

          return (
            <div
              key={category.key}
              className="flex flex-col bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">
                    {category.index}. {category.title}
                  </h2>
                  <span className="font-mono text-xs font-medium tabular-nums text-[#15803d] dark:text-[#4ade80]">
                    {catDone}/{category.tasks.length}
                  </span>
                </div>
                <p className="text-xs text-[#616763] dark:text-[#969d98] leading-relaxed">
                  {category.description}
                </p>
              </div>

              <ul className="divide-y divide-[#ecefe9] dark:divide-[#202522]">
                {category.tasks.map((task) => {
                  const checked = sundayLog.completedIds.includes(task.id);
                  return (
                    <li key={task.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        aria-label={task.label}
                        onClick={() => onToggleTask(task.id)}
                        className="w-full min-h-[52px] flex items-start gap-3 px-5 py-3.5 text-left hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b] transition-colors cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-[#16a34a] border-[#16a34a] dark:bg-[#22c55e] dark:border-[#22c55e] text-white dark:text-[#07150b]'
                              : 'bg-white dark:bg-[#0f1210] border-[#c4c9c2] dark:border-[#3c433e]'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
                        </span>
                        <span
                          className={`text-sm font-medium leading-snug ${
                            checked
                              ? 'line-through text-[#808782] dark:text-[#727a74]'
                              : 'text-[#151716] dark:text-[#eceeea]'
                          }`}
                        >
                          {task.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="flex-1 flex flex-col px-5 py-4 bg-[#f7f9f6] dark:bg-[#101311] border-t border-[#ecefe9] dark:border-[#202522] space-y-3">
                {category.key === 'research' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="sunday-deep-dive-select"
                      className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
                    >
                      Selected deep-dive topic
                    </label>
                    <select
                      id="sunday-deep-dive-select"
                      value={sundayLog.deepDiveTopicId}
                      onChange={(e) => onSelectDeepDiveTopic(e.target.value)}
                      className="w-full min-h-[38px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-sm cursor-pointer"
                    >
                      <option value="">None selected</option>
                      {topics.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex-1 flex flex-col space-y-1.5">
                  <label
                    htmlFor={`sunday-note-${category.key}`}
                    className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
                  >
                    {category.title} notes
                  </label>
                  <textarea
                    id={`sunday-note-${category.key}`}
                    rows={category.key === 'research' ? 2 : 4}
                    value={noteVal}
                    onChange={(e) =>
                      setDraftNotes((prev) => ({ ...prev, [draftKey]: e.target.value }))
                    }
                    onBlur={() => {
                      const val = draftNotes[draftKey];
                      if (val !== undefined && val !== sundayLog.notes[category.key]) {
                        onSaveNote(category.key, val);
                      }
                    }}
                    placeholder={category.notePlaceholder}
                    className="w-full flex-1 rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 py-2 text-sm resize-y"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Historical Sunday Records */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522]">
          <h2 className="text-base font-semibold">Historical Sunday records</h2>
        </div>

        {historicalSundays.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#6a716c] dark:text-[#89918b]">
            No past Sunday records yet. Check off tasks above to start building your archive.
          </div>
        ) : (
          <ul className="divide-y divide-[#ecefe9] dark:divide-[#202522]">
            {historicalSundays.map((rec) => {
              const recPct = calculatePercentage(rec.completedIds.length, ALL_SUNDAY_TASK_IDS.length);
              const deepTopic = topics.find((t) => t.id === rec.deepDiveTopicId);
              return (
                <li key={rec.weekKey}>
                  <button
                    type="button"
                    onClick={() => onSelectWeek(rec.weekKey)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b] transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-medium">
                        Sunday, {formatShortDate(rec.weekKey)}
                        <span className="ml-2 font-mono text-xs text-[#707772] dark:text-[#848c86]">
                          {rec.weekKey}
                        </span>
                      </div>
                      {deepTopic && (
                        <div className="text-xs text-[#616763] dark:text-[#969d98] truncate">
                          Deep dive: {deepTopic.title}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {rec.completedIds.length}/{ALL_SUNDAY_TASK_IDS.length}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#15803d] dark:text-[#4ade80]">
                        {recPct}%
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmReset}
        title={`Reset Sunday (${formatShortDate(selectedWeekKey)})?`}
        description="This clears all checkboxes and notes for this Sunday week only. Other weeks remain saved."
        confirmLabel="Reset Sunday"
        onConfirm={() => {
          onResetSunday();
          setDraftNotes({});
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
