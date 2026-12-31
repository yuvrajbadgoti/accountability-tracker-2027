import { useState } from 'react';
import type { StatsTimeframe, TrackerDatabaseSnapshot } from '../types/tracker';
import { computeStatistics } from '../utils/trackerLogic';

interface StatisticsViewProps {
  referenceDateKey: string;
  snapshot: TrackerDatabaseSnapshot;
}

const TIMEFRAMES: { id: StatsTimeframe; label: string }[] = [
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All time' },
];

export function StatisticsView({ referenceDateKey, snapshot }: StatisticsViewProps) {
  const [timeframe, setTimeframe] = useState<StatsTimeframe>('year');
  const stats = computeStatistics(snapshot, referenceDateKey, timeframe);

  const metrics = [
    { label: 'Books read', value: stats.booksRead },
    { label: 'Photographs taken', value: stats.photographsTaken },
    { label: 'CTF challenges solved', value: stats.ctfChallengesSolved },
    { label: 'CTF write-ups written', value: stats.ctfWriteupsWritten },
    { label: 'LinkedIn messages sent', value: stats.linkedinMessagesSent },
    { label: 'YouTube videos published', value: stats.youtubeVideosPublished },
    { label: 'LinkedIn posts published', value: stats.linkedinPostsPublished },
    { label: 'X posts published', value: stats.xPostsPublished },
    { label: 'Research topics explored', value: stats.researchTopicsExplored },
    { label: 'GitHub coding sessions', value: stats.githubCodingSessions },
  ];

  const maxDailyMetric = Math.max(
    1,
    stats.booksRead,
    stats.photographsTaken,
    stats.ctfChallengesSolved,
    stats.ctfWriteupsWritten,
    stats.linkedinMessagesSent,
  );

  const maxSundayMetric = Math.max(
    1,
    stats.youtubeVideosPublished,
    stats.linkedinPostsPublished,
    stats.xPostsPublished,
    stats.researchTopicsExplored,
    stats.githubCodingSessions,
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-[#616763] dark:text-[#969d98]">
            Statistics · Am I becoming more consistent?
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Progress analytics</h1>
        </div>

        <div
          role="tablist"
          aria-label="Statistics timeframe"
          className="inline-flex items-center gap-1 p-1 bg-[#e8ebe6] dark:bg-[#1a1f1c] rounded-lg self-start"
        >
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              role="tab"
              aria-selected={timeframe === tf.id}
              onClick={() => setTimeframe(tf.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                timeframe === tf.id
                  ? 'bg-white dark:bg-[#141715] text-[#151716] dark:text-[#eceeea] shadow-sm'
                  : 'text-[#616763] dark:text-[#969d98] hover:text-[#151716] dark:hover:text-[#eceeea]'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </section>

      {/* All 10 Required Metrics Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-4 space-y-1.5"
          >
            <div className="text-xs text-[#616763] dark:text-[#969d98] leading-snug">{m.label}</div>
            <div className="font-mono text-2xl font-semibold tabular-nums">{m.value}</div>
          </div>
        ))}
      </section>

      {/* Monthly Consistency Chart */}
      <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-base font-semibold">
              Monthly habit completion ({referenceDateKey.slice(0, 4)})
            </h2>
            <p className="text-xs text-[#616763] dark:text-[#969d98]">
              {stats.dailyDaysCompleted} complete days · {stats.dailyDaysPartial} partial days ·{' '}
              {stats.sundayWeeksLogged} Sunday reviews logged
            </p>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2 items-end h-44 pt-4">
          {stats.monthlySeries.map((m) => {
            const barH = m.pct > 0 ? Math.max(6, m.pct) : 2;
            return (
              <div key={m.month} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="font-mono text-[10px] tabular-nums text-[#616763] dark:text-[#969d98]">
                  {m.pct > 0 ? `${m.pct}%` : ''}
                </span>
                <div className="w-full max-w-[34px] h-28 bg-[#eaede8] dark:bg-[#202522] rounded-sm flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-sm transition-all duration-200 ${
                      m.pct >= 80
                        ? 'bg-[#16a34a] dark:bg-[#22c55e]'
                        : m.pct > 0
                          ? 'bg-[#eab308] dark:bg-[#facc15]'
                          : 'bg-transparent'
                    }`}
                    style={{ height: `${barH}%` }}
                  />
                </div>
                <span className="text-[11px] text-[#616763] dark:text-[#969d98]">{m.month}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Output Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold">Daily output breakdown</h2>
          <div className="space-y-3">
            {[
              ['Books read', stats.booksRead],
              ['Photographs taken', stats.photographsTaken],
              ['CTF challenges solved', stats.ctfChallengesSolved],
              ['CTF write-ups written', stats.ctfWriteupsWritten],
              ['LinkedIn messages sent', stats.linkedinMessagesSent],
            ].map(([label, val]) => {
              const num = Number(val);
              const pct = Math.round((num / maxDailyMetric) * 100);
              return (
                <div key={String(label)} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4a514d] dark:text-[#c7ccc8]">{label}</span>
                    <span className="font-mono font-semibold tabular-nums">{num}</span>
                  </div>
                  <div className="h-2 w-full bg-[#eaede8] dark:bg-[#202522] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full"
                      style={{ width: `${num > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white dark:bg-[#141715] border border-[#e0e3de] dark:border-[#242926] rounded-xl p-5 space-y-4">
          <h2 className="text-base font-semibold">Sunday output breakdown</h2>
          <div className="space-y-3">
            {[
              ['YouTube videos published', stats.youtubeVideosPublished],
              ['LinkedIn posts published', stats.linkedinPostsPublished],
              ['X posts published', stats.xPostsPublished],
              ['Research topics explored', stats.researchTopicsExplored],
              ['GitHub coding sessions', stats.githubCodingSessions],
            ].map(([label, val]) => {
              const num = Number(val);
              const pct = Math.round((num / maxSundayMetric) * 100);
              return (
                <div key={String(label)} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4a514d] dark:text-[#c7ccc8]">{label}</span>
                    <span className="font-mono font-semibold tabular-nums">{num}</span>
                  </div>
                  <div className="h-2 w-full bg-[#eaede8] dark:bg-[#202522] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#16a34a] dark:bg-[#22c55e] rounded-full"
                      style={{ width: `${num > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
