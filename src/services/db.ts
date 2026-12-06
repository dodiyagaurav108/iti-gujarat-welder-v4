import { BUNDLED_BANK_MANIFEST } from '@/src/data/questionBank';
import {
  filterQuestionsByQidRange,
  isQuestionEligibleForExam,
} from '@/src/services/examEngine';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STUDENT_PROFILE,
  type AppSettings,
  type BookmarkRecord,
  type DailyStudyDayLog,
  type DailyStudyState,
  type ExamResult,
  type ExamSession,
  type FigureAsset,
  type PreviousPaperMeta,
  type QidRangeSpec,
  type Question,
  type ReadingPosition,
  type ReadingProgressState,
  type SubjectCode,
  type WrongPracticeStats,
  type WrongQuestionRecord,
} from '@/src/types/cbt';

const DB_NAME = 'gujarat_iti_welder_cbt_db';
const DB_VERSION = 3;

const STORES = {
  QUESTIONS: 'questions',
  FIGURES: 'figures',
  SESSIONS: 'sessions',
  RESULTS: 'results',
  WRONG_BANK: 'wrongBank',
  BOOKMARKS: 'bookmarks',
  PAPERS: 'papers',
  META: 'meta',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      const oldVersion = event.oldVersion || 0;

      if (!db.objectStoreNames.contains(STORES.QUESTIONS)) {
        const qStore = db.createObjectStore(STORES.QUESTIONS, { keyPath: 'uid' });
        qStore.createIndex('subject', 'subject', { unique: false });
        qStore.createIndex('paperId', 'paperId', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.FIGURES)) {
        db.createObjectStore(STORES.FIGURES, { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
        db.createObjectStore(STORES.SESSIONS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.RESULTS)) {
        const rStore = db.createObjectStore(STORES.RESULTS, { keyPath: 'id' });
        rStore.createIndex('completedAt', 'completedAt', { unique: false });
        rStore.createIndex('sessionId', 'sessionId', { unique: false });
      } else if (oldVersion < 3 && tx) {
        const rStore = tx.objectStore(STORES.RESULTS);
        if (!rStore.indexNames.contains('sessionId')) {
          rStore.createIndex('sessionId', 'sessionId', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(STORES.WRONG_BANK)) {
        const wStore = db.createObjectStore(STORES.WRONG_BANK, { keyPath: 'uid' });
        wStore.createIndex('subject', 'subject', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.BOOKMARKS)) {
        const bStore = db.createObjectStore(STORES.BOOKMARKS, { keyPath: 'uid' });
        bStore.createIndex('subject', 'subject', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.PAPERS)) {
        db.createObjectStore(STORES.PAPERS, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function getMetaValue<T>(key: string): Promise<T | undefined> {
  const db = await openDB();
  const tx = db.transaction([STORES.META], 'readonly');
  const rec = await reqToPromise<{ key: string; value: T } | undefined>(
    tx.objectStore(STORES.META).get(key)
  );
  return rec?.value;
}

export async function setMetaValue<T>(key: string, value: T): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.META], 'readwrite');
  tx.objectStore(STORES.META).put({ key, value });
  await txDone(tx);
}

export async function initializeDatabase(): Promise<void> {
  await openDB();
  const settings = await getSettings();
  if (!settings.bankVersion) {
    await saveSettings({ ...settings, bankVersion: BUNDLED_BANK_MANIFEST.version });
  }
}

export async function getSettings(): Promise<AppSettings> {
  const db = await openDB();
  const tx = db.transaction([STORES.META], 'readonly');
  const record = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    tx.objectStore(STORES.META).get('settings')
  );
  if (!record?.value) {
    return {
      ...DEFAULT_SETTINGS,
      studentProfile: { ...DEFAULT_STUDENT_PROFILE },
    };
  }
  return {
    ...DEFAULT_SETTINGS,
    ...record.value,
    studentProfile: {
      ...DEFAULT_STUDENT_PROFILE,
      ...(record.value.studentProfile || {}),
    },
    dailyTargetCount:
      typeof record.value.dailyTargetCount === 'number' && record.value.dailyTargetCount > 0
        ? record.value.dailyTargetCount
        : DEFAULT_SETTINGS.dailyTargetCount,
    mockPattern: {
      ...DEFAULT_SETTINGS.mockPattern,
      ...(record.value.mockPattern || {}),
      counts: {
        ...DEFAULT_SETTINGS.mockPattern.counts,
        ...(record.value.mockPattern?.counts || {}),
      },
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.META], 'readwrite');
  tx.objectStore(STORES.META).put({ key: 'settings', value: settings });
  await txDone(tx);
}

export async function getSubjectCounts(): Promise<Record<SubjectCode | 'total', number>> {
  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readonly');
  const store = tx.objectStore(STORES.QUESTIONS);
  const index = store.index('subject');

  const [tt, es, wcs, ed] = await Promise.all([
    reqToPromise(index.count('TT')),
    reqToPromise(index.count('ES')),
    reqToPromise(index.count('WCS')),
    reqToPromise(index.count('ED')),
  ]);

  return {
    TT: tt,
    ES: es,
    WCS: wcs,
    ED: ed,
    total: tt + es + wcs + ed,
  };
}

export async function getEligibleSubjectCounts(): Promise<Record<SubjectCode | 'total', number>> {
  const all = await getAllQuestions();
  const counts: Record<SubjectCode | 'total', number> = {
    TT: 0,
    ES: 0,
    WCS: 0,
    ED: 0,
    total: 0,
  };
  for (const q of all) {
    if (!isQuestionEligibleForExam(q)) continue;
    counts[q.subject] = (counts[q.subject] || 0) + 1;
    counts.total += 1;
  }
  return counts;
}

export async function getAllQuestions(): Promise<Question[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readonly');
  return reqToPromise(tx.objectStore(STORES.QUESTIONS).getAll());
}

export async function getQuestionsBySubjects(subjects: SubjectCode[]): Promise<Question[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readonly');
  const index = tx.objectStore(STORES.QUESTIONS).index('subject');
  const arrays = await Promise.all(
    subjects.map((subj) => reqToPromise<Question[]>(index.getAll(subj)))
  );
  return arrays.flat();
}

export async function getQuestionsByQidRange(
  subjects: SubjectCode[],
  range: QidRangeSpec
): Promise<Question[]> {
  const subjPool = await getQuestionsBySubjects(subjects);
  return filterQuestionsByQidRange(subjPool, range);
}

export async function getQuestionsByPaper(paperId: string): Promise<Question[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readonly');
  const index = tx.objectStore(STORES.QUESTIONS).index('paperId');
  return reqToPromise(index.getAll(paperId));
}

export async function getQuestionsByUids(uids: string[]): Promise<Question[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readonly');
  const store = tx.objectStore(STORES.QUESTIONS);
  const results = await Promise.all(
    uids.map((uid) => reqToPromise<Question | undefined>(store.get(uid)))
  );
  return results.filter((q): q is Question => Boolean(q));
}

export async function upsertQuestions(
  incoming: Question[],
  overwriteDuplicates = false
): Promise<{ imported: number; updated: number; duplicate: number }> {
  if (incoming.length === 0) {
    return { imported: 0, updated: 0, duplicate: 0 };
  }

  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readwrite');
  const store = tx.objectStore(STORES.QUESTIONS);

  let imported = 0;
  let updated = 0;
  let duplicate = 0;

  if (overwriteDuplicates) {
    const existingAll = await reqToPromise<Question[]>(store.getAll());
    const existingMap = new Map(existingAll.map((q) => [q.uid, q]));
    for (const q of incoming) {
      const existing = existingMap.get(q.uid);
      if (existing) {
        const mergedImageKeys = Array.from(
          new Set([
            ...(Array.isArray(q.questionImageKeys) ? q.questionImageKeys : []),
            ...(q.questionImageKey ? [q.questionImageKey] : []),
            ...(Array.isArray(existing.questionImageKeys) ? existing.questionImageKeys : []),
            ...(existing.questionImageKey ? [existing.questionImageKey] : []),
          ])
        );
        const merged: Question = {
          ...q,
          questionImageKey: q.questionImageKey || existing.questionImageKey,
          questionImageKeys: mergedImageKeys.length > 0 ? mergedImageKeys : undefined,
          options: q.options.map((opt, idx) => ({
            ...opt,
            imageKey: opt.imageKey || existing.options[idx]?.imageKey,
          })) as Question['options'],
        };
        store.put(merged);
        existingMap.set(q.uid, merged);
        updated++;
      } else {
        store.put(q);
        existingMap.set(q.uid, q);
        imported++;
      }
    }
  } else {
    const existingKeys = new Set(
      (await reqToPromise<IDBValidKey[]>(store.getAllKeys())).map((k) => String(k))
    );
    for (const q of incoming) {
      if (existingKeys.has(q.uid)) {
        duplicate++;
      } else {
        store.put(q);
        existingKeys.add(q.uid);
        imported++;
      }
    }
  }

  await txDone(tx);
  return { imported, updated, duplicate };
}

export async function updateQuestionsBatch(questions: Question[]): Promise<void> {
  if (questions.length === 0) return;
  const db = await openDB();
  const tx = db.transaction([STORES.QUESTIONS], 'readwrite');
  const store = tx.objectStore(STORES.QUESTIONS);
  for (const q of questions) {
    store.put(q);
  }
  await txDone(tx);
}

export async function upsertFigures(figures: FigureAsset[]): Promise<number> {
  if (figures.length === 0) return 0;
  const db = await openDB();
  const tx = db.transaction([STORES.FIGURES], 'readwrite');
  const store = tx.objectStore(STORES.FIGURES);
  for (const fig of figures) {
    store.put(fig);
  }
  await txDone(tx);
  return figures.length;
}

export async function getFigure(key: string): Promise<FigureAsset | undefined> {
  const db = await openDB();
  const tx = db.transaction([STORES.FIGURES], 'readonly');
  return reqToPromise(tx.objectStore(STORES.FIGURES).get(key));
}

export async function getAllFigures(): Promise<FigureAsset[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.FIGURES], 'readonly');
  return reqToPromise(tx.objectStore(STORES.FIGURES).getAll());
}

export async function getFiguresCount(): Promise<number> {
  const db = await openDB();
  const tx = db.transaction([STORES.FIGURES], 'readonly');
  return reqToPromise(tx.objectStore(STORES.FIGURES).count());
}

export async function upsertPreviousPaper(paper: PreviousPaperMeta): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.PAPERS], 'readwrite');
  tx.objectStore(STORES.PAPERS).put(paper);
  await txDone(tx);
}

