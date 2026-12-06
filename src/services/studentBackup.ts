import { APP_INFO } from '@/src/config/appInfo';
import { BUNDLED_BANK_MANIFEST } from '@/src/data/questionBank';
import {
  getAllExamSessions,
  getBookmarkedQuestions,
  getDailyStudyState,
  getExamResults,
  getReadingProgress,
  getSettings,
  getWrongPracticeStats,
  getWrongQuestions,
  restoreStudentSnapshot,
} from '@/src/services/db';
import type {
  AppSettings,
  BookmarkRecord,
  DailyStudyState,
  ExamResult,
  ExamSession,
  ReadingProgressState,
  StudentBackupRestoreSummary,
  StudentDataBackup,
  SubjectCode,
  WrongPracticeStats,
  WrongQuestionRecord,
} from '@/src/types/cbt';
import { SUBJECT_CODES } from '@/src/types/cbt';

const BACKUP_FORMAT = 'gujarat_iti_welder_student_backup' as const;

function isValidSubject(s: unknown): s is SubjectCode {
  return typeof s === 'string' && (SUBJECT_CODES as string[]).includes(s);
}

export async function createStudentBackupPayload(): Promise<StudentDataBackup> {
  const [
    settings,
    results,
    wrongBank,
    bookmarks,
    sessions,
    wrongPracticeStats,
    readingProgress,
    dailyStudy,
  ] = await Promise.all([
    getSettings(),
    getExamResults(),
    getWrongQuestions(),
    getBookmarkedQuestions(),
    getAllExamSessions(),
    getWrongPracticeStats(),
    getReadingProgress(),
    getDailyStudyState(),
  ]);

  return {
    format: BACKUP_FORMAT,
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appVersionName: APP_INFO.versionName,
    appVersionCode: APP_INFO.versionCode,
    bankVersion: BUNDLED_BANK_MANIFEST.version,
    data: {
      settings,
      results,
      wrongBank,
      bookmarks,
      sessions,
      wrongPracticeStats,
      readingProgress,
      dailyStudy,
    },
  };
}

export function parseAndValidateStudentBackup(rawText: string): StudentDataBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid student backup file structure.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.format !== BACKUP_FORMAT || obj.schemaVersion !== 1) {
    throw new Error(
      'Unsupported file. Only Gujarat ITI Welder Student Data Backup (.json) files can be restored here.'
    );
  }

  if (!obj.data || typeof obj.data !== 'object') {
    throw new Error('Backup file is missing student data payload.');
  }

  const data = obj.data as Record<string, unknown>;

  const results: ExamResult[] = Array.isArray(data.results)
    ? data.results.filter(
        (r): r is ExamResult =>
          Boolean(r) &&
          typeof r === 'object' &&
          typeof (r as ExamResult).id === 'string' &&
          typeof (r as ExamResult).totalQuestions === 'number' &&
          Array.isArray((r as ExamResult).items)
      )
    : [];

  const wrongBank: WrongQuestionRecord[] = Array.isArray(data.wrongBank)
    ? data.wrongBank.filter(
        (w): w is WrongQuestionRecord =>
          Boolean(w) &&
          typeof w === 'object' &&
          typeof (w as WrongQuestionRecord).uid === 'string' &&
          isValidSubject((w as WrongQuestionRecord).subject) &&
          typeof (w as WrongQuestionRecord).qid === 'string'
      )
    : [];

  const bookmarks: BookmarkRecord[] = Array.isArray(data.bookmarks)
    ? data.bookmarks.filter(
        (b): b is BookmarkRecord =>
          Boolean(b) &&
          typeof b === 'object' &&
          typeof (b as BookmarkRecord).uid === 'string' &&
          isValidSubject((b as BookmarkRecord).subject) &&
          typeof (b as BookmarkRecord).qid === 'string'
      )
    : [];

  const sessions: ExamSession[] = Array.isArray(data.sessions)
    ? data.sessions.filter(
        (s): s is ExamSession =>
          Boolean(s) &&
          typeof s === 'object' &&
          typeof (s as ExamSession).id === 'string' &&
          Boolean((s as ExamSession).config) &&
          Array.isArray((s as ExamSession).items)
      )
    : [];

  const settings =
    data.settings && typeof data.settings === 'object'
      ? (data.settings as AppSettings)
      : undefined;

  const wrongPracticeStats =
    data.wrongPracticeStats && typeof data.wrongPracticeStats === 'object'
      ? (data.wrongPracticeStats as WrongPracticeStats)
      : undefined;

  const readingProgress =
    data.readingProgress && typeof data.readingProgress === 'object'
      ? (data.readingProgress as ReadingProgressState)
      : undefined;

  const dailyStudy =
    data.dailyStudy && typeof data.dailyStudy === 'object'
      ? (data.dailyStudy as DailyStudyState)
      : undefined;

  return {
    format: BACKUP_FORMAT,
    schemaVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    appVersionName: typeof obj.appVersionName === 'string' ? obj.appVersionName : APP_INFO.versionName,
    appVersionCode: typeof obj.appVersionCode === 'number' ? obj.appVersionCode : APP_INFO.versionCode,
    bankVersion: typeof obj.bankVersion === 'string' ? obj.bankVersion : BUNDLED_BANK_MANIFEST.version,
    data: {
      settings: settings as AppSettings,
      results,
      wrongBank,
      bookmarks,
      sessions,
      wrongPracticeStats: wrongPracticeStats as WrongPracticeStats,
      ...(readingProgress ? { readingProgress } : {}),
      ...(dailyStudy ? { dailyStudy } : {}),
    },
  };
}

export async function restoreStudentBackupFromText(
  fileName: string,
  rawText: string
): Promise<StudentBackupRestoreSummary> {
  const backup = parseAndValidateStudentBackup(rawText);
  const res = await restoreStudentSnapshot({
    results: backup.data.results,
    wrongBank: backup.data.wrongBank,
    bookmarks: backup.data.bookmarks,
    sessions: backup.data.sessions,
    settings: backup.data.settings,
    wrongPracticeStats: backup.data.wrongPracticeStats,
    readingProgress: backup.data.readingProgress,
    dailyStudy: backup.data.dailyStudy,
  });

  return {
    fileName,
    ...res,
    restoredAt: Date.now(),
  };
}

export async function restoreStudentBackupFile(
  file: File
): Promise<StudentBackupRestoreSummary> {
  const text = await file.text();
  return restoreStudentBackupFromText(file.name, text);
}
