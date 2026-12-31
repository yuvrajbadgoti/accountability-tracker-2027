import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  type AppSettings,
  type CustomHabit,
  type DailyLogRecord,
  type GrowthEntry,
  type JournalEntry,
  type SundayLogRecord,
  type TopicItem,
  type TrackerDatabaseSnapshot,
} from '../types/tracker';
import {
  createDefaultSettings,
  formatDateKey,
  isValidDateKey,
  sanitizeCustomizations,
  sanitizeGrowthEntry,
  sanitizeRemindersForCloud,
} from '../utils/trackerLogic';

function tsToIso(val: unknown): string {
  if (val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function clampNotesMap(notes: Record<string, string>): Record<string, string> {
  const entries = Object.entries(notes).slice(0, 50);
  const out: Record<string, string> = {};
  for (const [k, v] of entries) {
    if (!k) continue;
    out[k.slice(0, 128)] = String(v ?? '').slice(0, 500);
  }
  return out;
}

export async function ensureCloudUserProfile(
  user: FirebaseUser,
  fallbackSettings?: AppSettings,
): Promise<AppSettings> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const todayKey = formatDateKey(new Date());
  const defaults = fallbackSettings ?? createDefaultSettings(todayKey);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: 'app_prefs',
        theme: data.theme === 'light' ? 'light' : 'dark',
        activeDateKey: isValidDateKey(String(data.activeDateKey ?? ''))
          ? String(data.activeDateKey)
          : todayKey,
        reminders: sanitizeRemindersForCloud(data.reminders ?? defaults.reminders),
        lastReminderFired: {},
        customizations: sanitizeCustomizations(data.customizations ?? defaults.customizations),
      };
    }

    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      displayName: (user.displayName || 'Account').slice(0, 80),
      theme: defaults.theme,
      activeDateKey: defaults.activeDateKey,
      reminders: sanitizeRemindersForCloud(defaults.reminders),
      customizations: sanitizeCustomizations(defaults.customizations),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.email && user.email.length >= 3) {
      payload.email = user.email.slice(0, 120);
    }

    await setDoc(ref, payload);
    return {
      ...defaults,
      lastReminderFired: {},
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadCloudSnapshot(user: FirebaseUser): Promise<TrackerDatabaseSnapshot> {
  const uid = user.uid;
  const settings = await ensureCloudUserProfile(user);

  const loadList = async (sub: string, maxDocs: number) => {
    const path = `users/${uid}/${sub}`;
    try {
      const q = query(collection(db, 'users', uid, sub), where('ownerId', '==', uid), limit(maxDocs));
      return await getDocs(q);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const [habitsSnap, dailySnap, sundaySnap, topicsSnap, journalsSnap, growthSnap] = await Promise.all([
    loadList('customHabits', 100),
    loadList('dailyLogs', 400),
    loadList('sundayLogs', 120),
    loadList('topics', 300),
    loadList('journals', 400),
    loadList('growthEntries', 500),
  ]);

  const customHabits: CustomHabit[] = habitsSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: String(data.id ?? d.id),
      label: String(data.label ?? ''),
      category: String(data.category ?? 'Personal'),
      createdAt: String(data.createdAtKey ?? formatDateKey(new Date())),
      archived: Boolean(data.archived),
    };
  });
  customHabits.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const dailyLogs: Record<string, DailyLogRecord> = {};
  for (const d of dailySnap.docs) {
    const data = d.data();
    const dateKey = String(data.dateKey ?? d.id);
    if (!isValidDateKey(dateKey)) continue;
    dailyLogs[dateKey] = {
      dateKey,
      completedIds: Array.isArray(data.completedIds) ? data.completedIds.map(String) : [],
      totalTasks: typeof data.totalTasks === 'number' ? data.totalTasks : 6,
      linkedinMessages: typeof data.linkedinMessages === 'number' ? data.linkedinMessages : 0,
      notes: data.notes && typeof data.notes === 'object' ? (data.notes as Record<string, string>) : {},
      updatedAt: tsToIso(data.updatedAt),
    };
  }

  const sundayLogs: Record<string, SundayLogRecord> = {};
  for (const d of sundaySnap.docs) {
    const data = d.data();
    const weekKey = String(data.weekKey ?? d.id);
    if (!isValidDateKey(weekKey)) continue;
    sundayLogs[weekKey] = {
      weekKey,
      completedIds: Array.isArray(data.completedIds)
        ? data.completedIds.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0).slice(0, 50)
        : [],
      notes: {
        content: String(data.contentNote ?? ''),
        research: String(data.researchNote ?? ''),
        development: String(data.developmentNote ?? ''),
      },
      deepDiveTopicId: String(data.deepDiveTopicId ?? ''),
      updatedAt: tsToIso(data.updatedAt),
    };
  }

  const topics: TopicItem[] = topicsSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: String(data.id ?? d.id),
      title: String(data.title ?? ''),
      description: String(data.description ?? ''),
      links: Array.isArray(data.links) ? data.links.map(String) : [],
      priority: data.priority === 'high' || data.priority === 'low' ? data.priority : 'medium',
      status: data.status === 'learning' || data.status === 'completed' ? data.status : 'pending',
      isDeepDive: Boolean(data.isDeepDive),
      weekKey: isValidDateKey(String(data.weekKey ?? ''))
        ? String(data.weekKey)
        : formatDateKey(new Date()),
      createdAt: tsToIso(data.createdAt),
      updatedAt: tsToIso(data.updatedAt),
    };
  });
  topics.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const journals: Record<string, JournalEntry> = {};
  for (const d of journalsSnap.docs) {
    const data = d.data();
    const dateKey = String(data.dateKey ?? d.id);
    if (!isValidDateKey(dateKey)) continue;
    journals[dateKey] = {
      dateKey,
      learned: String(data.learned ?? ''),
      built: String(data.built ?? ''),
      accomplished: String(data.accomplished ?? ''),
      improve: String(data.improve ?? ''),
      updatedAt: tsToIso(data.updatedAt),
    };
  }

  const growthEntries: GrowthEntry[] = growthSnap.docs
    .map((d) => {
      const data = d.data();
      return sanitizeGrowthEntry({
        id: String(data.id ?? d.id),
        programId: data.programId,
        periodKey: String(data.periodKey ?? formatDateKey(new Date())),
        title: String(data.title ?? ''),
        notes: String(data.notes ?? ''),
        link: String(data.link ?? ''),
        status: data.status === 'done' ? 'done' : 'active',
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      });
    })
    .filter((g): g is GrowthEntry => g !== null);
  growthEntries.sort((a, b) => b.periodKey.localeCompare(a.periodKey) || b.updatedAt.localeCompare(a.updatedAt));

  return {
    settings,
    customHabits,
    dailyLogs,
    sundayLogs,
    topics,
    journals,
    growthEntries,
  };
}

