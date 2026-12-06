import { formatTimeHMS } from '@/src/services/examEngine';
import type {
  ExamResult,
  StudentProfile,
  SubjectCode,
  SubjectPerformance,
} from '@/src/types/cbt';
import { SUBJECT_CODES } from '@/src/types/cbt';

export interface PdfTraineeDetails {
  name: string;
  institute: string;
  enrollmentNumber: string;
  batch: string;
  trade: string;
}

export interface PdfSubjectRow {
  code: SubjectCode;
  name: string;
  total: string;
  correct: string;
  wrong: string;
  unanswered: string;
  marks: string;
}

export interface PdfReportModel {
  trainee: PdfTraineeDetails;
  examDetails: {
    examType: string;
    examMode: string;
    subjectsLabel: string;
    qidRangeLabel: string;
    examDate: string;
    examTime: string;
    totalQuestions: string;
    timeTaken: string;
  };
  summary: {
    totalQuestions: number;
    attempted: number;
    correct: number;
    wrong: number;
    unanswered: number;
    maxMarks: number;
    obtainedMarks: number;
    percentageFormatted: string;
    attemptAccuracyFormatted: string;
  };
  subjectBreakdownAvailable: boolean;
  subjectRows: PdfSubjectRow[];
  visual: {
    marksBanner: string;
    correctPct: number;
    wrongPct: number;
    unansweredPct: number;
    correctPctLabel: string;
    wrongPctLabel: string;
    unansweredPctLabel: string;
  };
}

const PDF_SUBJECT_SHORT_LABEL: Record<SubjectCode, string> = {
  TT: 'Trade Theory',
  WCS: 'WCS',
  ED: 'ED',
  ES: 'ES',
};

const PDF_SUBJECT_FULL_LABEL: Record<SubjectCode, string> = {
  TT: 'Trade Theory',
  WCS: 'WCS',
  ED: 'Engineering Drawing',
  ES: 'Employability Skills',
};

const EXAM_TYPE_LABELS: Record<ExamResult['type'], string> = {
  mock: 'Full CBT Mock Test',
  custom: 'Custom Exam',
  subject: 'Subject Practice',
  daily: 'Daily Practice',
  paper: 'Previous Paper',
  wrong: 'Wrong Question Revision',
  bookmarks: 'Bookmark Practice',
};

function dashIfEmpty(val?: string): string {
  const trimmed = (val || '').trim();
  return trimmed ? trimmed : '—';
}