export async function getPreviousPapers(): Promise<PreviousPaperMeta[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.PAPERS], 'readonly');
  const all = await reqToPromise<PreviousPaperMeta[]>(tx.objectStore(STORES.PAPERS).getAll());
  return all.sort((a, b) => b.importedAt - a.importedAt);
}

export async function saveExamSession(session: ExamSession): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.SESSIONS], 'readwrite');
  tx.objectStore(STORES.SESSIONS).put(session);
  await txDone(tx);
}

export async function getExamSession(id: string): Promise<ExamSession | undefined> {
  const db = await openDB();
  const tx = db.transaction([STORES.SESSIONS], 'readonly');
  return reqToPromise(tx.objectStore(STORES.SESSIONS).get(id));
}

export async function getActiveExamSession(): Promise<ExamSession | undefined> {
  const db = await openDB();
  const tx = db.transaction([STORES.SESSIONS], 'readonly');
  const all = await reqToPromise<ExamSession[]>(tx.objectStore(STORES.SESSIONS).getAll());
  const active = all.filter((s) => s.status === 'in_progress');
  active.sort((a, b) => b.lastSavedAt - a.lastSavedAt);
  return active[0];
}

export async function deleteExamSession(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.SESSIONS], 'readwrite');
  tx.objectStore(STORES.SESSIONS).delete(id);
  await txDone(tx);
}

