import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildCsvExport,
  buildExportBundle,
  calculatePercentage,
  computeStatistics,
  createDefaultSettings,
  createEmptyDailyLog,
  createEmptySundayLog,
  getAccountInitials,
  getActiveHabitsForDate,
  getCurrentStreak,
  getDayCompletionStatus,
  getMonthGridCells,
  getSundayForDateKey,
  sanitizeRemindersForCloud,
  sanitizeUrl,
  toggleDailyCheckbox,
  toggleSundayCheckbox,
  updateLinkedinMessages,
  validateAccountName,
  validateImportBundle,
} from './trackerLogic';

test('manual checkbox rule: LinkedIn message counter never auto-completes checkbox', () => {
  let log = createEmptyDailyLog('2027-01-04', 6);
  log = updateLinkedinMessages(log, 5);
  assert.equal(log.linkedinMessages, 5);
  assert.equal(log.completedIds.includes('linkedin-messages'), false);

  // Manual toggle checks it independently
  log = toggleDailyCheckbox(log, 'linkedin-messages', 6);
  assert.equal(log.completedIds.includes('linkedin-messages'), true);
});

test('custom habits are included only from their creation date onward', () => {
  const custom = [
    { id: 'c1', label: 'Meditate 10m', category: 'Health', createdAt: '2027-01-05', archived: false },
    { id: 'c2', label: 'Old habit', category: 'Other', createdAt: '2027-01-01', archived: true },
  ];
  assert.equal(getActiveHabitsForDate(custom, '2027-01-04').length, 6);
  assert.equal(getActiveHabitsForDate(custom, '2027-01-05').length, 7);
});

test('calendar day statuses distinguish completed, partial, and empty days', () => {
  const empty = createEmptyDailyLog('2027-01-01', 6);
  assert.equal(getDayCompletionStatus(empty, 6), 'empty');

  const partial = toggleDailyCheckbox(empty, 'read-book', 6);
  assert.equal(getDayCompletionStatus(partial, 6), 'partial');

  let full = partial;
  for (const id of ['daily-record', 'take-photo', 'solve-ctf', 'write-ctf', 'linkedin-messages']) {
    full = toggleDailyCheckbox(full, id, 6);
  }
  assert.equal(getDayCompletionStatus(full, 6), 'completed');
});

test('month grid and Sunday calculation work across year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(getSundayForDateKey('2027-01-01'), '2027-01-03');
  assert.equal(getSundayForDateKey('2027-01-03'), '2027-01-03');

  const jan2027 = getMonthGridCells(2027, 0);
  assert.equal(jan2027.length % 7, 0);
  assert.equal(jan2027.filter((c) => c.inCurrentMonth).length, 31);
});

test('computeStatistics tracks all 10 required metrics accurately', () => {
  let d1 = createEmptyDailyLog('2027-01-04', 6);
  d1 = toggleDailyCheckbox(d1, 'read-book', 6);
  d1 = toggleDailyCheckbox(d1, 'take-photo', 6);
  d1 = toggleDailyCheckbox(d1, 'solve-ctf', 6);
  d1 = toggleDailyCheckbox(d1, 'write-ctf', 6);
  d1 = updateLinkedinMessages(d1, 7);

  let s1 = createEmptySundayLog('2027-01-03');
  s1 = toggleSundayCheckbox(s1, 'yt-video');
  s1 = toggleSundayCheckbox(s1, 'linkedin-post');
  s1 = toggleSundayCheckbox(s1, 'x-post');
  s1 = toggleSundayCheckbox(s1, 'push-code');

  const stats = computeStatistics(
    {
      dailyLogs: { '2027-01-04': d1 },
      sundayLogs: { '2027-01-03': s1 },
      customHabits: [],
      topics: [
        {
          id: 't1',
          title: 'eBPF',
          description: '',
          links: [],
          priority: 'high',
          status: 'learning',
          isDeepDive: true,
          weekKey: '2027-01-03',
          createdAt: '2027-01-03',
          updatedAt: '2027-01-03',
        },
        {
          id: 't2',
          title: 'Pending topic',
          description: '',
          links: [],
          priority: 'low',
          status: 'pending',
          isDeepDive: false,
          weekKey: '2027-01-03',
          createdAt: '2027-01-03',
          updatedAt: '2027-01-03',
        },
      ],
    },
    '2027-01-10',
    'month',
  );

  assert.equal(stats.booksRead, 1);
  assert.equal(stats.photographsTaken, 1);
  assert.equal(stats.ctfChallengesSolved, 1);
  assert.equal(stats.ctfWriteupsWritten, 1);
  assert.equal(stats.linkedinMessagesSent, 7);
  assert.equal(stats.youtubeVideosPublished, 1);
  assert.equal(stats.linkedinPostsPublished, 1);
  assert.equal(stats.xPostsPublished, 1);
  assert.equal(stats.researchTopicsExplored, 1);
  assert.equal(stats.githubCodingSessions, 1);
  assert.equal(calculatePercentage(3, 6), 50);
});