export async function saveCloudSettings(
  user: FirebaseUser,
  settings: AppSettings,
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    await updateDoc(ref, {
      displayName: (user.displayName || 'Account').slice(0, 80),
      ...(user.email && user.email.length >= 3 ? { email: user.email.slice(0, 120) } : {}),
      theme: settings.theme,
      activeDateKey: settings.activeDateKey,
      reminders: sanitizeRemindersForCloud(settings.reminders),
      customizations: sanitizeCustomizations(settings.customizations),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveCloudDailyLog(uid: string, record: DailyLogRecord): Promise<void> {
  const path = `users/${uid}/dailyLogs/${record.dateKey}`;
  const ref = doc(db, 'users', uid, 'dailyLogs', record.dateKey);
  const completedIds = record.completedIds.slice(0, 50).map((s) => s.slice(0, 128));
  const totalTasks = Math.max(1, Math.min(50, Math.round(record.totalTasks)));
  const linkedinMessages = Math.max(0, Math.min(50, Math.round(record.linkedinMessages)));
  const notes = clampNotesMap(record.notes);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        completedIds,
        totalTasks,
        linkedinMessages,
        notes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        dateKey: record.dateKey,
        completedIds,
        totalTasks,
        linkedinMessages,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudDailyLog(uid: string, dateKey: string): Promise<void> {
  const path = `users/${uid}/dailyLogs/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'dailyLogs', dateKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudSundayLog(uid: string, record: SundayLogRecord): Promise<void> {
  const path = `users/${uid}/sundayLogs/${record.weekKey}`;
  const ref = doc(db, 'users', uid, 'sundayLogs', record.weekKey);
  const completedIds = record.completedIds
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 50)
    .map((id) => id.slice(0, 128));
  const contentNote = String(record.notes.content ?? '').slice(0, 2000);
  const researchNote = String(record.notes.research ?? '').slice(0, 2000);
  const developmentNote = String(record.notes.development ?? '').slice(0, 2000);
  const deepDiveTopicId = String(record.deepDiveTopicId ?? '').slice(0, 128);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        completedIds,
        contentNote,
        researchNote,
        developmentNote,
        deepDiveTopicId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        weekKey: record.weekKey,
        completedIds,
        contentNote,
        researchNote,
        developmentNote,
        deepDiveTopicId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudSundayLog(uid: string, weekKey: string): Promise<void> {
  const path = `users/${uid}/sundayLogs/${weekKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sundayLogs', weekKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudCustomHabit(uid: string, habit: CustomHabit): Promise<void> {
  const path = `users/${uid}/customHabits/${habit.id}`;
  const ref = doc(db, 'users', uid, 'customHabits', habit.id);
  const label = habit.label.trim().slice(0, 140) || 'Habit';
  const category = (habit.category.trim() || 'Personal').slice(0, 40);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        label,
        category,
        archived: Boolean(habit.archived),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        id: habit.id,
        label,
        category,
        createdAtKey: habit.createdAt,
        archived: Boolean(habit.archived),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCloudTopic(uid: string, topic: TopicItem): Promise<void> {
  const path = `users/${uid}/topics/${topic.id}`;
  const ref = doc(db, 'users', uid, 'topics', topic.id);
  const title = topic.title.trim().slice(0, 160) || 'Topic';
  const description = String(topic.description ?? '').slice(0, 1000);
  const links = topic.links.slice(0, 10).map((l) => l.slice(0, 500));

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        title,
        description,
        links,
        priority: topic.priority,
        status: topic.status,
        isDeepDive: Boolean(topic.isDeepDive),
        weekKey: topic.weekKey,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        id: topic.id,
        title,
        description,
        links,
        priority: topic.priority,
        status: topic.status,
        isDeepDive: Boolean(topic.isDeepDive),
        weekKey: topic.weekKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudTopic(uid: string, topicId: string): Promise<void> {
  const path = `users/${uid}/topics/${topicId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'topics', topicId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudJournal(uid: string, entry: JournalEntry): Promise<void> {
  const path = `users/${uid}/journals/${entry.dateKey}`;
  const ref = doc(db, 'users', uid, 'journals', entry.dateKey);
  const learned = String(entry.learned ?? '').slice(0, 3000);
  const built = String(entry.built ?? '').slice(0, 3000);
  const accomplished = String(entry.accomplished ?? '').slice(0, 3000);
  const improve = String(entry.improve ?? '').slice(0, 3000);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        learned,
        built,
        accomplished,
        improve,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        dateKey: entry.dateKey,
        learned,
        built,
        accomplished,
        improve,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudJournal(uid: string, dateKey: string): Promise<void> {
  const path = `users/${uid}/journals/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'journals', dateKey));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudGrowthEntry(uid: string, entry: GrowthEntry): Promise<void> {
  const path = `users/${uid}/growthEntries/${entry.id}`;
  const ref = doc(db, 'users', uid, 'growthEntries', entry.id);
  const title = entry.title.trim().slice(0, 180) || 'Entry';
  const notes = String(entry.notes ?? '').slice(0, 2000);
  const link = String(entry.link ?? '').slice(0, 500);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        programId: entry.programId,
        periodKey: entry.periodKey,
        title,
        notes,
        link,
        status: entry.status === 'done' ? 'done' : 'active',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        id: entry.id,
        programId: entry.programId,
        periodKey: entry.periodKey,
        title,
        notes,
        link,
        status: entry.status === 'done' ? 'done' : 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudGrowthEntry(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/growthEntries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'growthEntries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function uploadSnapshotToCloud(
  user: FirebaseUser,
  snapshot: TrackerDatabaseSnapshot,
): Promise<void> {
  await ensureCloudUserProfile(user, snapshot.settings);
  await saveCloudSettings(user, snapshot.settings);

  for (const habit of snapshot.customHabits) {
    await saveCloudCustomHabit(user.uid, habit);
  }
  for (const daily of Object.values(snapshot.dailyLogs)) {
    await saveCloudDailyLog(user.uid, daily);
  }
  for (const sunday of Object.values(snapshot.sundayLogs)) {
    await saveCloudSundayLog(user.uid, sunday);
  }
  for (const topic of snapshot.topics) {
    await saveCloudTopic(user.uid, topic);
  }
  for (const journal of Object.values(snapshot.journals)) {
    await saveCloudJournal(user.uid, journal);
  }
  for (const entry of snapshot.growthEntries ?? []) {
    await saveCloudGrowthEntry(user.uid, entry);
  }
}
