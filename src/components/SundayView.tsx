import { useState, type FormEvent } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccountCustomizations,
  SundayCategoryKey,
  SundayLogRecord,
  SundayTaskDef,
  TopicItem,
} from '../types/tracker';
import {
  addDays,
  calculatePercentage,
  formatFullDate,
  formatShortDate,
  getActiveSundayCategories,
  getAllActiveSundayTaskIds,
} from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface SundayViewProps {
  selectedWeekKey: string;
  currentSundayKey: string;
  sundayLog: SundayLogRecord;
  allSundayLogs: Record<string, SundayLogRecord>;
  topics: TopicItem[];
  customizations?: AccountCustomizations;
  accountName?: string;
  onSelectWeek: (weekKey: string) => void;
  onToggleTask: (taskId: string) => void;
  onSaveNote: (category: SundayCategoryKey, value: string) => void;
  onDeleteNote: (category: SundayCategoryKey) => void;
  onSelectDeepDiveTopic: (topicId: string) => void;
  onAddCustomTask: (category: SundayCategoryKey, label: string) => void;
  onEditTask: (task: SundayTaskDef, label: string) => void;
  onDeleteTask: (task: SundayTaskDef) => void;
  onRestoreDefaultTasks: () => void;
  onDeleteSundayRecord: (weekKey: string) => void;
  onResetSunday: () => void;
}