test('streak counts consecutive completed days and handles yesterday fallback', () => {
  const mkFull = (dateKey: string) => ({
    ...createEmptyDailyLog(dateKey, 6),
    completedIds: ['read-book', 'daily-record', 'take-photo', 'solve-ctf', 'write-ctf', 'linkedin-messages'],
  });
  const logs = {
    '2027-01-01': mkFull('2027-01-01'),
    '2027-01-02': mkFull('2027-01-02'),
  };
  assert.equal(getCurrentStreak(logs, [], '2027-01-03'), 2);
  assert.equal(getCurrentStreak(logs, [], '2027-01-04'), 0);
});

test('export/import roundtrip, CSV escaping, and URL sanitization work safely', () => {
  const snapshot = {
    settings: createDefaultSettings('2027-01-04'),
    customHabits: [],
    dailyLogs: {
      '2027-01-04': {
        ...createEmptyDailyLog('2027-01-04', 6),
        completedIds: ['read-book'],
        notes: { 'read-book': 'Chapter 1, "Intro"' },
      },
    },
    sundayLogs: {},
    topics: [],
    journals: {},
  };

  const bundle = buildExportBundle(snapshot);
  const restored = validateImportBundle(JSON.stringify(bundle));
  assert.ok(restored);
  assert.equal(restored.dailyLogs['2027-01-04'].completedIds[0], 'read-book');
  assert.equal(validateImportBundle('{not-json'), null);

  const csv = buildCsvExport(snapshot);
  assert.match(csv, /"read-book: Chapter 1, ""Intro"""/);

  assert.equal(sanitizeUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(sanitizeUrl('example.com'), 'https://example.com/');
  assert.equal(sanitizeUrl('javascript:alert(1)'), null);
});

test('multi-account helpers format initials, validate names, and sanitize reminders', () => {
  assert.equal(getAccountInitials('Yuvraj Badgoti'), 'YB');
  assert.equal(getAccountInitials('Alice'), 'AL');
  assert.equal(getAccountInitials('  '), 'P');

  assert.equal(validateAccountName('', ['Personal']).valid, false);
  assert.equal(validateAccountName('personal', ['Personal']).valid, false);
  assert.equal(validateAccountName('Personal', ['Personal'], 'Personal').valid, true);
  assert.equal(validateAccountName('Alex Rivera', ['Personal']).valid, true);
  assert.equal(validateAccountName('A'.repeat(41), []).valid, false);

  const sanitized = sanitizeRemindersForCloud({
    daily: { enabled: true, time: 'bad', message: 'x'.repeat(300) },
    sunday: { enabled: false, time: '10:30', message: 'Review' },
    evening: { enabled: true, time: '21:00', message: 'Reflect' },
  });
  assert.equal(sanitized.daily.time, '09:00');
  assert.equal(sanitized.daily.message.length, 240);
  assert.equal(sanitized.sunday.time, '10:30');
});

