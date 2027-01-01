import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  buildCsvExport,
  buildExportBundle,
  calculatePercentage,
  computeGrowthProgress,
  computeStatistics,
  createDefaultSettings,
  createEmptyDailyLog,
  createEmptySundayLog,
  formatDateKeyInTimeZone,
  getAccountInitials,
  getActiveHabitsForDate,
  getActiveSundayCategories,
  getAllActiveSundayTaskIds,
  getCurrentStreak,
  getDayCompletionStatus,
  getMonthGridCells,
  getSundayForDateKey,
  getTimePartsInTimeZone,
  isValidTimeZone,
  resolveStartupDateKey,
  sanitizeCustomizations,
  sanitizeGrowthEntry,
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

test('per-account customizations override, hide, and add daily and Sunday tasks safely', () => {
  const custom = sanitizeCustomizations({
    tagline: 'Ship weekly in 2027',
    hiddenCoreHabitIds: ['take-photo'],
    coreHabitOverrides: { 'read-book': { label: 'Read 20 pages', category: 'Study' } },
    hiddenSundayTaskIds: ['x-post'],
    sundayTaskOverrides: { 'yt-video': 'Record demo video' },
    customSundayTasks: [{ id: 'sun_custom_1', category: 'development', label: 'Write changelog' }],
  });

  const daily = getActiveHabitsForDate([], '2027-01-05', custom);
  assert.equal(daily.length, 5);
  assert.equal(daily.find((h) => h.id === 'take-photo'), undefined);
  assert.equal(daily.find((h) => h.id === 'read-book')?.label, 'Read 20 pages');
  assert.equal(daily.find((h) => h.id === 'read-book')?.category, 'Study');

  const sundayCats = getActiveSundayCategories(custom);
  const content = sundayCats.find((c) => c.key === 'content')!;
  assert.equal(content.tasks.length, 2);
  assert.equal(content.tasks[0].label, 'Record demo video');

  const dev = sundayCats.find((c) => c.key === 'development')!;
  assert.equal(dev.tasks.length, 4);
  assert.equal(dev.tasks[3].id, 'sun_custom_1');
  assert.equal(dev.tasks[3].isCustom, true);

  const allowedIds = getAllActiveSundayTaskIds(custom);
  assert.equal(allowedIds.length, 9);
  assert.equal(allowedIds.includes('x-post'), false);
  assert.equal(allowedIds.includes('sun_custom_1'), true);

  let sLog = createEmptySundayLog('2027-01-03');
  sLog = toggleSundayCheckbox(sLog, 'sun_custom_1', allowedIds);
  assert.equal(sLog.completedIds.includes('sun_custom_1'), true);
  // Disallowed ID is rejected
  sLog = toggleSundayCheckbox(sLog, 'x-post', allowedIds);
  assert.equal(sLog.completedIds.includes('x-post'), false);

  // Sanitizer clamps oversized tagline and filters invalid categories
  const clamped = sanitizeCustomizations({
    tagline: 'x'.repeat(200),
    customSundayTasks: [
      { id: 'bad', category: 'invalid' as 'content', label: 'Nope' },
      { id: 'ok', category: 'research', label: 'Read RFC' },
    ],
  });
  assert.equal(clamped.tagline.length, 140);
  assert.equal(clamped.customSundayTasks.length, 1);
  assert.equal(clamped.customSundayTasks[0].id, 'ok');
});