export function SundayView({
  selectedWeekKey,
  currentSundayKey,
  sundayLog,
  allSundayLogs,
  topics,
  customizations,
  accountName,
  onSelectWeek,
  onToggleTask,
  onSaveNote,
  onDeleteNote,
  onSelectDeepDiveTopic,
  onAddCustomTask,
  onEditTask,
  onDeleteTask,
  onRestoreDefaultTasks,
  onDeleteSundayRecord,
  onResetSunday,
}: SundayViewProps) {
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savedNoteCategory, setSavedNoteCategory] = useState<string | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<{
    key: SundayCategoryKey;
    title: string;
  } | null>(null);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskLabel, setEditTaskLabel] = useState('');
  const [editTaskError, setEditTaskError] = useState('');

  const [addingCategory, setAddingCategory] = useState<SundayCategoryKey | null>(null);
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [newTaskError, setNewTaskError] = useState('');

  const [taskToDelete, setTaskToDelete] = useState<SundayTaskDef | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const categories = getActiveSundayCategories(customizations);
  const activeTaskIds = getAllActiveSundayTaskIds(customizations);
  const doneCount = activeTaskIds.filter((id) => sundayLog.completedIds.includes(id)).length;
  const totalCount = activeTaskIds.length;
  const pct = calculatePercentage(doneCount, totalCount);

  const hasSundayCustomizations =
    Boolean(customizations?.hiddenSundayTaskIds.length) ||
    Boolean(customizations && Object.keys(customizations.sundayTaskOverrides).length > 0) ||
    Boolean(customizations?.customSundayTasks.length);

  const historicalSundays = Object.values(allSundayLogs)
    .filter((s) => s.completedIds.length > 0 || s.notes.content || s.notes.research || s.notes.development)
    .sort((a, b) => b.weekKey.localeCompare(a.weekKey));

  const handleSaveCategoryNote = (categoryKey: SundayCategoryKey, draftKey: string) => {
    const val = draftNotes[draftKey] ?? sundayLog.notes[categoryKey];
    onSaveNote(categoryKey, val);
    setSavedNoteCategory(draftKey);
    window.setTimeout(() => {
      setSavedNoteCategory((curr) => (curr === draftKey ? null : curr));
    }, 2200);
  };

  const handleSaveTaskEdit = (e: FormEvent, task: SundayTaskDef) => {
    e.preventDefault();
    const clean = editTaskLabel.trim();
    if (!clean) {
      setEditTaskError('Enter a task name.');
      return;
    }
    onEditTask(task, clean);
    setEditingTaskId(null);
    setEditTaskError('');
  };

  const handleAddTaskSubmit = (e: FormEvent, categoryKey: SundayCategoryKey) => {
    e.preventDefault();
    const clean = newTaskLabel.trim();
    if (!clean) {
      setNewTaskError('Enter a task name.');
      return;
    }
    onAddCustomTask(categoryKey, clean);
    setNewTaskLabel('');
    setNewTaskError('');
    setAddingCategory(null);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Sunday commitments · What did I publish, research and build this week?
            {accountName ? ` · ${accountName}` : ''}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatFullDate(selectedWeekKey)}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {hasSundayCustomizations && (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restore defaults</span>
            </button>
          )}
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
          aria-valuemax={Math.max(1, totalCount)}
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
        {categories.map((category) => {
          const catDone = category.tasks.filter((t) =>
            sundayLog.completedIds.includes(t.id),
          ).length;
          const draftKey = `${selectedWeekKey}:${category.key}`;
          const noteVal = draftNotes[draftKey] ?? sundayLog.notes[category.key];
          const isAddingHere = addingCategory === category.key;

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
                  const isEditing = editingTaskId === task.id;

                  return (
                    <li key={task.id}>
                      {isEditing ? (
                        <form
                          onSubmit={(e) => handleSaveTaskEdit(e, task)}
                          className="px-4 py-3 bg-[#f7f9f6] dark:bg-[#101311] space-y-2"
                        >
                          <label htmlFor={`edit-sunday-task-${task.id}`} className="sr-only">
                            Task label
                          </label>
                          <input
                            id={`edit-sunday-task-${task.id}`}
                            type="text"
                            value={editTaskLabel}
                            onChange={(e) => {
                              setEditTaskLabel(e.target.value);
                              if (editTaskError) setEditTaskError('');
                            }}
                            autoFocus
                            className="w-full min-h-[36px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-sm"
                          />
                          {editTaskError && (
                            <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">
                              {editTaskError}
                            </p>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-[#15803d] dark:bg-[#22c55e] text-white dark:text-[#07150b] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTaskId(null);
                                setEditTaskError('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#616763] dark:text-[#969d98] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-start gap-1.5 px-4 py-2.5 hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b] transition-colors">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            aria-label={task.label}
                            onClick={() => onToggleTask(task.id)}
                            className="flex-1 min-w-0 min-h-[38px] flex items-start gap-3 py-1 text-left cursor-pointer"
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
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block text-sm font-medium leading-snug ${
                                  checked
                                    ? 'line-through text-[#808782] dark:text-[#727a74]'
                                    : 'text-[#151716] dark:text-[#eceeea]'
                                }`}
                              >
                                {task.label}
                              </span>
                              {task.isCustom && (
                                <span className="text-[11px] text-[#707772] dark:text-[#848c86]">
                                  Custom
                                </span>
                              )}
                            </span>
                          </button>

                          <div className="flex items-center shrink-0 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTaskId(task.id);
                                setEditTaskLabel(task.label);
                                setEditTaskError('');
                              }}
                              aria-label={`Edit task '${task.label}'`}
                              className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-md text-[#757c77] hover:text-[#151716] dark:hover:text-[#eceeea] hover:bg-[#ebeee9] dark:hover:bg-[#232825] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTaskToDelete(task)}
                              aria-label={`${task.isCustom ? 'Delete' : 'Hide'} task '${task.label}'`}
                              className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-md text-[#757c77] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#2b1717] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
                {category.tasks.length === 0 && (
                  <li className="px-5 py-4 text-xs text-[#707772] dark:text-[#848c86]">
                    No tasks in this section. Add a task below or restore defaults.
                  </li>
                )}
              </ul>

              {/* Add task inline row */}
              <div className="px-4 py-2.5 border-t border-[#ecefe9] dark:border-[#202522]">
                {isAddingHere ? (
                  <form
                    onSubmit={(e) => handleAddTaskSubmit(e, category.key)}
                    className="space-y-2"
                  >
                    <input
                      type="text"
                      value={newTaskLabel}
                      onChange={(e) => {
                        setNewTaskLabel(e.target.value);
                        if (newTaskError) setNewTaskError('');
                      }}
                      placeholder={`New ${category.title.toLowerCase()} task…`}
                      aria-label={`New task for ${category.title}`}
                      autoFocus
                      className="w-full min-h-[36px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-xs"
                    />
                    {newTaskError && (
                      <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">
                        {newTaskError}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#15803d] dark:bg-[#22c55e] text-white dark:text-[#07150b] cursor-pointer"
                      >
                        Add task
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingCategory(null);
                          setNewTaskLabel('');
                          setNewTaskError('');
                        }}
                        className="px-2 py-1 text-xs text-[#616763] dark:text-[#969d98] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCategory(category.key);
                      setNewTaskLabel('');
                      setNewTaskError('');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add task</span>
                  </button>
                )}
              </div>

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

                <div className="flex-1 flex flex-col space-y-2">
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
                    onChange={(e) => {
                      setDraftNotes((prev) => ({ ...prev, [draftKey]: e.target.value }));
                      if (savedNoteCategory === draftKey) setSavedNoteCategory(null);
                    }}
                    onBlur={() => {
                      const val = draftNotes[draftKey];
                      if (val !== undefined && val !== sundayLog.notes[category.key]) {
                        onSaveNote(category.key, val);
                      }
                    }}
                    placeholder={category.notePlaceholder}
                    className="w-full flex-1 rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 py-2 text-sm resize-y"
                  />
                  <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                    <div className="flex items-center gap-2">
                      {(sundayLog.notes[category.key] || noteVal).trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setNoteToDelete({ key: category.key, title: category.title })
                          }
                          aria-label={`Delete ${category.title} note`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#dc2626] dark:text-[#f87171] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      )}
                      {savedNoteCategory === draftKey && (
                        <span className="text-xs font-medium text-[#15803d] dark:text-[#4ade80]">
                          Saved
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryNote(category.key, draftKey)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] hover:bg-[#eef1ec] dark:hover:bg-[#212623] cursor-pointer"
                    >
                      <Save className="w-3 h-3" aria-hidden="true" />
                      <span>Save note</span>
                    </button>
                  </div>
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
              const recPct = calculatePercentage(rec.completedIds.length, Math.max(1, totalCount));
              const deepTopic = topics.find((t) => t.id === rec.deepDiveTopicId);
              return (
                <li
                  key={rec.weekKey}
                  className="flex items-center gap-2 pr-3 hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectWeek(rec.weekKey)}
                    className="flex-1 min-w-0 px-5 py-3.5 flex items-center justify-between gap-4 text-left cursor-pointer"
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
                        {rec.completedIds.length}/{totalCount}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#15803d] dark:text-[#4ade80]">
                        {recPct}%
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordToDelete(rec.weekKey)}
                    aria-label={`Delete Sunday record ${rec.weekKey}`}
                    className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#757c77] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#2b1717] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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

      <ConfirmDialog
        open={taskToDelete !== null}
        title={
          taskToDelete?.isCustom
            ? `Delete "${taskToDelete.label}"?`
            : `Hide "${taskToDelete?.label ?? ''}" for this account?`
        }
        description={
          taskToDelete?.isCustom
            ? 'This removes the custom task from this account’s Sunday checklist.'
            : 'This hides the default task for this account only. You can restore defaults anytime.'
        }
        confirmLabel={taskToDelete?.isCustom ? 'Delete task' : 'Hide task'}
        onConfirm={() => {
          if (taskToDelete) onDeleteTask(taskToDelete);
          setTaskToDelete(null);
        }}
        onCancel={() => setTaskToDelete(null)}
      />

      <ConfirmDialog
        open={noteToDelete !== null}
        title={`Delete ${noteToDelete?.title ?? ''} notes?`}
        description={`This deletes the saved notes for Sunday ${formatShortDate(selectedWeekKey)}.`}
        confirmLabel="Delete notes"
        onConfirm={() => {
          if (noteToDelete) {
            const draftKey = `${selectedWeekKey}:${noteToDelete.key}`;
            onDeleteNote(noteToDelete.key);
            setDraftNotes((prev) => {
              const next = { ...prev };
              delete next[draftKey];
              return next;
            });
          }
          setNoteToDelete(null);
        }}
        onCancel={() => setNoteToDelete(null)}
      />

      <ConfirmDialog
        open={recordToDelete !== null}
        title={`Delete Sunday record (${recordToDelete ? formatShortDate(recordToDelete) : ''})?`}
        description="This permanently removes the saved checkboxes and notes for that Sunday week from this account."
        confirmLabel="Delete record"
        onConfirm={() => {
          if (recordToDelete) {
            onDeleteSundayRecord(recordToDelete);
          }
          setRecordToDelete(null);
        }}
        onCancel={() => setRecordToDelete(null)}
      />

      <ConfirmDialog
        open={confirmRestore}
        title="Restore default Sunday commitments?"
        description="This restores all 9 original Sunday task names and removes custom Sunday tasks for this account."
        confirmLabel="Restore defaults"
        onConfirm={() => {
          onRestoreDefaultTasks();
          setConfirmRestore(false);
        }}
        onCancel={() => setConfirmRestore(false)}
      />
    </div>
  );
}
