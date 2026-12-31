import type {
  AppSettings,
  CustomHabit,
  DailyLogRecord,
  JournalEntry,
  SundayLogRecord,
  TopicItem,
  TrackerDatabaseSnapshot,
} from '../types/tracker';
import { createDefaultSettings, formatDateKey } from '../utils/trackerLogic';

const DB_NAME = 'accountability_tracker_2027';
const DB_VERSION = 1;

const STORES = {
  settings: 'settings',
  customHabits: 'customHabits',
  dailyLogs: 'dailyLogs',
  sundayLogs: 'sundayLogs',
  topics: 'topics',
  journals: 'journals',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.customHabits)) {
        db.createObjectStore(STORES.customHabits, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.dailyLogs)) {
        db.createObjectStore(STORES.dailyLogs, { keyPath: 'dateKey' });
      }
      if (!db.objectStoreNames.contains(STORES.sundayLogs)) {
        db.createObjectStore(STORES.sundayLogs, { keyPath: 'weekKey' });
      }
      if (!db.objectStoreNames.contains(STORES.topics)) {
        db.createObjectStore(STORES.topics, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.journals)) {
        db.createObjectStore(STORES.journals, { keyPath: 'dateKey' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });

  return dbPromise;
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function putInStore<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadTrackerSnapshot(): Promise<TrackerDatabaseSnapshot> {
  const todayKey = formatDateKey(new Date());
  const db = await openDb();

  const [settingsArr, customHabits, dailyArr, sundayArr, topics, journalArr] = await Promise.all([
    getAllFromStore<AppSettings>(db, STORES.settings),
    getAllFromStore<CustomHabit>(db, STORES.customHabits),
    getAllFromStore<DailyLogRecord>(db, STORES.dailyLogs),
    getAllFromStore<SundayLogRecord>(db, STORES.sundayLogs),
    getAllFromStore<TopicItem>(db, STORES.topics),
    getAllFromStore<JournalEntry>(db, STORES.journals),
  ]);

  const settings = settingsArr.find((s) => s.id === 'app_prefs') ?? createDefaultSettings(todayKey);

  const dailyLogs: Record<string, DailyLogRecord> = {};
  for (const rec of dailyArr) dailyLogs[rec.dateKey] = rec;

  const sundayLogs: Record<string, SundayLogRecord> = {};
  for (const rec of sundayArr) sundayLogs[rec.weekKey] = rec;

  const journals: Record<string, JournalEntry> = {};
  for (const rec of journalArr) journals[rec.dateKey] = rec;

  topics.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  customHabits.sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  return {
    settings,
    customHabits,
    dailyLogs,
    sundayLogs,
    topics,
    journals,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDb();
  await putInStore(db, STORES.settings, settings);
}

export async function putDailyLog(record: DailyLogRecord): Promise<void> {
  const db = await openDb();
  await putInStore(db, STORES.dailyLogs, record);
}

export async function deleteDailyLog(dateKey: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORES.dailyLogs, dateKey);
}

export async function putSundayLog(record: SundayLogRecord): Promise<void> {
  const db = await openDb();
  await putInStore(db, STORES.sundayLogs, record);
}

export async function deleteSundayLog(weekKey: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORES.sundayLogs, weekKey);
}

export async function putCustomHabit(habit: CustomHabit): Promise<void> {
  const db = await openDb();
  await putInStore(db, STORES.customHabits, habit);
}

export async function deleteCustomHabit(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORES.customHabits, id);
}

export async function putTopic(topic: TopicItem): Promise<void> {
  const db = await openDb();
  await putInStore(db, STORES.topics, topic);
}

export async function deleteTopic(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORES.topics, id);
}

export async function putJournal(entry: JournalEntry): Promise<void> {
  const db = await openDb();
  await putInStore(db, STORES.journals, entry);
}

export async function deleteJournal(dateKey: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORES.journals, dateKey);
}

export async function importTrackerSnapshot(
  snapshot: TrackerDatabaseSnapshot,
  mode: 'merge' | 'replace',
): Promise<void> {
  const db = await openDb();
  const storeNames = Object.values(STORES);

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeNames, 'readwrite');
    if (mode === 'replace') {
      for (const name of storeNames) {
        tx.objectStore(name).clear();
      }
    }
    tx.objectStore(STORES.settings).put(snapshot.settings);
    for (const h of snapshot.customHabits) tx.objectStore(STORES.customHabits).put(h);
    for (const d of Object.values(snapshot.dailyLogs)) tx.objectStore(STORES.dailyLogs).put(d);
    for (const s of Object.values(snapshot.sundayLogs)) tx.objectStore(STORES.sundayLogs).put(s);
    for (const t of snapshot.topics) tx.objectStore(STORES.topics).put(t);
    for (const j of Object.values(snapshot.journals)) tx.objectStore(STORES.journals).put(j);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllTrackerData(): Promise<void> {
  const db = await openDb();
  const storeNames = Object.values(STORES);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeNames, 'readwrite');
    for (const name of storeNames) {
      tx.objectStore(name).clear();
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