export async function saveExamResult(result: ExamResult): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.RESULTS], 'readwrite');
  tx.objectStore(STORES.RESULTS).put(result);
  await txDone(tx);
}

/**
 * Atomically saves the completed exam result (preventing duplicates by sessionId)
 * and removes the in-progress session in one IndexedDB transaction.
 */
export async function commitSubmittedExamSession(
  sessionId: string,
  result: ExamResult
): Promise<ExamResult> {
  const db = await openDB();
  const tx = db.transaction([STORES.RESULTS, STORES.SESSIONS], 'readwrite');
  const rStore = tx.objectStore(STORES.RESULTS);
  const sStore = tx.objectStore(STORES.SESSIONS);

  let existingBySession: ExamResult | undefined;
  if (rStore.indexNames.contains('sessionId')) {
    existingBySession = await reqToPromise<ExamResult | undefined>(
      rStore.index('sessionId').get(sessionId)
    );
  } else {
    const allResults = await reqToPromise<ExamResult[]>(rStore.getAll());
    existingBySession = allResults.find((r) => r.sessionId === sessionId);
  }

  let savedResult = result;
  if (existingBySession) {
    savedResult = existingBySession;
  } else {
    rStore.put({ ...result, sessionId });
  }

  sStore.delete(sessionId);
  await txDone(tx);
  return savedResult;
}