test('growth playbook sanitizes entries, counts by year and leaders, and roundtrips export/import', () => {
  assert.equal(sanitizeGrowthEntry(null), null);
  assert.equal(
    sanitizeGrowthEntry({ id: 'bad', programId: 'unknown', title: 'Nope' }),
    null,
  );

  const sanitized = sanitizeGrowthEntry({
    id: 'g1',
    programId: 'weekly-win',
    periodKey: '2027-01-08',
    title: 'Shipped multi-account mode',
    notes: 'Zero data leaks across profiles',
    link: 'javascript:alert(1)',
    status: 'done',
  });
  assert.ok(sanitized);
  assert.equal(sanitized.link, '');
  assert.equal(sanitized.periodKey, '2027-01-08');

  const coffee = sanitizeGrowthEntry({
    id: 'g2',
    programId: 'mentor-coffee',
    periodKey: '2027-01',
    title: 'Maya Patel',
    notes: 'Asked about staff path',
    link: 'https://linkedin.com/in/maya',
    status: 'active',
  })!;
  const leader = sanitizeGrowthEntry({
    id: 'l1',
    programId: 'pulse-leader',
    periodKey: '2026-12-31',
    title: 'Krebs on Security',
    notes: '',
    link: 'https://krebsonsecurity.com',
    status: 'active',
  })!;
  const priorYearWin = sanitizeGrowthEntry({
    id: 'g0',
    programId: 'weekly-win',
    periodKey: '2026-12-25',
    title: 'Finished 2026 sprint',
    notes: '',
    link: '',
    status: 'done',
  })!;

  const prog2027 = computeGrowthProgress([sanitized, coffee, leader, priorYearWin], '2027');
  assert.equal(prog2027.byProgram['weekly-win'], 1);
  assert.equal(prog2027.byProgram['mentor-coffee'], 1);
  assert.equal(prog2027.leadersCount, 1);
  assert.equal(prog2027.totalLogged, 2);

  const progAll = computeGrowthProgress([sanitized, coffee, leader, priorYearWin], 'all');
  assert.equal(progAll.byProgram['weekly-win'], 2);
  assert.equal(progAll.totalLogged, 3);

  const snapshot = {
    settings: createDefaultSettings('2027-01-08'),
    customHabits: [],
    dailyLogs: {},
    sundayLogs: {},
    topics: [],
    journals: {},
    growthEntries: [sanitized, coffee, leader],
  };

  const bundle = buildExportBundle(snapshot);
  const restored = validateImportBundle(JSON.stringify(bundle));
  assert.ok(restored);
  assert.equal(restored.growthEntries?.length, 3);

  const csv = buildCsvExport(snapshot);
  assert.match(csv, /Growth:weekly-win,2027-01-08/);
  assert.match(csv, /Growth:mentor-coffee,2027-01/);
  assert.match(csv, /Growth:pulse-leader,2026-12-31/);
});

test('timezone-aware date formatting and startup stale date rollover work accurately', () => {
  // 2026-12-31T20:00:00Z is already 2027-01-01 01:30 in Asia/Kolkata, still 2026-12-31 12:00 in America/Los_Angeles
  const instant = new Date('2026-12-31T20:00:00.000Z');
  assert.equal(formatDateKeyInTimeZone(instant, 'UTC'), '2026-12-31');
  assert.equal(formatDateKeyInTimeZone(instant, 'Asia/Kolkata'), '2027-01-01');
  assert.equal(formatDateKeyInTimeZone(instant, 'America/Los_Angeles'), '2026-12-31');

  const istParts = getTimePartsInTimeZone(instant, 'Asia/Kolkata');
  assert.equal(istParts.dateKey, '2027-01-01');
  assert.equal(istParts.hh, '01');
  assert.equal(istParts.mm, '30');
  assert.equal(istParts.isSunday, false);

  // Sunday check: 2027-01-03T01:00:00Z is Sunday in Asia/Kolkata, Saturday in America/Los_Angeles
  const sunInstant = new Date('2027-01-03T01:00:00.000Z');
  assert.equal(getTimePartsInTimeZone(sunInstant, 'Asia/Kolkata').isSunday, true);
  assert.equal(getTimePartsInTimeZone(sunInstant, 'America/Los_Angeles').isSunday, false);

  // Stale stored dates always advance to real today
  assert.equal(resolveStartupDateKey('2026-12-31', '2027-01-01'), '2027-01-01');
  assert.equal(resolveStartupDateKey(undefined, '2027-01-01'), '2027-01-01');
  assert.equal(resolveStartupDateKey('bad-date', '2027-01-01'), '2027-01-01');
  // Explicit "Reset for tomorrow" ahead of today stays preserved
  assert.equal(resolveStartupDateKey('2027-01-02', '2027-01-01'), '2027-01-02');

  assert.equal(isValidTimeZone('Asia/Kolkata'), true);
  assert.equal(isValidTimeZone('Mars/Olympus_Mons'), false);
  assert.equal(sanitizeCustomizations({ timeZone: 'Invalid/Zone' }).timeZone, '');
  assert.equal(sanitizeCustomizations({ timeZone: 'Asia/Kolkata' }).timeZone, 'Asia/Kolkata');
});
