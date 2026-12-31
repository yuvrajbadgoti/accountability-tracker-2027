import {
  ACCOUNT_COLORS,
  DEFAULT_ACCOUNT_ID,
  type AppSettings,
  type CustomHabit,
  type DailyLogRecord,
  type GrowthEntry,
  type JournalEntry,
  type SundayLogRecord,
  type TopicItem,
  type TrackerAccount,
  type TrackerDatabaseSnapshot,
} from '../types/tracker';
import { createDefaultSettings, formatDateKey, generateId } from '../utils/trackerLogic';

const DB_NAME = 'accountability_tracker_2027';
const DB_VERSION = 3;

const LEGACY_STORES = {
  settings: 'settings',
  customHabits: 'customHabits',
  dailyLogs: 'dailyLogs',
  sundayLogs: 'sundayLogs',
  topics: 'topics',
  journals: 'journals',
} as const;

const STORES = {
  accounts: 'accounts',
  meta: 'meta',
  settings: 'v2_settings',
  customHabits: 'v2_customHabits',
  dailyLogs: 'v2_dailyLogs',
  sundayLogs: 'v2_sundayLogs',
  topics: 'v2_topics',
  journals: 'v2_journals',
  growth: 'v2_growth',
} as const;

const SCOPED_STORES = [
  STORES.settings,
  STORES.customHabits,
  STORES.dailyLogs,
  STORES.sundayLogs,
  STORES.topics,
  STORES.journals,
  STORES.growth,
] as const;

interface MetaRecord {
  key: 'active_account_id';
  value: string;
}

interface ScopedRecord<T> {
  storageKey: string;
  accountId: string;
  data: T;
}

function makeScopedKey(accountId: string, recordKey: string): string {
  return `${accountId}::${recordKey}`;
}

function createDefaultAccount(): TrackerAccount {
  return {
    id: DEFAULT_ACCOUNT_ID,
    name: 'Personal',
    kind: 'local',
    color: ACCOUNT_COLORS[0],
    createdAt: new Date().toISOString(),
  };
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      const oldVersion = event.oldVersion;

      // Ensure legacy stores exist on fresh installs only if migrating
      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains(LEGACY_STORES.settings)) {
          db.createObjectStore(LEGACY_STORES.settings, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(LEGACY_STORES.customHabits)) {
          db.createObjectStore(LEGACY_STORES.customHabits, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(LEGACY_STORES.dailyLogs)) {
          db.createObjectStore(LEGACY_STORES.dailyLogs, { keyPath: 'dateKey' });
        }
        if (!db.objectStoreNames.contains(LEGACY_STORES.sundayLogs)) {
          db.createObjectStore(LEGACY_STORES.sundayLogs, { keyPath: 'weekKey' });
        }
        if (!db.objectStoreNames.contains(LEGACY_STORES.topics)) {
          db.createObjectStore(LEGACY_STORES.topics, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(LEGACY_STORES.journals)) {
          db.createObjectStore(LEGACY_STORES.journals, { keyPath: 'dateKey' });
        }
      }

      // Create v2 multi-account stores
      if (!db.objectStoreNames.contains(STORES.accounts)) {
        db.createObjectStore(STORES.accounts, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta, { keyPath: 'key' });
      }

      for (const storeName of SCOPED_STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { keyPath: 'storageKey' });
          store.createIndex('accountId', 'accountId', { unique: false });
        }
      }

      if (tx) {
        const accountsStore = tx.objectStore(STORES.accounts);
        const defaultAccount = createDefaultAccount();
        accountsStore.put(defaultAccount);

        const metaStore = tx.objectStore(STORES.meta);
        metaStore.put({ key: 'active_account_id', value: DEFAULT_ACCOUNT_ID } as MetaRecord);

        // Non-destructive migration from v1 single-user stores into DEFAULT_ACCOUNT_ID
        if (oldVersion === 1) {
          const migrateStore = <T,>(
            legacyName: string,
            targetName: string,
            getKey: (item: T) => string,
          ) => {
            if (!db.objectStoreNames.contains(legacyName)) return;
            const req = tx.objectStore(legacyName).getAll();
            req.onsuccess = () => {
              const rows = (req.result as T[]) ?? [];
              const target = tx.objectStore(targetName);
              for (const row of rows) {
                const key = getKey(row);
                target.put({
                  storageKey: makeScopedKey(DEFAULT_ACCOUNT_ID, key),
                  accountId: DEFAULT_ACCOUNT_ID,
                  data: row,
                } as ScopedRecord<T>);
              }
            };
          };

          migrateStore<AppSettings>(LEGACY_STORES.settings, STORES.settings, (s) => s.id);
          migrateStore<CustomHabit>(LEGACY_STORES.customHabits, STORES.customHabits, (h) => h.id);
          migrateStore<DailyLogRecord>(LEGACY_STORES.dailyLogs, STORES.dailyLogs, (d) => d.dateKey);
          migrateStore<SundayLogRecord>(LEGACY_STORES.sundayLogs, STORES.sundayLogs, (s) => s.weekKey);
          migrateStore<TopicItem>(LEGACY_STORES.topics, STORES.topics, (t) => t.id);
          migrateStore<JournalEntry>(LEGACY_STORES.journals, STORES.journals, (j) => j.dateKey);
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });

  return dbPromise;
}