export async function getExamResults(): Promise<ExamResult[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.RESULTS], 'readonly');
  const all = await reqToPromise<ExamResult[]>(tx.objectStore(STORES.RESULTS).getAll());
  return all.sort((a, b) => b.completedAt - a.completedAt);
}

export async function getExamResultById(id: string): Promise<ExamResult | undefined> {
  const db = await openDB();
  const tx = db.transaction([STORES.RESULTS], 'readonly');
  return reqToPromise(tx.objectStore(STORES.RESULTS).get(id));
}

export async function deleteExamResult(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.RESULTS], 'readwrite');
  tx.objectStore(STORES.RESULTS).delete(id);
  await txDone(tx);
}

export async function clearExamResults(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.RESULTS], 'readwrite');
  tx.objectStore(STORES.RESULTS).clear();
  await txDone(tx);
}

export async function recordWrongQuestions(
  wrongItems: Array<{ uid: string; subject: SubjectCode; qid: string }>
): Promise<void> {
  if (wrongItems.length === 0) return;
  const db = await openDB();
  const tx = db.transaction([STORES.WRONG_BANK], 'readwrite');
  const store = tx.objectStore(STORES.WRONG_BANK);
  const now = Date.now();

  for (const item of wrongItems) {
    const existing = await reqToPromise<WrongQuestionRecord | undefined>(store.get(item.uid));
    store.put({
      uid: item.uid,
      subject: item.subject,
      qid: item.qid,
      wrongCount: (existing?.wrongCount || 0) + 1,
      lastWrongAt: now,
      attemptsCount: (existing?.attemptsCount || existing?.wrongCount || 0) + 1,
      correctCount: existing?.correctCount || 0,
      lastAttemptedAt: now,
    });
  }

  await txDone(tx);
}