export function formatCompletedDateDDMMYYYY(timestampMs: number): string {
  const d = new Date(timestampMs);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatCompletedTime12Hr(timestampMs: number): string {
  const d = new Date(timestampMs);
  if (Number.isNaN(d.getTime())) return '—';
  const h24 = d.getHours();
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const hh = String(h12).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mi}:${ss} ${ampm}`;
}

export function resolveEffectiveProfile(
  result: ExamResult,
  overrideOrSettings?: StudentProfile
): StudentProfile {
  const source = overrideOrSettings || result.traineeProfile;
  return {
    studentName: (source?.studentName || '').trim(),
    instituteName: (source?.instituteName || '').trim(),
    enrollmentNumber: (source?.enrollmentNumber || '').trim(),
    batch: (source?.batch || '').trim(),
    trade: (source?.trade || 'Welder').trim() || 'Welder',
  };
}

function resolveActualSubjects(result: ExamResult): SubjectCode[] {
  const fromPerf = Array.isArray(result.subjectPerformance)
    ? result.subjectPerformance
        .filter((sp) => typeof sp.total === 'number' && sp.total > 0)
        .map((sp) => sp.subject)
    : [];

  if (fromPerf.length > 0) {
    return SUBJECT_CODES.filter((code) => fromPerf.includes(code));
  }

  // Fallback for historical records if subjectPerformance is absent but items exist
  if (Array.isArray(result.items) && result.items.length > 0) {
    const inItems = new Set(result.items.map((it) => it.subject));
    return SUBJECT_CODES.filter((code) => inItems.has(code));
  }

  return [];
}

function formatSubjectRow(sp: SubjectPerformance): PdfSubjectRow {
  const hasNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  const total = hasNum(sp.total) ? String(sp.total) : '—';
  const correct = hasNum(sp.correct) ? String(sp.correct) : '—';
  const wrong = hasNum(sp.wrong) ? String(sp.wrong) : '—';
  const unanswered = hasNum(sp.unattempted) ? String(sp.unattempted) : '—';
  const marks =
    hasNum(sp.obtainedMarks) && hasNum(sp.totalMarks)
      ? `${sp.obtainedMarks}/${sp.totalMarks}`
      : '—';

  return {
    code: sp.subject,
    name: PDF_SUBJECT_SHORT_LABEL[sp.subject] || sp.subject,
    total,
    correct,
    wrong,
    unanswered,
    marks,
  };
}

export function buildResultReportModel(
  result: ExamResult,
  profileOverride?: StudentProfile
): PdfReportModel {
  const effProfile = resolveEffectiveProfile(result, profileOverride);

  const actualSubjects = resolveActualSubjects(result);
  const subjectsLabel =
    actualSubjects.length > 0
      ? actualSubjects.map((code) => PDF_SUBJECT_FULL_LABEL[code]).join(', ')
      : '—';

  const totalQuestions = Math.max(0, result.totalQuestions || 0);
  const attempted = Math.max(0, result.attempted || 0);
  const correct = Math.max(0, result.correct || 0);
  const wrong = Math.max(0, result.wrong || 0);
  const unanswered = Math.max(0, result.unattempted ?? Math.max(0, totalQuestions - attempted));
  const maxMarks = Math.max(0, result.totalMarks || 0);
  const obtainedMarks = Math.max(0, result.obtainedMarks || 0);

  const pctValue = maxMarks > 0 ? (obtainedMarks / maxMarks) * 100 : 0;
  const accuracyValue = attempted > 0 ? (correct / attempted) * 100 : 0;

  const pctFormatted = `${pctValue.toFixed(2)}%`;
  const accuracyFormatted = `${accuracyValue.toFixed(2)}%`;

  const activePerfRows = Array.isArray(result.subjectPerformance)
    ? result.subjectPerformance.filter((sp) => typeof sp.total === 'number' && sp.total > 0)
    : [];

  // Keep canonical order: TT, WCS, ED, ES
  const orderedOrder: SubjectCode[] = ['TT', 'WCS', 'ED', 'ES'];
  const orderedPerfRows = [...activePerfRows].sort(
    (a, b) => orderedOrder.indexOf(a.subject) - orderedOrder.indexOf(b.subject)
  );

  const correctPct = totalQuestions > 0 ? (correct / totalQuestions) * 100 : 0;
  const wrongPct = totalQuestions > 0 ? (wrong / totalQuestions) * 100 : 0;
  const unansweredPct = totalQuestions > 0 ? (unanswered / totalQuestions) * 100 : 0;

  return {
    trainee: {
      name: dashIfEmpty(effProfile.studentName),
      institute: dashIfEmpty(effProfile.instituteName),
      enrollmentNumber: dashIfEmpty(effProfile.enrollmentNumber),
      batch: dashIfEmpty(effProfile.batch),
      trade: (effProfile.trade || 'Welder').trim() || 'Welder',
    },
    examDetails: {
      examType: EXAM_TYPE_LABELS[result.type] || result.title || 'Examination',
      examMode: result.examMode === 'practice' ? 'Practice Mode' : 'Exam Mode',
      subjectsLabel,
      qidRangeLabel: result.qidRange
        ? `${result.qidRange.from}–${result.qidRange.to}`
        : '—',
      examDate: formatCompletedDateDDMMYYYY(result.completedAt),
      examTime: formatCompletedTime12Hr(result.completedAt),
      totalQuestions: String(totalQuestions),
      timeTaken: formatTimeHMS(result.timeTakenSeconds || 0),
    },
    summary: {
      totalQuestions,
      attempted,
      correct,
      wrong,
      unanswered,
      maxMarks,
      obtainedMarks,
      percentageFormatted: pctFormatted,
      attemptAccuracyFormatted: accuracyFormatted,
    },
    subjectBreakdownAvailable: orderedPerfRows.length > 0,
    subjectRows: orderedPerfRows.map(formatSubjectRow),
    visual: {
      marksBanner: `${obtainedMarks} / ${maxMarks} Marks — ${pctFormatted}`,
      correctPct,
      wrongPct,
      unansweredPct,
      correctPctLabel: `${correctPct.toFixed(1)}%`,
      wrongPctLabel: `${wrongPct.toFixed(1)}%`,
      unansweredPctLabel: `${unansweredPct.toFixed(1)}%`,
    },
  };
}

export function sanitizeFileNamePart(raw?: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[\\/:*?"<>|\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 48);
}

export function buildPdfFileName(result: ExamResult, profileOverride?: StudentProfile): string {
  const eff = resolveEffectiveProfile(result, profileOverride);
  const safeName = sanitizeFileNamePart(eff.studentName);
  const d = new Date(result.completedAt);
  const validDate = !Number.isNaN(d.getTime()) ? d : new Date();
  const dd = String(validDate.getDate()).padStart(2, '0');
  const mm = String(validDate.getMonth() + 1).padStart(2, '0');
  const yyyy = validDate.getFullYear();
  const hh = String(validDate.getHours()).padStart(2, '0');
  const mi = String(validDate.getMinutes()).padStart(2, '0');
  const ss = String(validDate.getSeconds()).padStart(2, '0');
  const stamp = `${dd}-${mm}-${yyyy}_${hh}${mi}${ss}`;

  return safeName
    ? `Welder_CBT_Result_${safeName}_${stamp}.pdf`
    : `Welder_CBT_Result_${stamp}.pdf`;
}