function getAllForAccount<T>(
  db: IDBDatabase,
  storeName: string,
  accountId: string,
): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const index = tx.objectStore(storeName).index('accountId');
    const req = index.getAll(accountId);
    req.onsuccess = () => {
      const wrapped = (req.result as ScopedRecord<T>[]) ?? [];
      resolve(wrapped.map((item) => item.data));
    };
    req.onerror = () => reject(req.error);
  });
}

function putScoped<T>(
  db: IDBDatabase,
  storeName: string,
  accountId: string,
  recordKey: string,
  data: T,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put({
      storageKey: makeScopedKey(accountId, recordKey),
      accountId,
      data,
    } as ScopedRecord<T>);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteScoped(
  db: IDBDatabase,
  storeName: string,
  accountId: string,
  recordKey: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(makeScopedKey(accountId, recordKey));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearAccountRecordsInTx(tx: IDBTransaction, accountId: string): void {
  for (const storeName of SCOPED_STORES) {
    const store = tx.objectStore(storeName);
    const index = store.index('accountId');
    const keyReq = index.getAllKeys(accountId);
    keyReq.onsuccess = () => {
      const keys = keyReq.result ?? [];
      for (const k of keys) {
        store.delete(k);
      }
    };
  }
}

export async function listLocalAccounts(): Promise<TrackerAccount[]> {
  const db = await openDb();
  const rows = await new Promise<TrackerAccount[]>((resolve, reject) => {
    const tx = db.transaction(STORES.accounts, 'readonly');
    const req = tx.objectStore(STORES.accounts).getAll();
    req.onsuccess = () => resolve((req.result as TrackerAccount[]) ?? []);
    req.onerror = () => reject(req.error);
  });

  if (rows.length === 0) {
    const def = createDefaultAccount();
    await updateLocalAccount(def);
    return [def];
  }

  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function getActiveAccountId(): Promise<string> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.meta, 'readonly');
    const req = tx.objectStore(STORES.meta).get('active_account_id');
    req.onsuccess = () => {
      const rec = req.result as MetaRecord | undefined;
      resolve(rec?.value || DEFAULT_ACCOUNT_ID);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function setActiveAccountId(accountId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.meta, 'readwrite');
    tx.objectStore(STORES.meta).put({ key: 'active_account_id', value: accountId } as MetaRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function createLocalAccount(name: string, color: string): Promise<TrackerAccount> {
  const db = await openDb();
  const account: TrackerAccount = {
    id: generateId('local'),
    name: name.trim(),
    kind: 'local',
    color: color || ACCOUNT_COLORS[0],
    createdAt: new Date().toISOString(),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.accounts, 'readwrite');
    tx.objectStore(STORES.accounts).put(account);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return account;
}

export async function updateLocalAccount(account: TrackerAccount): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.accounts, 'readwrite');
    tx.objectStore(STORES.accounts).put(account);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteLocalAccount(accountId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORES.accounts, ...SCOPED_STORES], 'readwrite');
    tx.objectStore(STORES.accounts).delete(accountId);
    clearAccountRecordsInTx(tx, accountId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadTrackerSnapshot(
  accountId: string = DEFAULT_ACCOUNT_ID,
): Promise<TrackerDatabaseSnapshot> {
  const todayKey = formatDateKey(new Date());
  const db = await openDb();

  const [settingsArr, customHabits, dailyArr, sundayArr, topics, journalArr, growthEntries] =
    await Promise.all([
      getAllForAccount<AppSettings>(db, STORES.settings, accountId),
      getAllForAccount<CustomHabit>(db, STORES.customHabits, accountId),
      getAllForAccount<DailyLogRecord>(db, STORES.dailyLogs, accountId),
      getAllForAccount<SundayLogRecord>(db, STORES.sundayLogs, accountId),
      getAllForAccount<TopicItem>(db, STORES.topics, accountId),
      getAllForAccount<JournalEntry>(db, STORES.journals, accountId),
      getAllForAccount<GrowthEntry>(db, STORES.growth, accountId),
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

export async function saveSettings(accountId: string, settings: AppSettings): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.settings, accountId, settings.id, settings);
}

export async function putDailyLog(accountId: string, record: DailyLogRecord): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.dailyLogs, accountId, record.dateKey, record);
}

export async function deleteDailyLog(accountId: string, dateKey: string): Promise<void> {
  const db = await openDb();
  await deleteScoped(db, STORES.dailyLogs, accountId, dateKey);
}

export async function putSundayLog(accountId: string, record: SundayLogRecord): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.sundayLogs, accountId, record.weekKey, record);
}