export async function recordWrongPracticeProgress(
  correctUids: string[],
  removeOnCorrect: boolean
): Promise<WrongPracticeStats> {
  const db = await openDB();
  const now = Date.now();
  let clearedCount = 0;

  if (correctUids.length > 0) {
    const tx = db.transaction([STORES.WRONG_BANK], 'readwrite');
    const store = tx.objectStore(STORES.WRONG_BANK);
    for (const uid of correctUids) {
      const existing = await reqToPromise<WrongQuestionRecord | undefined>(store.get(uid));
      if (!existing) continue;
      if (removeOnCorrect) {
        store.delete(uid);
        clearedCount++;
      } else {
        store.put({
          ...existing,
          attemptsCount: (existing.attemptsCount || existing.wrongCount || 0) + 1,
          correctCount: (existing.correctCount || 0) + 1,
          lastAttemptedAt: now,
        });
      }
    }
    await txDone(tx);
  }

  const prev = (await getMetaValue<WrongPracticeStats>('wrongPracticeStats')) || {
    sessionsCompleted: 0,
    totalAttempts: 0,
    totalCorrect: 0,
    totalCleared: 0,
  };
  const next: WrongPracticeStats = {
    sessionsCompleted: prev.sessionsCompleted + 1,
    totalAttempts: prev.totalAttempts + correctUids.length,
    totalCorrect: prev.totalCorrect + correctUids.length,
    totalCleared: prev.totalCleared + clearedCount,
    lastPracticedAt: now,
  };
  await setMetaValue('wrongPracticeStats', next);
  return next;
}

export async function recordWrongPracticeAttemptStats(
  attemptedCount: number,
  correctCount: number,
  clearedCount: number
): Promise<WrongPracticeStats> {
  const prev = (await getMetaValue<WrongPracticeStats>('wrongPracticeStats')) || {
    sessionsCompleted: 0,
    totalAttempts: 0,
    totalCorrect: 0,
    totalCleared: 0,
  };
  const next: WrongPracticeStats = {
    sessionsCompleted: prev.sessionsCompleted + 1,
    totalAttempts: prev.totalAttempts + attemptedCount,
    totalCorrect: prev.totalCorrect + correctCount,
    totalCleared: prev.totalCleared + clearedCount,
    lastPracticedAt: Date.now(),
  };
  await setMetaValue('wrongPracticeStats', next);
  return next;
}

export async function getWrongPracticeStats(): Promise<WrongPracticeStats> {
  return (
    (await getMetaValue<WrongPracticeStats>('wrongPracticeStats')) || {
      sessionsCompleted: 0,
      totalAttempts: 0,
      totalCorrect: 0,
      totalCleared: 0,
    }
  );
}

export async function removeWrongQuestion(uid: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.WRONG_BANK], 'readwrite');
  tx.objectStore(STORES.WRONG_BANK).delete(uid);
  await txDone(tx);
}

export async function getWrongQuestions(): Promise<WrongQuestionRecord[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.WRONG_BANK], 'readonly');
  const all = await reqToPromise<WrongQuestionRecord[]>(
    tx.objectStore(STORES.WRONG_BANK).getAll()
  );
  return all.sort((a, b) => b.lastWrongAt - a.lastWrongAt);
}

export async function clearWrongBank(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.WRONG_BANK], 'readwrite');
  tx.objectStore(STORES.WRONG_BANK).clear();
  await txDone(tx);
}

export async function getBookmarkedQuestions(): Promise<BookmarkRecord[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.BOOKMARKS], 'readonly');
  const all = await reqToPromise<BookmarkRecord[]>(
    tx.objectStore(STORES.BOOKMARKS).getAll()
  );
  return all.sort((a, b) => b.bookmarkedAt - a.bookmarkedAt);
}

export async function toggleBookmarkQuestion(item: {
  uid: string;
  subject: SubjectCode;
  qid: string;
}): Promise<boolean> {
  const db = await openDB();
  const tx = db.transaction([STORES.BOOKMARKS], 'readwrite');
  const store = tx.objectStore(STORES.BOOKMARKS);
  const existing = await reqToPromise<BookmarkRecord | undefined>(store.get(item.uid));
  let isBookmarked = false;
  if (existing) {
    store.delete(item.uid);
    isBookmarked = false;
  } else {
    store.put({
      uid: item.uid,
      subject: item.subject,
      qid: item.qid,
      bookmarkedAt: Date.now(),
    });
    isBookmarked = true;
  }
  await txDone(tx);
  return isBookmarked;
}

