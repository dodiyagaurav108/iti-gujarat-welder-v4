export type SubjectCode = 'TT' | 'ES' | 'WCS' | 'ED';

export const SUBJECT_META: Record<
  SubjectCode,
  {
    code: SubjectCode;
    nameEn: string;
    nameGu: string;
    shortName: string;
  }
> = {
  TT: {
    code: 'TT',
    nameEn: 'Trade Theory',
    nameGu: 'ટ્રેડ થીયરી',
    shortName: 'Trade Theory',
  },
  ES: {
    code: 'ES',
    nameEn: 'Employability Skills',
    nameGu: 'એમ્પ્લોયેબિલિટી સ્કિલ્સ',
    shortName: 'Employability',
  },
  WCS: {
    code: 'WCS',
    nameEn: 'Workshop Calculation & Science',
    nameGu: 'વર્કશોપ કેલ્ક્યુલેશન અને સાયન્સ',
    shortName: 'WCS',
  },
  ED: {
    code: 'ED',
    nameEn: 'Engineering Drawing',
    nameGu: 'એન્જિનિયરિંગ ડ્રોઈંગ',
    shortName: 'Eng. Drawing',
  },
};

export const SUBJECT_CODES: SubjectCode[] = ['TT', 'ES', 'WCS', 'ED'];

export const SUBJECT_QID_BOUNDS: Record<SubjectCode, { min: number; max: number }> = {
  TT: { min: 1, max: 500 },
  WCS: { min: 501, max: 520 },
  ED: { min: 521, max: 544 },
  ES: { min: 545, max: 744 },
};

export type LanguageMode = 'both' | 'gu' | 'en';
export type ExamMode = 'exam' | 'practice';
export type QuestionOrder = 'random' | 'sequential';
export type TimerMode = 'auto' | 'custom' | 'unlimited';
export type ThemeMode = 'light' | 'dark';

export type OriginalOptionId = 'A' | 'B' | 'C' | 'D';
export const ORIGINAL_OPTION_IDS: readonly OriginalOptionId[] = ['A', 'B', 'C', 'D'] as const;

export interface QuestionOption {
  id?: OriginalOptionId;
  originalIndex?: 0 | 1 | 2 | 3;
  textEn: string;
  textGu: string;
  imageKey?: string;
  isCorrect?: boolean;
}

export interface Question {
  uid: string; // `${subject}::${qid}`
  subject: SubjectCode;
  qid: string; // Original Question ID preserved verbatim
  questionEn: string;
  questionGu: string;
  options: [QuestionOption, QuestionOption, QuestionOption, QuestionOption];
  correctOptionIndex: 0 | 1 | 2 | 3;
  questionImageKey?: string;
  questionImageKeys?: string[];
  paperId?: string;
  paperTitle?: string;
  sourceFile?: string;
  importedAt: number;
}

export interface FigureAsset {
  key: string; // Normalized key / filename
  subject?: SubjectCode;
  filename: string;
  mimeType: string;
  dataUrl: string;
  updatedAt: number;
}

export interface PreviousPaperMeta {
  id: string;
  title: string;
  year?: string;
  shift?: string;
  subjects: SubjectCode[];
  questionCount: number;
  importedAt: number;
}

export interface MockPatternConfig {
  counts: Record<SubjectCode, number>;
  durationMinutes: number;
  marksPerCorrect: number;
  negativeMarking: number;
}

export const DEFAULT_MOCK_PATTERN: MockPatternConfig = {
  counts: {
    TT: 38,
    WCS: 6,
    ED: 6,
    ES: 25,
  },
  durationMinutes: 120,
  marksPerCorrect: 2,
  negativeMarking: 0,
};

export interface QidRangeSpec {
  from: number;
  to: number;
}

export interface ExamConfig {
  title: string;
  type: 'subject' | 'mock' | 'custom' | 'paper' | 'wrong' | 'daily' | 'bookmarks';
  subjects: SubjectCode[];
  questionCount: number;
  order: QuestionOrder;
  shuffleOptions: boolean;
  timerMode: TimerMode;
  durationSeconds: number; // 0 if unlimited
  languageMode: LanguageMode;
  examMode: ExamMode;
  marksPerCorrect: number;
  paperId?: string;
  removeWrongOnCorrect?: boolean;
  qidRange?: QidRangeSpec;
}

export interface ExamQuestionItem {
  uid: string;
  subject: SubjectCode;
  qid: string;
  optionOrder: [number, number, number, number]; // maps displayed index 0..3 -> original option index 0..3
  shuffledOptionIds?: OriginalOptionId[];
  selectedOriginalIndex: 0 | 1 | 2 | 3 | null;
  visited: boolean;
  markedForReview: boolean;
}

export interface ExamSession {
  id: string;
  config: ExamConfig;
  items: ExamQuestionItem[];
  currentIndex: number;
  remainingSeconds: number; // counts down if durationSeconds > 0
  elapsedSeconds: number;
  startedAt: number;
  lastSavedAt: number;
  status: 'in_progress' | 'submitted';
}

