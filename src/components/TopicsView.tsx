import { useState, type FormEvent } from 'react';
import { ExternalLink, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react';
import {
  PRIORITY_LABELS,
  TOPIC_STATUS_LABELS,
  type TopicItem,
  type TopicPriority,
  type TopicStatus,
} from '../types/tracker';
import { formatShortDate, generateId, sanitizeUrl } from '../utils/trackerLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface TopicsViewProps {
  topics: TopicItem[];
  currentSundayKey: string;
  onSaveTopic: (topic: TopicItem) => void;
  onDeleteTopic: (topicId: string) => void;
}

export function TopicsView({
  topics,
  currentSundayKey,
  onSaveTopic,
  onDeleteTopic,
}: TopicsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TopicStatus | 'deep'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TopicPriority>('all');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linksInput, setLinksInput] = useState('');
  const [priority, setPriority] = useState<TopicPriority>('medium');
  const [status, setStatus] = useState<TopicStatus>('pending');
  const [isDeepDive, setIsDeepDive] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TopicItem | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setLinksInput('');
    setPriority('medium');
    setStatus('pending');
    setIsDeepDive(false);
    setFormError('');
  };

  const handleEdit = (topic: TopicItem) => {
    setEditingId(topic.id);
    setTitle(topic.title);
    setDescription(topic.description);
    setLinksInput(topic.links.join('\n'));
    setPriority(topic.priority);
    setStatus(topic.status);
    setIsDeepDive(topic.isDeepDive);
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Enter a topic title.');
      return;
    }

    const parsedLinks = linksInput
      .split(/[\n,]/)
      .map((item) => sanitizeUrl(item))
      .filter((u): u is string => u !== null);

    const existing = editingId ? topics.find((t) => t.id === editingId) : undefined;
    const nowIso = new Date().toISOString();

    const item: TopicItem = {
      id: existing?.id ?? generateId('topic'),
      title: cleanTitle,
      description: description.trim(),
      links: Array.from(new Set(parsedLinks)),
      priority,
      status,
      isDeepDive,
      weekKey: existing?.weekKey ?? currentSundayKey,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };

    onSaveTopic(item);
    resetForm();
  };

  const filteredTopics = topics.filter((t) => {
    if (statusFilter === 'deep' && !t.isDeepDive) return false;
    if (statusFilter !== 'all' && statusFilter !== 'deep' && t.status !== statusFilter) return false;
    if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!t.title.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const priorityRank: Record<TopicPriority, number> = { high: 0, medium: 1, low: 2 };
  const sortedTopics = [...filteredTopics].sort((a, b) => {
    if (a.isDeepDive !== b.isDeepDive) return a.isDeepDive ? -1 : 1;
    if (priorityRank[a.priority] !== priorityRank[b.priority]) {
      return priorityRank[a.priority] - priorityRank[b.priority];
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <div className="text-xs text-[#616763] dark:text-[#969d98]">
          Topic backlog · Collect unfamiliar concepts throughout the week
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Research backlog</h1>
      </section>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">
            {editingId ? 'Edit topic' : 'Add unfamiliar topic'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel edit</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="topic-title" className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]">
              Topic title
            </label>
            <input
              id="topic-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="e.g., eBPF verifier, CRDTs, Kerberoasting"
              className="w-full min-h-[40px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-3 text-sm"
            />
            {formError && (
              <p role="alert" className="text-xs text-[#dc2626] dark:text-[#f87171]">
                {formError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="topic-priority" className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]">
                Priority
              </label>
              <select
                id="topic-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TopicPriority)}
                className="w-full min-h-[40px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-3 text-sm cursor-pointer"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="topic-status" className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]">
                Status
              </label>
              <select
                id="topic-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TopicStatus)}
                className="w-full min-h-[40px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-3 text-sm cursor-pointer"
              >
                <option value="pending">Pending</option>
                <option value="learning">Learning</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="topic-desc" className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]">
              Description
            </label>
            <textarea
              id="topic-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What caught your attention, and why does it matter?"
              className="w-full rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-3 py-2 text-sm resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="topic-links" className="block text-xs font-medium text-[#545a56] dark:text-[#a2a8a4]">
              Resource links (one per line)
            </label>
            <textarea
              id="topic-links"
              rows={2}
              value={linksInput}
              onChange={(e) => setLinksInput(e.target.value)}
              placeholder="https://docs.kernel.org/bpf/"
              className="w-full rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-3 py-2 text-sm resize-y"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[#393f3b] dark:text-[#c7ccc8] cursor-pointer">
            <input
              type="checkbox"
              checked={isDeepDive}
              onChange={(e) => setIsDeepDive(e.target.checked)}
              className="w-4 h-4 accent-[#16a34a] rounded"
            />
            <span>Mark for deeper exploration</span>
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#15803d] hover:bg-[#166534] dark:bg-[#22c55e] dark:hover:bg-[#16a34a] text-white dark:text-[#07150b] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{editingId ? 'Update topic' : 'Add topic'}</span>
          </button>
        </div>
      </form>

      {/* Filters & List */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ecefe9] dark:border-[#202522] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#f0f2ee] dark:bg-[#1d221f] rounded-lg overflow-x-auto self-start">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['learning', 'Learning'],
                ['completed', 'Completed'],
                ['deep', 'Deep dive'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === key
                    ? 'bg-white dark:bg-[#141715] text-[#151716] dark:text-[#eceeea] shadow-sm'
                    : 'text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7c837e]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search topics"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search topics…"
                className="w-full min-h-[36px] pl-8 pr-3 rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] text-xs"
              />
            </div>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TopicPriority)}
              className="min-h-[36px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-2.5 text-xs cursor-pointer"
            >
              <option value="all">All priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        {sortedTopics.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1">
            <p className="text-sm font-medium text-[#3c423e] dark:text-[#cfd4d0]">
              {topics.length === 0 ? 'Your topic backlog is empty.' : 'No topics match these filters.'}
            </p>
            <p className="text-xs text-[#6a716c] dark:text-[#89918b]">
              Add unfamiliar topics above and review them every Sunday.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#ecefe9] dark:divide-[#202522]">
            {sortedTopics.map((topic) => (
              <li
                key={topic.id}
                className="px-5 py-4 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-[#f6f8f5] dark:hover:bg-[#191d1b] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[15px] font-semibold text-[#151716] dark:text-[#eceeea]">
                      {topic.title}
                    </span>
                    {topic.isDeepDive && (
                      <span className="text-xs font-medium text-[#b45309] dark:text-[#fbbf24]">
                        Deep dive
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#616763] dark:text-[#969d98] flex-wrap">
                    <span>{TOPIC_STATUS_LABELS[topic.status]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{PRIORITY_LABELS[topic.priority]} priority</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatShortDate(topic.weekKey)}</span>
                  </div>

                  {topic.description && (
                    <p className="text-sm text-[#4a514d] dark:text-[#b5bbb7] leading-relaxed">
                      {topic.description}
                    </p>
                  )}

                  {topic.links.length > 0 && (
                    <div className="flex items-center gap-3 flex-wrap pt-0.5">
                      {topic.links.map((url) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#15803d] dark:text-[#4ade80] hover:underline break-all"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[260px]">{url}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <select
                    aria-label={`Status for ${topic.title}`}
                    value={topic.status}
                    onChange={(e) =>
                      onSaveTopic({
                        ...topic,
                        status: e.target.value as TopicStatus,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    className="min-h-[36px] rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] bg-white dark:bg-[#101311] px-2.5 text-xs font-medium cursor-pointer"
                  >
                    <option value="pending">Pending</option>
                    <option value="learning">Learning</option>
                    <option value="completed">Completed</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      onSaveTopic({
                        ...topic,
                        isDeepDive: !topic.isDeepDive,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    aria-label={
                      topic.isDeepDive
                        ? `Remove deep dive flag from '${topic.title}'`
                        : `Select '${topic.title}' for deep dive`
                    }
                    className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                      topic.isDeepDive
                        ? 'border-[#d97706] text-[#d97706] dark:border-[#fbbf24] dark:text-[#fbbf24]'
                        : 'border-[#d4d8d2] dark:border-[#2c322e] text-[#6d746f] hover:text-[#151716] dark:hover:text-[#eceeea]'
                    }`}
                  >
                    <Star
                      className="w-3.5 h-3.5"
                      fill={topic.isDeepDive ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEdit(topic)}
                    aria-label={`Edit topic '${topic.title}'`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#d4d8d2] dark:border-[#2c322e] text-[#545a56] dark:text-[#a2a8a4] hover:bg-[#eef1ec] dark:hover:bg-[#212623] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(topic)}
                    aria-label={`Delete topic '${topic.title}'`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#757c77] hover:text-[#dc2626] dark:hover:text-[#f87171] hover:bg-[#fef2f2] dark:hover:bg-[#2b1717] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={`Delete "${deleteTarget?.title ?? ''}"?`}
        description="This permanently removes the topic from your backlog."
        confirmLabel="Delete topic"
        onConfirm={() => {
          if (deleteTarget) onDeleteTopic(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