export async function removeBookmarkQuestion(uid: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.BOOKMARKS], 'readwrite');
  tx.objectStore(STORES.BOOKMARKS).delete(uid);
  await txDone(tx);
}

export async function clearBookmarks(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.BOOKMARKS], 'readwrite');
  tx.objectStore(STORES.BOOKMARKS).clear();
  await txDone(tx);
}

export async function getAllExamSessions(): Promise<ExamSession[]> {
  const db = await openDB();
  const tx = db.transaction([STORES.SESSIONS], 'readonly');
  return reqToPromise<ExamSession[]>(tx.objectStore(STORES.SESSIONS).getAll());
}

// --- Read Mode Progress & Last Position ---

const DEFAULT_READING_PROGRESS: ReadingProgressState = {
  readUids: [],
  lastPosition: null,
};

export async function getReadingProgress(): Promise<ReadingProgressState> {
  const saved = await getMetaValue<ReadingProgressState>('readingProgress');
  if (!saved) return { ...DEFAULT_READING_PROGRESS, readUids: [], lastPosition: null };
  return {
    readUids: Array.isArray(saved.readUids) ? Array.from(new Set(saved.readUids)) : [],
    lastPosition: saved.lastPosition || null,
  };
}

export async function recordQuestionRead(
  uid: string,
  position?: ReadingPosition
): Promise<ReadingProgressState> {
  const db = await openDB();
  const tx = db.transaction([STORES.META], 'readwrite');
  const store = tx.objectStore(STORES.META);
  const rec = await reqToPromise<{ key: string; value: ReadingProgressState } | undefined>(
    store.get('readingProgress')
  );
  const prev = rec?.value || DEFAULT_READING_PROGRESS;
  const uidSet = new Set(Array.isArray(prev.readUids) ? prev.readUids : []);
  uidSet.add(uid);

  const next: ReadingProgressState = {
    readUids: Array.from(uidSet),
    lastPosition: position ?? prev.lastPosition ?? null,
  };
  store.put({ key: 'readingProgress', value: next });
  await txDone(tx);
  return next;
}

export async function clearReadingProgress(): Promise<void> {
  await setMetaValue<ReadingProgressState>('readingProgress', {
    readUids: [],
    lastPosition: null,
  });
}

// --- Daily Study Target & Unique Daily Completion Log ---

const DEFAULT_DAILY_STUDY_STATE: DailyStudyState = {
  targetCount: 20,
  logsByDate: {},
};

export async function getDailyStudyState(): Promise<DailyStudyState> {
  const saved = await getMetaValue<DailyStudyState>('dailyStudyState');
  if (!saved) {
    return { targetCount: DEFAULT_SETTINGS.dailyTargetCount || 20, logsByDate: {} };
  }
  return {
    targetCount:
      typeof saved.targetCount === 'number' && saved.targetCount > 0 ? saved.targetCount : 20,
    logsByDate: saved.logsByDate && typeof saved.logsByDate === 'object' ? saved.logsByDate : {},
  };
}

export async function saveDailyStudyTarget(targetCount: number): Promise<DailyStudyState> {
  const db = await openDB();
  const tx = db.transaction([STORES.META, STORES.QUESTIONS], 'readwrite');
  const store = tx.objectStore(STORES.META);
  const qStore = tx.objectStore(STORES.QUESTIONS);
  const [rec, totalQuestions] = await Promise.all([
    reqToPromise<{ key: string; value: DailyStudyState } | undefined>(store.get('dailyStudyState')),
    reqToPromise<number>(qStore.count()),
  ]);
  const maxTarget = totalQuestions > 0 ? totalQuestions : 699;
  const cleanTarget = Math.max(1, Math.min(maxTarget, Math.round(targetCount)));
  const prev = rec?.value || DEFAULT_DAILY_STUDY_STATE;
  const next: DailyStudyState = {
    ...prev,
    targetCount: cleanTarget,
  };
  store.put({ key: 'dailyStudyState', value: next });
  await txDone(tx);
  return next;
}

