import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Save, Search, Trash2 } from 'lucide-react';
import type { JournalEntry } from '../types/tracker';
import {
  addDays,
  createEmptyJournal,
  formatFullDate,
  formatShortDate,
  hasJournalContent,
} from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface JournalViewProps {
  todayKey: string;
  selectedDateKey: string;
  journals: Record<string, JournalEntry>;
  accountName?: string;
  onSelectDate: (dateKey: string) => void;
  onSaveJournal: (entry: JournalEntry) => void;
  onDeleteJournal: (dateKey: string) => void;
}

export function JournalView({
  todayKey,
  selectedDateKey,
  journals,
  accountName,
  onSelectDate,
  onSaveJournal,
  onDeleteJournal,
}: JournalViewProps) {
  const [draft, setDraft] = useState<JournalEntry>(
    () => journals[selectedDateKey] ?? createEmptyJournal(selectedDateKey),
  );
  const [search, setSearch] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [dateToDelete, setDateToDelete] = useState<string | null>(null);

  useEffect(() => {
    setDraft(journals[selectedDateKey] ?? createEmptyJournal(selectedDateKey));
  }, [selectedDateKey, journals]);

  useEffect(() => {
    setSavedNotice(false);
  }, [selectedDateKey, accountName]);

  const handleSave = () => {
    onSaveJournal({
      ...draft,
      dateKey: selectedDateKey,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const savedEntries = Object.values(journals)
    .filter(hasJournalContent)
    .filter((entry) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        entry.dateKey.includes(q) ||
        entry.learned.toLowerCase().includes(q) ||
        entry.built.toLowerCase().includes(q) ||
        entry.accomplished.toLowerCase().includes(q) ||
        entry.improve.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  const hasSavedCurrent = hasJournalContent(journals[selectedDateKey]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Daily journal · Evening reflection{accountName ? ` · ${accountName}` : ''}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatFullDate(selectedDateKey)}
          </h1>
        </div>

        <div
          role="group"
          aria-label="Navigate journal date"
          className="inline-flex items-center rounded-lg border border-[#d8dcd6] dark:border-[#2a2f2c] bg-white dark:bg-[#141715] overflow-hidden self-start"
        >
          <button
            type="button"
            onClick={() => onSelectDate(addDays(selectedDateKey, -1))}
            aria-label="Previous day"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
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
            onClick={() => onSelectDate(addDays(selectedDateKey, 1))}
            aria-label="Next day"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center hover:bg-[#eff2ee] dark:hover:bg-[#1e2320] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Editor */}
        <section className="lg:col-span-8 bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 sm:p-6 space-y-5">
          {[
            {
              key: 'learned' as const,
              label: 'What did I learn today?',
              placeholder: 'New ideas, concepts, CTF techniques, or reading takeaways…',
            },
            {
              key: 'built' as const,
              label: 'What did I build today?',
              placeholder: 'Code written, write-ups drafted, photos taken, or content produced…',
            },
            {
              key: 'accomplished' as const,
              label: 'What did I accomplish?',
              placeholder: 'Concrete wins and completed commitments…',
            },
            {
              key: 'improve' as const,
              label: 'What could I improve tomorrow?',
              placeholder: 'One adjustment to make tomorrow smoother or more focused…',
            },
          ].map((field) => (
            <div key={field.key} className="space-y-1.5">
              <label
                htmlFor={`journal-${field.key}`}
                className="block text-sm font-semibold text-[#151716] dark:text-[#eceeea]"
              >
                {field.label}
              </label>
              <textarea
                id={`journal-${field.key}`}
                rows={3}
                value={draft[field.key]}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, [field.key]: e.target.value }));
                  if (savedNotice) setSavedNotice(false);
                }}
                placeholder={field.placeholder}
                className="w-full rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-[#fbfcfa] dark:bg-[#101311] px-3.5 py-2.5 text-sm leading-relaxed resize-y"
              />
            </div>
          ))}

          <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Save entry</span>
              </button>
              {savedNotice && (
                <span className="text-xs font-medium text-[#15803d] dark:text-[#4ade80]">
                  {accountName ? `Saved to ${accountName}` : 'Saved'}
                </span>
              )}
            </div>

            {hasSavedCurrent && (
              <button
                type="button"
                onClick={() => setDateToDelete(selectedDateKey)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#dc2626] dark:hover:text-[#f87171] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete entry</span>
              </button>
            )}
          </div>
        </section>

        {/* Historical Entries */}
        <section className="lg:col-span-4 bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522] space-y-3">
            <h2 className="text-base font-semibold">Historical entries</h2>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7c837e]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search journal entries"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search entries…"
                className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] text-xs"
              />
            </div>
          </div>

          {savedEntries.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[#6a716c] dark:text-[#89918b]">
              No saved journal entries yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#ecefe9] dark:divide-[#202522] max-h-[520px] overflow-y-auto">
              {savedEntries.map((entry) => {
                const active = entry.dateKey === selectedDateKey;
                const preview =
                  entry.accomplished.trim() ||
                  entry.learned.trim() ||
                  entry.built.trim() ||
                  entry.improve.trim();
                return (
                  <li
                    key={entry.dateKey}
                    className={`flex items-center gap-1 pr-2 transition-colors ${
                      active
                        ? 'bg-[#eaf5ee] dark:bg-[#18291f]'
                        : 'hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDate(entry.dateKey)}
                      className="flex-1 min-w-0 text-left px-5 py-3.5 cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">{formatShortDate(entry.dateKey)}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#707772] dark:text-[#848c86]">
                          {entry.dateKey}
                        </span>
                      </div>
                      <p className="text-xs text-[#5b625d] dark:text-[#9ca39e] line-clamp-2">
                        {preview}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDateToDelete(entry.dateKey)}
                      aria-label={`Delete journal entry for ${entry.dateKey}`}
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#757c77] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#2b1717] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={dateToDelete !== null}
        title={`Delete journal entry for ${dateToDelete ? formatShortDate(dateToDelete) : ''}?`}
        description="This permanently deletes the reflection text saved for this date."
        confirmLabel="Delete entry"
        onConfirm={() => {
          if (dateToDelete) onDeleteJournal(dateToDelete);
          setDateToDelete(null);
        }}
        onCancel={() => setDateToDelete(null)}
      />
    </div>
  );
}
