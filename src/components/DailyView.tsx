import { useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccountCustomizations,
  CustomHabit,
  DailyHabitDef,
  DailyLogRecord,
} from '../types/tracker';
import {
  addDays,
  calculatePercentage,
  formatFullDate,
  formatShortDate,
  getActiveHabitsForDate,
} from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface DailyViewProps {
  activeDateKey: string;
  todayKey: string;
  dailyLog: DailyLogRecord;
  customHabits: CustomHabit[];
  customizations?: AccountCustomizations;
  accountName?: string;
  onSelectDate: (dateKey: string) => void;
  onToggleHabit: (habitId: string) => void;
  onSetLinkedinMessages: (value: number) => void;
  onSaveNote: (habitId: string, note: string) => void;
  onDeleteNote: (habitId: string) => void;
  onAddCustomHabit: (label: string, category: string) => void;
  onEditHabit: (habit: DailyHabitDef, label: string, category: string) => void;
  onHideCoreHabit: (habitId: string) => void;
  onDeleteCustomHabit: (habitId: string) => void;
  onRestoreDefaultHabits: () => void;
  onResetForTomorrow: () => void;
  onClearDay: () => void;
}

export function DailyView({
  activeDateKey,
  todayKey,
  dailyLog,
  customHabits,
  customizations,
  accountName,
  onSelectDate,
  onToggleHabit,
  onSetLinkedinMessages,
  onSaveNote,
  onDeleteNote,
  onAddCustomHabit,
  onEditHabit,
  onHideCoreHabit,
  onDeleteCustomHabit,
  onRestoreDefaultHabits,
  onResetForTomorrow,
  onClearDay,
}: DailyViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<DailyHabitDef | null>(null);

  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editError, setEditError] = useState('');

  const [showAddHabit, setShowAddHabit] = useState(false);
  const [newHabitLabel, setNewHabitLabel] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState('Personal');
  const [habitError, setHabitError] = useState('');

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [habitToDelete, setHabitToDelete] = useState<DailyHabitDef | null>(null);

  const habits = getActiveHabitsForDate(customHabits, activeDateKey, customizations);
  const doneCount = habits.filter((h) => dailyLog.completedIds.includes(h.id)).length;
  const totalCount = habits.length;
  const pct = calculatePercentage(doneCount, totalCount);

  const hasCoreCustomizations =
    Boolean(customizations?.hiddenCoreHabitIds.length) ||
    Boolean(customizations && Object.keys(customizations.coreHabitOverrides).length > 0);

  const handleToggleNote = (habitId: string) => {
    if (expandedId === habitId) {
      setExpandedId(null);
      return;
    }
    setDraftNotes((prev) => ({
      ...prev,
      [habitId]: dailyLog.notes[habitId] ?? '',
    }));
    setExpandedId(habitId);
  };

  const commitNote = (habitId: string, showBadge = false) => {
    const val = draftNotes[habitId];
    if (val === undefined) return;
    if (val !== (dailyLog.notes[habitId] ?? '')) {
      onSaveNote(habitId, val);
    }
    if (showBadge) {
      setSavedNoteId(habitId);
      window.setTimeout(() => {
        setSavedNoteId((curr) => (curr === habitId ? null : curr));
      }, 2200);
    }
  };

  const startEditHabit = (habit: DailyHabitDef) => {
    setEditingHabitId(habit.id);
    setEditLabel(habit.label);
    setEditCategory(habit.category);
    setEditError('');
  };

  const handleSaveEditHabit = (e: FormEvent, habit: DailyHabitDef) => {
    e.preventDefault();
    const clean = editLabel.trim();
    if (!clean) {
      setEditError('Enter a habit name.');
      return;
    }
    onEditHabit(habit, clean, editCategory.trim() || habit.category);
    setEditingHabitId(null);
    setEditError('');
  };

  const handleAddHabit = (e: FormEvent) => {
    e.preventDefault();
    const clean = newHabitLabel.trim();
    if (!clean) {
      setHabitError('Enter a habit name.');
      return;
    }
    setHabitError('');
    onAddCustomHabit(clean, newHabitCategory.trim() || 'Custom');
    setNewHabitLabel('');
    setShowAddHabit(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Daily checklist · {activeDateKey === todayKey ? 'Today' : activeDateKey}
            {accountName ? ` · ${accountName}` : ''}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatFullDate(activeDateKey)}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {hasCoreCustomizations && (
            <button
              type="button"
              onClick={() => setConfirmRestoreOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-medium rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restore defaults</span>
            </button>
          )}
          <div
            role="group"
            aria-label="Navigate date"
            className="inline-flex items-center rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onSelectDate(addDays(activeDateKey, -1))}
              aria-label="Previous day"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="px-3 min-h-[40px] text-xs font-medium border-x border-[#d8dcd6] dark:border-[#2a2f2c] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(addDays(activeDateKey, 1))}
              aria-label="Next day"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Main Checklist Sheet */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#ecefe9] dark:border-[#202522] space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h2 className="text-base font-semibold">Daily habits</h2>
              <span
                data-testid="daily-counter"
                className="font-mono text-sm font-semibold tabular-nums text-[#15803d] dark:text-[#4ade80]"
              >
                {doneCount}/{totalCount}
              </span>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#616763] dark:text-[#969d98]">
              {pct}% complete
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={doneCount}
            aria-valuemin={0}
            aria-valuemax={Math.max(1, totalCount)}
            aria-label="Daily checklist completion"
            className="h-2 w-full bg-[#e5e8e3] dark:bg-[#232825] rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${pct / 100})` }}
            />
          </div>
        </div>

        {habits.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-3">
            <p className="text-sm text-[#616763] dark:text-[#969d98]">
              All daily habits are currently hidden for this account.
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(true)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] hover:bg-[#eef1ec] dark:hover:bg-[#212623] cursor-pointer"
              >
                Restore default habits
              </button>
              <button
                type="button"
                onClick={() => setShowAddHabit(true)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#15803d] dark:bg-[#22c55e] text-white dark:text-[#07150b] cursor-pointer"
              >
                Add custom habit
              </button>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[#ecefe9] dark:divide-[#202522]">
            {habits.map((habit) => {
              const checked = dailyLog.completedIds.includes(habit.id);
              const noteVal = dailyLog.notes[habit.id] ?? '';
              const isExpanded = expandedId === habit.id;
              const isEditing = editingHabitId === habit.id;
              const draft = draftNotes[habit.id] ?? noteVal;

              return (
                <li key={habit.id}>
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEditHabit(e, habit)}
                      className="px-5 sm:px-6 py-3.5 bg-[#f7f9f6] dark:bg-[#101311] space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <div className="flex-1 space-y-1">
                          <label htmlFor={`edit-habit-label-${habit.id}`} className="sr-only">
                            Habit name
                          </label>
                          <input
                            id={`edit-habit-label-${habit.id}`}
                            type="text"
                            value={editLabel}
                            onChange={(e) => {
                              setEditLabel(e.target.value);
                              if (editError) setEditError('');
                            }}
                            autoFocus
                            className="w-full min-h-[38px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-sm"
                          />
                          {editError && (
                            <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">
                              {editError}
                            </p>
                          )}
                        </div>
                        <div className="sm:w-44">
                          <label htmlFor={`edit-habit-category-${habit.id}`} className="sr-only">
                            Habit category
                          </label>
                          <input
                            id={`edit-habit-category-${habit.id}`}
                            type="text"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            placeholder="Category"
                            className="w-full min-h-[38px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-sm"
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save changes</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHabitId(null);
                            setEditError('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-start gap-2 px-4 sm:px-6 py-3 hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b] transition-colors">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        aria-label={habit.label}
                        onClick={() => onToggleHabit(habit.id)}
                        className="min-h-[44px] min-w-[44px] -ml-2 -my-1 flex items-center justify-center shrink-0 rounded-lg cursor-pointer"
                      >
                        <span
                          className={`w-5 h-5 rounded-[6px] border flex items-center justify-center transition-colors ${
                            checked
                              ? 'bg-[#16a34a] border-[#16a34a] dark:bg-[#22c55e] dark:border-[#22c55e] text-white dark:text-[#07150b]'
                              : 'bg-white dark:bg-[#0f1210] border-[#c4c9c2] dark:border-[#3c433e]'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
                        </span>
                      </button>

                      <div className="flex-1 min-w-0 pt-1 space-y-1.5">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleHabit(habit.id)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <span
                              className={`block text-[15px] font-medium leading-snug ${
                                checked
                                  ? 'line-through text-[#808782] dark:text-[#727a74]'
                                  : 'text-[#151716] dark:text-[#eceeea]'
                              }`}
                            >
                              {habit.label}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-[#666d68] dark:text-[#8f9691]">
                              <span>{habit.category}</span>
                              {!habit.isCore && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Custom</span>
                                </>
                              )}
                              {noteVal.trim() && !isExpanded && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate max-w-[160px] sm:max-w-[320px]">
                                    {noteVal.trim()}
                                  </span>
                                </>
                              )}
                            </span>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {habit.hasLinkedinCounter && (
                              <div
                                role="group"
                                aria-label="LinkedIn messages sent"
                                className="hidden sm:inline-flex items-center rounded-lg border border-[#d8dcd6] dark:border-[#2c322e] bg-[#f4f6f3] dark:bg-[#101311]"
                              >
                                <button
                                  type="button"
                                  onClick={() => onSetLinkedinMessages(dailyLog.linkedinMessages - 1)}
                                  disabled={dailyLog.linkedinMessages <= 0}
                                  aria-label="Decrease LinkedIn messages"
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#545a56] dark:text-[#a2a8a4] disabled:opacity-35 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <span
                                  data-testid="linkedin-msg-count"
                                  className="px-2 font-mono text-xs font-semibold tabular-nums min-w-[40px] text-center"
                                >
                                  {dailyLog.linkedinMessages}/5
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onSetLinkedinMessages(dailyLog.linkedinMessages + 1)}
                                  aria-label="Increase LinkedIn messages"
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[#545a56] dark:text-[#a2a8a4] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => handleToggleNote(habit.id)}
                              aria-expanded={isExpanded}
                              aria-label={`Notes for ${habit.label}`}
                              className="inline-flex items-center gap-1 min-h-[34px] px-2 text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea] rounded-lg hover:bg-[#ebeee9] dark:hover:bg-[#232825] whitespace-nowrap cursor-pointer"
                            >
                              <span>{noteVal.trim() ? 'Note' : 'Add note'}</span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => startEditHabit(habit)}
                              aria-label={`Edit habit '${habit.label}'`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#757c77] hover:text-[#151716] dark:hover:text-[#eceeea] hover:bg-[#ebeee9] dark:hover:bg-[#232825] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setHabitToDelete(habit)}
                              aria-label={`${habit.isCore ? 'Hide' : 'Delete'} habit '${habit.label}'`}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#757c77] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#2b1717] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {habit.hasLinkedinCounter && (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] text-[#6d746f] dark:text-[#868e88]">
                              Counter updates count only — check the box manually when done.
                            </span>
                            <div
                              role="group"
                              aria-label="LinkedIn messages sent mobile"
                              className="sm:hidden inline-flex items-center rounded-lg border border-[#d8dcd6] dark:border-[#2c322e] bg-[#f4f6f3] dark:bg-[#101311] shrink-0"
                            >
                              <button
                                type="button"
                                onClick={() => onSetLinkedinMessages(dailyLog.linkedinMessages - 1)}
                                disabled={dailyLog.linkedinMessages <= 0}
                                aria-label="Decrease LinkedIn messages"
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <span className="px-2 font-mono text-xs font-semibold tabular-nums min-w-[38px] text-center">
                                {dailyLog.linkedinMessages}/5
                              </span>
                              <button
                                type="button"
                                onClick={() => onSetLinkedinMessages(dailyLog.linkedinMessages + 1)}
                                aria-label="Increase LinkedIn messages"
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {isExpanded && !isEditing && (
                    <div className="px-5 sm:px-6 pb-4 pt-2 bg-[#f7f9f6] dark:bg-[#101311] border-t border-[#ecefe9] dark:border-[#202522]">
                      <div className="sm:pl-11 space-y-2">
                        <label
                          htmlFor={`daily-note-${habit.id}`}
                          className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
                        >
                          Task note for {formatShortDate(activeDateKey)}
                        </label>
                        <textarea
                          id={`daily-note-${habit.id}`}
                          rows={2}
                          value={draft}
                          onChange={(e) => {
                            setDraftNotes((prev) => ({ ...prev, [habit.id]: e.target.value }));
                            if (savedNoteId === habit.id) setSavedNoteId(null);
                          }}
                          onBlur={() => commitNote(habit.id)}
                          placeholder={habit.notePlaceholder}
                          className="w-full rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 py-2 text-sm resize-y"
                        />
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            {(noteVal.trim() || draft.trim()) && (
                              <button
                                type="button"
                                onClick={() => setNoteToDelete(habit)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg text-[#dc2626] dark:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#2b1717] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete note</span>
                              </button>
                            )}
                            {savedNoteId === habit.id && (
                              <span className="text-xs font-medium text-[#15803d] dark:text-[#4ade80]">
                                Note saved
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              commitNote(habit.id, true);
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] cursor-pointer"
                          >
                            Save note
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Add Custom Habit Drawer */}
        <div className="px-5 sm:px-6 py-4 border-t border-[#ecefe9] dark:border-[#202522] bg-[#f7f9f6] dark:bg-[#111412]">
          {showAddHabit ? (
            <form onSubmit={handleAddHabit} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1 space-y-1">
                  <label htmlFor="custom-habit-label" className="sr-only">
                    Custom habit name
                  </label>
                  <input
                    id="custom-habit-label"
                    type="text"
                    value={newHabitLabel}
                    onChange={(e) => {
                      setNewHabitLabel(e.target.value);
                      if (habitError) setHabitError('');
                    }}
                    placeholder="New custom habit (e.g., Practice 30 min typing)"
                    className="w-full min-h-[40px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-sm"
                  />
                  {habitError && (
                    <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">
                      {habitError}
                    </p>
                  )}
                </div>
                <div className="sm:w-44">
                  <label htmlFor="custom-habit-category" className="sr-only">
                    Habit category
                  </label>
                  <input
                    id="custom-habit-category"
                    type="text"
                    value={newHabitCategory}
                    onChange={(e) => setNewHabitCategory(e.target.value)}
                    placeholder="Category"
                    className="w-full min-h-[40px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] px-3 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] cursor-pointer"
                >
                  Save habit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddHabit(false);
                    setHabitError('');
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={onResetForTomorrow}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset for tomorrow</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddHabit(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#171a18] hover:bg-[#eef1ec] dark:hover:bg-[#212623] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add custom habit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  disabled={doneCount === 0 && dailyLog.linkedinMessages === 0}
                  className="text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#dc2626] dark:hover:text-[#f87171] disabled:opacity-40 cursor-pointer"
                >
                  Clear day
                </button>
              </div>
              <span className="text-xs text-[#6a716c] dark:text-[#89918b]">
                Keeps {formatShortDate(activeDateKey)} history and opens{' '}
                {formatShortDate(addDays(activeDateKey, 1))}.
              </span>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title={`Clear checklist for ${formatShortDate(activeDateKey)}?`}
        description="This removes today's checked items and message count for this date only. Previous days remain untouched."
        confirmLabel="Clear this day"
        onConfirm={() => {
          onClearDay();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <ConfirmDialog
        open={habitToDelete !== null}
        title={
          habitToDelete?.isCore
            ? `Hide "${habitToDelete.label}" for this account?`
            : `Remove "${habitToDelete?.label ?? ''}"?`
        }
        description={
          habitToDelete?.isCore
            ? 'This removes the habit from this account’s daily checklist while keeping historical records and other accounts untouched. You can restore defaults anytime.'
            : 'This archives the custom habit from future checklists while keeping all historical completion records intact.'
        }
        confirmLabel={habitToDelete?.isCore ? 'Hide habit' : 'Remove habit'}
        onConfirm={() => {
          if (habitToDelete) {
            if (habitToDelete.isCore) {
              onHideCoreHabit(habitToDelete.id);
            } else {
              onDeleteCustomHabit(habitToDelete.id);
            }
          }
          setHabitToDelete(null);
        }}
        onCancel={() => setHabitToDelete(null)}
      />

      <ConfirmDialog
        open={noteToDelete !== null}
        title={`Delete note for "${noteToDelete?.label ?? ''}"?`}
        description={`This deletes the saved note on ${formatShortDate(activeDateKey)}. Your checkbox status will stay unchanged.`}
        confirmLabel="Delete note"
        onConfirm={() => {
          if (noteToDelete) {
            onDeleteNote(noteToDelete.id);
            setDraftNotes((prev) => {
              const next = { ...prev };
              delete next[noteToDelete.id];
              return next;
            });
          }
          setNoteToDelete(null);
        }}
        onCancel={() => setNoteToDelete(null)}
      />

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="Restore default daily habits?"
        description="This restores the original 6 daily habit names, categories, and visibility for this account. Your custom habits and history will remain saved."
        confirmLabel="Restore defaults"
        onConfirm={() => {
          onRestoreDefaultHabits();
          setConfirmRestoreOpen(false);
        }}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
}