export async function recordDailyStudyActivity(params: {
  attemptedUids?: string[];
  readUids?: string[];
  dateKey?: string;
}): Promise<DailyStudyState> {
  const dateKey = params.dateKey || getLocalDateKey();
  const db = await openDB();
  const tx = db.transaction([STORES.META], 'readwrite');
  const store = tx.objectStore(STORES.META);
  const rec = await reqToPromise<{ key: string; value: DailyStudyState } | undefined>(
    store.get('dailyStudyState')
  );
  const prev = rec?.value || DEFAULT_DAILY_STUDY_STATE;
  const existingLog: DailyStudyDayLog = prev.logsByDate?.[dateKey] || {
    dateKey,
    attemptedUids: [],
    readUids: [],
    updatedAt: Date.now(),
  };

  const attSet = new Set(existingLog.attemptedUids || []);
  for (const u of params.attemptedUids || []) attSet.add(u);

  const readSet = new Set(existingLog.readUids || []);
  for (const u of params.readUids || []) readSet.add(u);

  // Retain last 60 days to keep IndexedDB metadata lightweight
  const nextLogs: Record<string, DailyStudyDayLog> = {
    ...(prev.logsByDate || {}),
    [dateKey]: {
      dateKey,
      attemptedUids: Array.from(attSet),
      readUids: Array.from(readSet),
      updatedAt: Date.now(),
    },
  };
  const keys = Object.keys(nextLogs).sort();
  if (keys.length > 60) {
    for (const oldKey of keys.slice(0, keys.length - 60)) {
      delete nextLogs[oldKey];
    }
  }

  const next: DailyStudyState = {
    targetCount: prev.targetCount || 20,
    logsByDate: nextLogs,
  };
  store.put({ key: 'dailyStudyState', value: next });
  await txDone(tx);
  return next;
}

/**
 * Replaces ONLY the read-only bundled bank stores (questions, figures, papers)
 * during first hydration or APK version upgrades, strictly preserving student
 * results, bookmarks, wrong-answer records, active sessions, reading progress,
 * daily study logs, and preferences.
 */
export async function replaceBundledQuestionBank(payload: {
  questions: Question[];
  figures: FigureAsset[];
  papers: PreviousPaperMeta[];
}): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    [STORES.QUESTIONS, STORES.FIGURES, STORES.PAPERS],
    'readwrite'
  );
  const qStore = tx.objectStore(STORES.QUESTIONS);
  const fStore = tx.objectStore(STORES.FIGURES);
  const pStore = tx.objectStore(STORES.PAPERS);

  qStore.clear();
  for (const q of payload.questions) {
    qStore.put(q);
  }

  fStore.clear();
  for (const fig of payload.figures) {
    fStore.put(fig);
  }

  pStore.clear();
  for (const paper of payload.papers) {
    pStore.put(paper);
  }

  await txDone(tx);
}

/**
 * Atomically merges/restores local student data (results, bookmarks, wrongBank,
 * active sessions, settings, wrongPracticeStats, readingProgress, dailyStudy)
 * without touching the bundled questions, figures, or answer keys.
 */