export async function deleteSundayLog(accountId: string, weekKey: string): Promise<void> {
  const db = await openDb();
  await deleteScoped(db, STORES.sundayLogs, accountId, weekKey);
}

export async function putCustomHabit(accountId: string, habit: CustomHabit): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.customHabits, accountId, habit.id, habit);
}

export async function deleteCustomHabit(accountId: string, id: string): Promise<void> {
  const db = await openDb();
  await deleteScoped(db, STORES.customHabits, accountId, id);
}

export async function putTopic(accountId: string, topic: TopicItem): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.topics, accountId, topic.id, topic);
}

export async function deleteTopic(accountId: string, id: string): Promise<void> {
  const db = await openDb();
  await deleteScoped(db, STORES.topics, accountId, id);
}

export async function putJournal(accountId: string, entry: JournalEntry): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.journals, accountId, entry.dateKey, entry);
}

export async function deleteJournal(accountId: string, dateKey: string): Promise<void> {
  const db = await openDb();
  await deleteScoped(db, STORES.journals, accountId, dateKey);
}

export async function putGrowthEntry(accountId: string, entry: GrowthEntry): Promise<void> {
  const db = await openDb();
  await putScoped(db, STORES.growth, accountId, entry.id, entry);
}

export async function deleteGrowthEntry(accountId: string, id: string): Promise<void> {
  const db = await openDb();
  await deleteScoped(db, STORES.growth, accountId, id);
}

export async function importTrackerSnapshot(
  accountId: string,
  snapshot: TrackerDatabaseSnapshot,
  mode: 'merge' | 'replace',
): Promise<void> {
  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...SCOPED_STORES], 'readwrite');
    const writeAll = () => {
      tx.objectStore(STORES.settings).put({
        storageKey: makeScopedKey(accountId, snapshot.settings.id),
        accountId,
        data: snapshot.settings,
      });
      for (const h of snapshot.customHabits) {
        tx.objectStore(STORES.customHabits).put({
          storageKey: makeScopedKey(accountId, h.id),
          accountId,
          data: h,
        });
      }
      for (const d of Object.values(snapshot.dailyLogs)) {
        tx.objectStore(STORES.dailyLogs).put({
          storageKey: makeScopedKey(accountId, d.dateKey),
          accountId,
          data: d,
        });
      }
      for (const s of Object.values(snapshot.sundayLogs)) {
        tx.objectStore(STORES.sundayLogs).put({
          storageKey: makeScopedKey(accountId, s.weekKey),
          accountId,
          data: s,
        });
      }
      for (const t of snapshot.topics) {
        tx.objectStore(STORES.topics).put({
          storageKey: makeScopedKey(accountId, t.id),
          accountId,
          data: t,
        });
      }
      for (const j of Object.values(snapshot.journals)) {
        tx.objectStore(STORES.journals).put({
          storageKey: makeScopedKey(accountId, j.dateKey),
          accountId,
          data: j,
        });
      }
      for (const g of snapshot.growthEntries ?? []) {
        tx.objectStore(STORES.growth).put({
          storageKey: makeScopedKey(accountId, g.id),
          accountId,
          data: g,
        });
      }
    };

    if (mode === 'replace') {
      let pendingClears = SCOPED_STORES.length;
      for (const storeName of SCOPED_STORES) {
        const store = tx.objectStore(storeName);
        const req = store.index('accountId').getAllKeys(accountId);
        req.onsuccess = () => {
          for (const k of req.result ?? []) store.delete(k);
          pendingClears -= 1;
          if (pendingClears === 0) writeAll();
        };
      }
    } else {
      writeAll();
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllTrackerData(accountId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([...SCOPED_STORES], 'readwrite');
    clearAccountRecordsInTx(tx, accountId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAccountSummaryCounts(accountId: string): Promise<{
  dailyLogs: number;
  sundayLogs: number;
  topics: number;
  journals: number;
}> {
  const db = await openDb();
  const countStore = (storeName: string) =>
    new Promise<number>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).index('accountId').count(accountId);
      req.onsuccess = () => resolve(req.result ?? 0);
      req.onerror = () => reject(req.error);
    });

  const [dailyLogs, sundayLogs, topics, journals] = await Promise.all([
    countStore(STORES.dailyLogs),
    countStore(STORES.sundayLogs),
    countStore(STORES.topics),
    countStore(STORES.journals),
  ]);
  return { dailyLogs, sundayLogs, topics, journals };
}
