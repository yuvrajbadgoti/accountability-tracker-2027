import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  GROWTH_PROGRAMS,
  type GrowthEntry,
  type GrowthProgramId,
} from '../types/tracker';
import {
  calculatePercentage,
  computeGrowthProgress,
  generateId,
  getGrowthProgramDef,
  sanitizeUrl,
} from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface GrowthViewProps {
  activeDateKey: string;
  entries: GrowthEntry[];
  accountName?: string;
  onSaveEntry: (entry: GrowthEntry) => void;
  onDeleteEntry: (entryId: string) => void;
}

const MAX_PULSE_LEADERS = 5;

export function GrowthView({
  activeDateKey,
  entries,
  accountName,
  onSaveEntry,
  onDeleteEntry,
}: GrowthViewProps) {
  const year = activeDateKey.slice(0, 4);
  const defaultMonthKey = activeDateKey.slice(0, 7);

  const [selectedId, setSelectedId] = useState<GrowthProgramId>('weekly-win');
  const [searchQuery, setSearchQuery] = useState('');

  // Entry form state
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [periodKey, setPeriodKey] = useState<string>(activeDateKey);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [link, setLink] = useState('');
  const [status, setStatus] = useState<'active' | 'done'>('active');
  const [formError, setFormError] = useState('');

  // Pulse leader form state
  const [editingLeaderId, setEditingLeaderId] = useState<string | null>(null);
  const [leaderName, setLeaderName] = useState('');
  const [leaderLink, setLeaderLink] = useState('');
  const [leaderError, setLeaderError] = useState('');

  // Delete confirmation dialog state
  const [pendingDelete, setPendingDelete] = useState<GrowthEntry | null>(null);

  const program = getGrowthProgramDef(selectedId);
  const progress = useMemo(() => computeGrowthProgress(entries, year), [entries, year]);

  const pulseLeaders = useMemo(
    () =>
      entries
        .filter((e) => e.programId === 'pulse-leader')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [entries],
  );

  const programEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries
      .filter((e) => e.programId === selectedId)
      .filter((e) => {
        if (!q) return true;
        return (
          e.title.toLowerCase().includes(q) ||
          e.notes.toLowerCase().includes(q) ||
          e.periodKey.toLowerCase().includes(q) ||
          e.link.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          b.periodKey.localeCompare(a.periodKey) || b.updatedAt.localeCompare(a.updatedAt),
      );
  }, [entries, selectedId, searchQuery]);

  // Reset form defaults when switching program or activeDateKey
  useEffect(() => {
    setEditingEntryId(null);
    setPeriodKey(program.cadence === 'monthly' ? defaultMonthKey : activeDateKey);
    setTitle('');
    setNotes('');
    setLink('');
    setStatus('active');
    setFormError('');
    setSearchQuery('');
  }, [selectedId, program.cadence, defaultMonthKey, activeDateKey]);

  const resetEntryForm = () => {
    setEditingEntryId(null);
    setPeriodKey(program.cadence === 'monthly' ? defaultMonthKey : activeDateKey);
    setTitle('');
    setNotes('');
    setLink('');
    setStatus('active');
    setFormError('');
  };

  const handleSubmitEntry = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError(`Please enter a ${program.titleLabel.toLowerCase()}.`);
      return;
    }

    let safeLink = '';
    if (link.trim()) {
      const sanitized = sanitizeUrl(link);
      if (!sanitized) {
        setFormError('Please enter a valid http:// or https:// URL.');
        return;
      }
      safeLink = sanitized;
    }

    const fallbackPeriod = program.cadence === 'monthly' ? defaultMonthKey : activeDateKey;
    const validPeriod =
      program.cadence === 'monthly'
        ? /^\d{4}-\d{2}$/.test(periodKey)
          ? periodKey
          : fallbackPeriod
        : /^\d{4}-\d{2}-\d{2}$/.test(periodKey)
          ? periodKey
          : fallbackPeriod;

    const existing = editingEntryId ? entries.find((item) => item.id === editingEntryId) : null;
    const nowIso = new Date().toISOString();

    const record: GrowthEntry = {
      id: existing?.id ?? generateId('growth'),
      programId: selectedId,
      periodKey: validPeriod,
      title: cleanTitle.slice(0, 180),
      notes: notes.trim().slice(0, 2000),
      link: safeLink,
      status: program.hasStatus ? status : 'done',
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    onSaveEntry(record);
    resetEntryForm();
  };

  const handleStartEditEntry = (entry: GrowthEntry) => {
    setEditingEntryId(entry.id);
    setPeriodKey(entry.periodKey);
    setTitle(entry.title);
    setNotes(entry.notes);
    setLink(entry.link);
    setStatus(entry.status);
    setFormError('');
  };

  const handleToggleEntryStatus = (entry: GrowthEntry) => {
    onSaveEntry({
      ...entry,
      status: entry.status === 'done' ? 'active' : 'done',
      updatedAt: new Date().toISOString(),
    });
  };

  const resetLeaderForm = () => {
    setEditingLeaderId(null);
    setLeaderName('');
    setLeaderLink('');
    setLeaderError('');
  };

  const handleSubmitLeader = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = leaderName.trim();
    if (!cleanName) {
      setLeaderError('Enter a leader or publication name.');
      return;
    }
    if (!editingLeaderId && pulseLeaders.length >= MAX_PULSE_LEADERS) {
      setLeaderError('You already have 5 leaders/publications saved.');
      return;
    }

    let safeLink = '';
    if (leaderLink.trim()) {
      const sanitized = sanitizeUrl(leaderLink);
      if (!sanitized) {
        setLeaderError('Please enter a valid http:// or https:// URL.');
        return;
      }
      safeLink = sanitized;
    }

    const existing = editingLeaderId
      ? pulseLeaders.find((item) => item.id === editingLeaderId)
      : null;
    const nowIso = new Date().toISOString();

    const record: GrowthEntry = {
      id: existing?.id ?? generateId('leader'),
      programId: 'pulse-leader',
      periodKey: existing?.periodKey ?? activeDateKey,
      title: cleanName.slice(0, 180),
      notes: '',
      link: safeLink,
      status: 'active',
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    onSaveEntry(record);
    resetLeaderForm();
  };

  const handleStartEditLeader = (leader: GrowthEntry) => {
    setEditingLeaderId(leader.id);
    setLeaderName(leader.title);
    setLeaderLink(leader.link);
    setLeaderError('');
  };

  const activeCount = progress.byProgram[selectedId];
  const activePct = calculatePercentage(activeCount, program.yearlyTarget);
  const leadersFull = !editingLeaderId && pulseLeaders.length >= MAX_PULSE_LEADERS;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Growth playbook · Build compounding proof points in {year}
            {accountName ? ` · ${accountName}` : ''}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Career growth trackers</h1>
        </div>

        <div className="inline-flex items-baseline gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] self-start sm:self-auto">
          <span className="font-mono text-lg font-semibold tabular-nums text-[#15803d] dark:text-[#4ade80]">
            {progress.totalLogged}
          </span>
          <span className="text-xs text-[#616763] dark:text-[#969d98]">logged in {year}</span>
        </div>
      </section>

      {/* 8-Card Selector Grid */}
      <section
        aria-label="Growth tracker programs"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {GROWTH_PROGRAMS.map((p) => {
          const count = progress.byProgram[p.id];
          const pct = calculatePercentage(count, p.yearlyTarget);
          const isActive = p.id === selectedId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              aria-pressed={isActive}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                isActive
                  ? 'bg-[#eaf5ee] dark:bg-[#15241b] border-[#256348] dark:border-[#3b8a5a]'
                  : 'bg-white dark:bg-[#141715] border-[#e0e3de] dark:border-[#242926] hover:bg-[#f6f8f5] dark:hover:bg-[#191d1a]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-[#15803d] dark:text-[#4ade80] tabular-nums">
                  {p.index}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#151716] dark:text-[#eceeea]">
                  {count}/{p.yearlyTarget}
                </span>
              </div>

              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-semibold leading-snug text-[#151716] dark:text-[#eceeea] truncate">
                  {p.shortTitle}
                </div>
                <div className="text-[11px] text-[#616763] dark:text-[#969d98] truncate">
                  {p.id === 'industry-pulse'
                    ? `${p.cadenceLabel} · ${progress.leadersCount}/${MAX_PULSE_LEADERS} leaders`
                    : p.cadenceLabel}
                </div>
              </div>

              <div className="h-1.5 w-full bg-[#e4e8e2] dark:bg-[#222824] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full transition-all duration-200"
                  style={{ width: `${count > 0 ? Math.max(4, pct) : 0}%` }}
                />
              </div>
            </button>
          );
        })}
      </section>

      {/* Active Program Workspace */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#ecefe9] dark:border-[#202522]">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-[#616763] dark:text-[#969d98]">
              <span className="font-mono font-semibold text-[#15803d] dark:text-[#4ade80]">
                {program.index}
              </span>
              <span>·</span>
              <span>{program.cadenceLabel}</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight">{program.title}</h2>
            <p className="text-sm text-[#4a514d] dark:text-[#b4bbb6] leading-relaxed">
              {program.description}
            </p>
          </div>

          <div className="shrink-0 sm:text-right space-y-1">
            <div className="font-mono text-2xl font-bold tabular-nums text-[#151716] dark:text-[#eceeea]">
              {activeCount}
              <span className="text-sm font-medium text-[#616763] dark:text-[#969d98]">
                /{program.yearlyTarget}
              </span>
            </div>
            <div className="text-xs text-[#616763] dark:text-[#969d98]">
              {activePct}% of {year} goal
            </div>
          </div>
        </div>

        {/* Special 5 Leaders / Publications Slot Manager for Industry Pulse Tracker */}
        {selectedId === 'industry-pulse' && (
          <div className="rounded-xl bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#e2e5df] dark:border-[#242926] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">5 leaders or publications to follow</h3>
                <p className="text-xs text-[#616763] dark:text-[#969d98]">
                  Check what they are discussing for 15 minutes every Sunday.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#15803d] dark:text-[#4ade80]">
                {pulseLeaders.length}/{MAX_PULSE_LEADERS} slots filled
              </span>
            </div>

            {pulseLeaders.length > 0 && (
              <ul className="space-y-2">
                {pulseLeaders.map((leader, idx) => (
                  <li
                    key={leader.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3 py-2.5 rounded-lg bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs text-[#616763] dark:text-[#969d98] shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="text-sm font-medium truncate">{leader.title}</span>
                      {leader.link && (
                        <a
                          href={leader.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open link for ${leader.title}`}
                          className="text-[#15803d] dark:text-[#4ade80] hover:opacity-80 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditLeader(leader)}
                        aria-label={`Edit ${leader.title}`}
                        className="p-1.5 rounded-md text-[#616763] dark:text-[#969d98] hover:bg-[#eaede8] dark:hover:bg-[#202522] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(leader)}
                        aria-label={`Delete ${leader.title}`}
                        className="p-1.5 rounded-md text-[#616763] dark:text-[#969d98] hover:bg-[#fef2f1] dark:hover:bg-[#2a1716] hover:text-[#9f2b22] dark:hover:text-[#f07b72] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={handleSubmitLeader}
              className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2.5 items-end"
            >
              <div className="space-y-1">
                <label
                  htmlFor="pulse-leader-name"
                  className="block text-[11px] font-medium text-[#545a56] dark:text-[#a2a8a4]"
                >
                  {editingLeaderId ? 'Edit leader / publication' : 'Leader or publication name'}
                </label>
                <input
                  id="pulse-leader-name"
                  type="text"
                  value={leaderName}
                  onChange={(e) => {
                    setLeaderName(e.target.value);
                    if (leaderError) setLeaderError('');
                  }}
                  disabled={leadersFull}
                  placeholder="e.g., Krebs on Security"
                  className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-white dark:bg-[#141715] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88] disabled:opacity-60"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="pulse-leader-link"
                  className="block text-[11px] font-medium text-[#545a56] dark:text-[#a2a8a4]"
                >
                  Website / newsletter URL (optional)
                </label>
                <input
                  id="pulse-leader-link"
                  type="text"
                  value={leaderLink}
                  onChange={(e) => {
                    setLeaderLink(e.target.value);
                    if (leaderError) setLeaderError('');
                  }}
                  disabled={leadersFull}
                  placeholder="https://..."
                  className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-white dark:bg-[#141715] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88] disabled:opacity-60"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={leadersFull}
                  className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingLeaderId ? 'Save' : 'Add'}
                </button>
                {editingLeaderId && (
                  <button
                    type="button"
                    onClick={resetLeaderForm}
                    aria-label="Cancel leader edit"
                    className="min-h-[38px] px-2.5 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] hover:bg-[#eaede8] dark:hover:bg-[#202522] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>

            {leaderError && (
              <p role="alert" className="text-xs text-[#b42318] dark:text-[#f97066]">
                {leaderError}
              </p>
            )}
          </div>
        )}

        {/* Add / Edit Entry Form */}
        <form onSubmit={handleSubmitEntry} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {editingEntryId ? `Edit ${program.shortTitle} entry` : `Log a new ${program.shortTitle} entry`}
            </h3>
            {editingEntryId && (
              <button
                type="button"
                onClick={resetEntryForm}
                className="text-xs text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className={program.hasStatus ? 'sm:col-span-3 space-y-1' : 'sm:col-span-4 space-y-1'}>
              <label
                htmlFor="growth-period-input"
                className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
              >
                {program.cadence === 'monthly' ? 'Month' : 'Date'}
              </label>
              <input
                id="growth-period-input"
                type={program.cadence === 'monthly' ? 'month' : 'date'}
                value={periodKey}
                onChange={(e) => setPeriodKey(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg text-sm font-mono bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea]"
              />
            </div>

            <div className={program.hasStatus ? 'sm:col-span-6 space-y-1' : 'sm:col-span-8 space-y-1'}>
              <label
                htmlFor="growth-title-input"
                className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
              >
                {program.titleLabel}
              </label>
              <input
                id="growth-title-input"
                type="text"
                maxLength={180}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder={program.titlePlaceholder}
                className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88]"
              />
            </div>

            {program.hasStatus && (
              <div className="sm:col-span-3 space-y-1">
                <label
                  htmlFor="growth-status-select"
                  className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
                >
                  Status
                </label>
                <select
                  id="growth-status-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value === 'done' ? 'done' : 'active')}
                  className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea]"
                >
                  <option value="active">{program.activeStatusLabel ?? 'In progress'}</option>
                  <option value="done">{program.doneStatusLabel ?? 'Done'}</option>
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="growth-notes-input"
              className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
            >
              {program.notesLabel}
            </label>
            <textarea
              id="growth-notes-input"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={program.notesPlaceholder}
              className="w-full px-3 py-2.5 rounded-lg text-sm bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88] resize-y"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 space-y-1">
              <label
                htmlFor="growth-link-input"
                className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]"
              >
                Link (optional)
              </label>
              <input
                id="growth-link-input"
                type="text"
                maxLength={500}
                value={link}
                onChange={(e) => {
                  setLink(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder={program.linkPlaceholder}
                className="w-full min-h-[38px] px-3 rounded-lg text-sm bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88]"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {editingEntryId && (
                <button
                  type="button"
                  onClick={resetEntryForm}
                  className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium border border-[#d6dad4] dark:border-[#2c332f] hover:bg-[#f0f2ef] dark:hover:bg-[#212623] cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-lg text-xs font-medium bg-[#256348] hover:bg-[#1f533c] text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                {editingEntryId ? 'Save changes' : 'Save entry'}
              </button>
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-[#b42318] dark:text-[#f97066]">
              {formError}
            </p>
          )}
        </form>

        {/* Entries List */}
        <div className="pt-5 border-t border-[#ecefe9] dark:border-[#202522] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h3 className="text-sm font-semibold">
              Saved entries{' '}
              <span className="font-mono text-xs font-normal text-[#616763] dark:text-[#969d98]">
                ({programEntries.length})
              </span>
            </h3>

            <div className="relative w-full sm:w-64">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#616763] dark:text-[#969d98]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search entries…"
                aria-label={`Search ${program.shortTitle} entries`}
                className="w-full min-h-[34px] pl-8 pr-3 rounded-lg text-xs bg-[#f4f5f4] dark:bg-[#0e100f] border border-[#d6dad4] dark:border-[#2c332f] text-[#151716] dark:text-[#eceeea] placeholder:text-[#868c88]"
              />
            </div>
          </div>

          {programEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d6dad4] dark:border-[#2a302c] p-6 text-center text-sm text-[#616763] dark:text-[#969d98]">
              {searchQuery.trim()
                ? 'No entries match your search.'
                : `No ${program.shortTitle.toLowerCase()} entries logged yet. Add your first one above.`}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {programEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-xl border border-[#e0e3de] dark:border-[#242926] bg-[#fafbfa] dark:bg-[#111412] p-4 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-[#616763] dark:text-[#969d98] tabular-nums">
                          {entry.periodKey}
                        </span>
                        {program.hasStatus && (
                          <button
                            type="button"
                            onClick={() => handleToggleEntryStatus(entry)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                              entry.status === 'done'
                                ? 'bg-[#eaf5ee] dark:bg-[#18291f] border-[#b7e1c4] dark:border-[#264b34] text-[#14532d] dark:text-[#86efac]'
                                : 'bg-white dark:bg-[#141715] border-[#d6dad4] dark:border-[#2c332f] text-[#545a56] dark:text-[#b4bbb6]'
                            }`}
                          >
                            {entry.status === 'done' ? (
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <Circle className="w-3 h-3" aria-hidden="true" />
                            )}
                            {entry.status === 'done'
                              ? program.doneStatusLabel ?? 'Done'
                              : program.activeStatusLabel ?? 'Active'}
                          </button>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-[#151716] dark:text-[#eceeea] break-words">
                        {entry.title}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 self-end sm:self-start shrink-0">
                      {entry.link && (
                        <a
                          href={entry.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open link for ${entry.title}`}
                          className="p-1.5 rounded-md text-[#15803d] dark:text-[#4ade80] hover:bg-[#eaede8] dark:hover:bg-[#202522]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartEditEntry(entry)}
                        aria-label={`Edit ${entry.title}`}
                        className="p-1.5 rounded-md text-[#616763] dark:text-[#969d98] hover:bg-[#eaede8] dark:hover:bg-[#202522] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(entry)}
                        aria-label={`Delete ${entry.title}`}
                        className="p-1.5 rounded-md text-[#616763] dark:text-[#969d98] hover:bg-[#fef2f1] dark:hover:bg-[#2a1716] hover:text-[#9f2b22] dark:hover:text-[#f07b72] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {entry.notes && (
                    <p className="text-xs text-[#4a514d] dark:text-[#b4bbb6] whitespace-pre-wrap leading-relaxed break-words">
                      {entry.notes}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete?.programId === 'pulse-leader'
            ? 'Remove leader or publication?'
            : 'Delete growth entry?'
        }
        description={
          pendingDelete
            ? `This will permanently remove "${pendingDelete.title}" from ${accountName ?? 'this account'}.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteEntry(pendingDelete.id);
            if (editingEntryId === pendingDelete.id) resetEntryForm();
            if (editingLeaderId === pendingDelete.id) resetLeaderForm();
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