export async function restoreStudentSnapshot(payload: {
  results: ExamResult[];
  wrongBank: WrongQuestionRecord[];
  bookmarks: BookmarkRecord[];
  sessions: ExamSession[];
  settings?: AppSettings;
  wrongPracticeStats?: WrongPracticeStats;
  readingProgress?: ReadingProgressState;
  dailyStudy?: DailyStudyState;
}): Promise<{
  resultsRestored: number;
  bookmarksRestored: number;
  wrongRestored: number;
  sessionsRestored: number;
  settingsRestored: boolean;
}> {
  const db = await openDB();
  const tx = db.transaction(
    [STORES.RESULTS, STORES.WRONG_BANK, STORES.BOOKMARKS, STORES.SESSIONS, STORES.META],
    'readwrite'
  );

  const rStore = tx.objectStore(STORES.RESULTS);
  for (const r of payload.results) {
    rStore.put(r);
  }

  const bStore = tx.objectStore(STORES.BOOKMARKS);
  for (const b of payload.bookmarks) {
    bStore.put(b);
  }

  const wStore = tx.objectStore(STORES.WRONG_BANK);
  for (const w of payload.wrongBank) {
    wStore.put(w);
  }

  const sStore = tx.objectStore(STORES.SESSIONS);
  for (const s of payload.sessions) {
    sStore.put(s);
  }

  const metaStore = tx.objectStore(STORES.META);
  let settingsRestored = false;
  if (payload.settings) {
    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...payload.settings,
      studentProfile: {
        ...DEFAULT_STUDENT_PROFILE,
        ...(payload.settings.studentProfile || {}),
      },
      mockPattern: {
        ...DEFAULT_SETTINGS.mockPattern,
        ...(payload.settings.mockPattern || {}),
        counts: {
          ...DEFAULT_SETTINGS.mockPattern.counts,
          ...(payload.settings.mockPattern?.counts || {}),
        },
      },
      bankVersion: BUNDLED_BANK_MANIFEST.version,
    };
    metaStore.put({ key: 'settings', value: mergedSettings });
    settingsRestored = true;
  }

  if (payload.wrongPracticeStats) {
    metaStore.put({ key: 'wrongPracticeStats', value: payload.wrongPracticeStats });
  }

  if (payload.readingProgress) {
    const existingRead = await reqToPromise<{ key: string; value: ReadingProgressState } | undefined>(
      metaStore.get('readingProgress')
    );
    const mergedUids = Array.from(
      new Set([
        ...(existingRead?.value?.readUids || []),
        ...(payload.readingProgress.readUids || []),
      ])
    );
    metaStore.put({
      key: 'readingProgress',
      value: {
        readUids: mergedUids,
        lastPosition: payload.readingProgress.lastPosition || existingRead?.value?.lastPosition || null,
      },
    });
  }

  if (payload.dailyStudy) {
    const existingDaily = await reqToPromise<{ key: string; value: DailyStudyState } | undefined>(
      metaStore.get('dailyStudyState')
    );
    const mergedLogs: Record<string, DailyStudyDayLog> = {
      ...(existingDaily?.value?.logsByDate || {}),
    };
    for (const [dk, log] of Object.entries(payload.dailyStudy.logsByDate || {})) {
      const cur = mergedLogs[dk];
      if (!cur) {
        mergedLogs[dk] = log;
      } else {
        mergedLogs[dk] = {
          dateKey: dk,
          attemptedUids: Array.from(new Set([...(cur.attemptedUids || []), ...(log.attemptedUids || [])])),
          readUids: Array.from(new Set([...(cur.readUids || []), ...(log.readUids || [])])),
          updatedAt: Math.max(cur.updatedAt || 0, log.updatedAt || 0),
        };
      }
    }
    metaStore.put({
      key: 'dailyStudyState',
      value: {
        targetCount: payload.dailyStudy.targetCount || existingDaily?.value?.targetCount || 20,
        logsByDate: mergedLogs,
      },
    });
  }

  await txDone(tx);
  return {
    resultsRestored: payload.results.length,
    bookmarksRestored: payload.bookmarks.length,
    wrongRestored: payload.wrongBank.length,
    sessionsRestored: payload.sessions.length,
    settingsRestored,
  };
}