export interface SubjectPerformance {
  subject: SubjectCode;
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  unattempted: number;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
}

export interface ExamResult {
  id: string;
  sessionId?: string;
  title: string;
  type: ExamConfig['type'];
  examMode: ExamMode;
  languageMode: LanguageMode;
  completedAt: number;
  timeTakenSeconds: number;
  totalQuestions: number;
  attempted: number;
  unattempted: number;
  correct: number;
  wrong: number;
  marksPerCorrect: number;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  qidRange?: QidRangeSpec;
  traineeProfile?: StudentProfile;
  subjectPerformance: SubjectPerformance[];
  items: ExamQuestionItem[];
}

export interface WrongQuestionRecord {
  uid: string;
  subject: SubjectCode;
  qid: string;
  wrongCount: number;
  lastWrongAt: number;
  attemptsCount?: number;
  correctCount?: number;
  lastAttemptedAt?: number;
}

export interface WrongPracticeStats {
  sessionsCompleted: number;
  totalAttempts: number;
  totalCorrect: number;
  totalCleared: number;
  lastPracticedAt?: number;
}

export interface BookmarkRecord {
  uid: string;
  subject: SubjectCode;
  qid: string;
  bookmarkedAt: number;
}

export interface ReadingPosition {
  uid: string;
  subject: SubjectCode;
  qid: string;
  scope: 'ALL' | SubjectCode;
  updatedAt: number;
}

export interface ReadingProgressState {
  readUids: string[];
  lastPosition: ReadingPosition | null;
}

export interface DailyStudyDayLog {
  dateKey: string; // YYYY-MM-DD (local time)
  attemptedUids: string[];
  readUids: string[];
  updatedAt: number;
}

export interface DailyStudyState {
  targetCount: number;
  logsByDate: Record<string, DailyStudyDayLog>;
}

export interface StudentProfile {
  studentName: string;
  instituteName: string;
  enrollmentNumber?: string;
  batch: string;
  trade?: string;
}

export type QuestionErrorCategory =
  | 'Incorrect answer'
  | 'Incorrect figure'
  | 'Typing mistake'
  | 'Translation issue'
  | 'Other issue';

export interface StudentDataBackup {
  format: 'gujarat_iti_welder_student_backup';
  schemaVersion: 1;
  exportedAt: string;
  appVersionName: string;
  appVersionCode: number;
  bankVersion: string;
  data: {
    settings: AppSettings;
    results: ExamResult[];
    wrongBank: WrongQuestionRecord[];
    bookmarks: BookmarkRecord[];
    sessions: ExamSession[];
    wrongPracticeStats: WrongPracticeStats;
    readingProgress?: ReadingProgressState;
    dailyStudy?: DailyStudyState;
  };
}

export interface StudentBackupRestoreSummary {
  fileName: string;
  resultsRestored: number;
  bookmarksRestored: number;
  wrongRestored: number;
  sessionsRestored: number;
  settingsRestored: boolean;
  restoredAt: number;
}

export interface QuestionBankManifest {
  version: string;
  updatedAt: string;
  notes: string;
  expectedSourceFiles: string[];
}

export interface AppSettings {
  theme: ThemeMode;
  defaultLanguage: LanguageMode;
  gujaratiFontSize: 'normal' | 'large' | 'xlarge';
  englishFontSize: 'normal' | 'large' | 'xlarge';
  mockPattern: MockPatternConfig;
  bankVersion: string;
  studentProfile?: StudentProfile;
  dailyTargetCount?: number;
}

export const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  studentName: '',
  instituteName: '',
  enrollmentNumber: '',
  batch: '',
  trade: 'Welder',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  defaultLanguage: 'both',
  gujaratiFontSize: 'large',
  englishFontSize: 'normal',
  mockPattern: DEFAULT_MOCK_PATTERN,
  bankVersion: '2026.4.1',
  studentProfile: DEFAULT_STUDENT_PROFILE,
  dailyTargetCount: 20,
};

export type ReadModeLaunchConfig = {
  scope?: 'ALL' | SubjectCode;
  qidRange?: QidRangeSpec;
  subjects?: SubjectCode[];
  initialUid?: string;
  customUids?: string[];
  title?: string;
};

export type AppScreen =
  | { name: 'home' }
  | { name: 'read'; launch?: ReadModeLaunchConfig }
  | { name: 'search' }
  | { name: 'progress' }
  | { name: 'subject'; subject: SubjectCode }
  | { name: 'mock' }
  | { name: 'daily' }
  | { name: 'custom' }
  | { name: 'papers' }
  | { name: 'bookmarks' }
  | { name: 'wrong' }
  | { name: 'history' }
  | { name: 'settings' }
  | { name: 'exam'; sessionId: string }
  | { name: 'result'; resultId: string }
  | { name: 'review'; resultId: string; filter: 'all' | 'wrong' | 'correct' | 'unattempted' };
