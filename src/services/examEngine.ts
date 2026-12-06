import { getQuestionFigureKeys, WCS_ED_FIGURE_REQUIRED_SET } from '@/src/data/questionBank';
import type {
  ExamConfig,
  ExamQuestionItem,
  ExamResult,
  ExamSession,
  MockPatternConfig,
  OriginalOptionId,
  QidRangeSpec,
  Question,
  SubjectCode,
  SubjectPerformance,
} from '@/src/types/cbt';
import { ORIGINAL_OPTION_IDS, SUBJECT_CODES } from '@/src/types/cbt';

export function isQuestionEligibleForExam(q: Question): boolean {
  // TT QID 489 requires its figure (/figures/tt/489.png); re-enabled once verified figure is present
  if (q.subject === 'TT' && q.qid === '489' && getQuestionFigureKeys(q).length === 0) {
    return false;
  }
  // Figure-dependent WCS/ED questions stay in the master bank and become exam-eligible once figures are present
  if (
    (q.subject === 'WCS' || q.subject === 'ED') &&
    WCS_ED_FIGURE_REQUIRED_SET.has(String(q.qid))
  ) {
    const hasQuestionFig = getQuestionFigureKeys(q).length > 0;
    const hasAllOptionFigs = q.options.every((o) => Boolean(o.imageKey));
    if (!hasQuestionFig && !hasAllOptionFigs) {
      return false;
    }
  }
  return true;
}

export function parseNumericQid(qid: string): number | null {
  const trimmed = String(qid || '').trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function sortQuestionsByNumericQid(questions: Question[]): Question[] {
  return [...questions].sort((a, b) => {
    const na = parseNumericQid(a.qid);
    const nb = parseNumericQid(b.qid);
    if (na !== null && nb !== null && na !== nb) {
      return na - nb;
    }
    return a.qid.localeCompare(b.qid, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export function filterQuestionsByQidRange(
  questions: Question[],
  range: QidRangeSpec
): Question[] {
  if (!Number.isInteger(range.from) || !Number.isInteger(range.to)) return [];
  if (range.from <= 0 || range.to <= 0 || range.from > range.to) return [];

  const matched = questions.filter((q) => {
    const num = parseNumericQid(q.qid);
    return num !== null && num >= range.from && num <= range.to;
  });

  return sortQuestionsByNumericQid(matched);
}

export type PaletteStatus = 'answered' | 'visited_unanswered' | 'marked' | 'not_visited';

export function getPaletteStatus(item: ExamQuestionItem): PaletteStatus {
  if (item.markedForReview) return 'marked';
  if (item.selectedOriginalIndex !== null) return 'answered';
  if (item.visited) return 'visited_unanswered';
  return 'not_visited';
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sortQuestionsByOriginalQid(questions: Question[]): Question[] {
  return [...questions].sort((a, b) => {
    if (a.subject !== b.subject) {
      return SUBJECT_CODES.indexOf(a.subject) - SUBJECT_CODES.indexOf(b.subject);
    }
    return a.qid.localeCompare(b.qid, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export interface ResolvedOptionEntry {
  optionId: OriginalOptionId;
  originalIndex: 0 | 1 | 2 | 3;
  displayedIndex: 0 | 1 | 2 | 3;
  displayedLetter: OriginalOptionId;
  textEn: string;
  textGu: string;
  imageKey?: string;
  isCorrect: boolean;
}

export function buildOptionIdentityList(question: Question): ResolvedOptionEntry[] {
  return [0, 1, 2, 3].map((idx) => {
    const safeIdx = idx as 0 | 1 | 2 | 3;
    const rawOpt = question.options[safeIdx] || { textEn: '', textGu: '' };
    const origIdx =
      typeof rawOpt.originalIndex === 'number' &&
      rawOpt.originalIndex >= 0 &&
      rawOpt.originalIndex <= 3
        ? rawOpt.originalIndex
        : safeIdx;
    const optionId = rawOpt.id ?? ORIGINAL_OPTION_IDS[origIdx];

    return {
      optionId,
      originalIndex: origIdx,
      displayedIndex: safeIdx,
      displayedLetter: ORIGINAL_OPTION_IDS[safeIdx],
      textEn: rawOpt.textEn,
      textGu: rawOpt.textGu,
      imageKey: rawOpt.imageKey,
      isCorrect: origIdx === question.correctOptionIndex,
    };
  });
}

export function normalizeOptionOrder(
  optionOrder?: readonly number[]
): [0 | 1 | 2 | 3, 0 | 1 | 2 | 3, 0 | 1 | 2 | 3, 0 | 1 | 2 | 3] {
  if (Array.isArray(optionOrder) && optionOrder.length === 4) {
    const seen = new Set<number>();
    const valid = optionOrder.every((n) => {
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 3 || seen.has(n)) {
        return false;
      }
      seen.add(n);
      return true;
    });
    if (valid) {
      return [
        optionOrder[0] as 0 | 1 | 2 | 3,
        optionOrder[1] as 0 | 1 | 2 | 3,
        optionOrder[2] as 0 | 1 | 2 | 3,
        optionOrder[3] as 0 | 1 | 2 | 3,
      ];
    }
  }
  return [0, 1, 2, 3];
}

/**
 * Shuffles complete option objects together (never shuffling text and image paths independently)
 * and preserves original option ID, image association, and correct answer identity.
 */
export function shuffleOptionsWithIdentity(
  question: Question,
  shuffleOptions: boolean
): ResolvedOptionEntry[] {
  const baseEntries = buildOptionIdentityList(question);
  const ordered = shuffleOptions ? shuffleArray(baseEntries) : baseEntries;
  return ordered.map((entry, dispIdx) => ({
    ...entry,
    displayedIndex: dispIdx as 0 | 1 | 2 | 3,
    displayedLetter: ORIGINAL_OPTION_IDS[dispIdx as 0 | 1 | 2 | 3],
  }));
}

export function resolveOrderedOptions(
  question: Question,
  optionOrder?: readonly number[]
): ResolvedOptionEntry[] {
  const baseEntries = buildOptionIdentityList(question);
  const byOrigIdx = new Map<0 | 1 | 2 | 3, ResolvedOptionEntry>(
    baseEntries.map((entry) => [entry.originalIndex, entry])
  );
  const safeOrder = normalizeOptionOrder(optionOrder);

  return safeOrder.map((origIdx, dispIdx) => {
    const base = byOrigIdx.get(origIdx) ?? baseEntries[origIdx];
    const safeDisp = dispIdx as 0 | 1 | 2 | 3;
    return {
      ...base,
      displayedIndex: safeDisp,
      displayedLetter: ORIGINAL_OPTION_IDS[safeDisp],
    };
  });
}

export function evaluateSelectedOption(
  question: Question | undefined,
  selectedOriginalIndex: 0 | 1 | 2 | 3 | null
): { isAttempted: boolean; isCorrect: boolean } {
  if (selectedOriginalIndex === null) {
    return { isAttempted: false, isCorrect: false };
  }
  if (!question) {
    return { isAttempted: true, isCorrect: false };
  }
  const identity = buildOptionIdentityList(question).find(
    (entry) => entry.originalIndex === selectedOriginalIndex
  );
  const isCorrect = identity
    ? identity.isCorrect
    : selectedOriginalIndex === question.correctOptionIndex;
  return { isAttempted: true, isCorrect };
}

export function buildExamItems(
  pool: Question[],
  config: ExamConfig,
  mockPattern?: MockPatternConfig
): ExamQuestionItem[] {
  const eligiblePool = pool.filter(isQuestionEligibleForExam);
  let selected: Question[] = [];

  if (config.type === 'mock' && mockPattern) {
    const usedUids = new Set<string>();
    for (const subj of ['TT', 'WCS', 'ED', 'ES'] as SubjectCode[]) {
      const target = mockPattern.counts[subj] || 0;
      if (target <= 0) continue;
      const subjPool = eligiblePool.filter((q) => q.subject === subj && !usedUids.has(q.uid));
      const ordered =
        config.order === 'random' ? shuffleArray(subjPool) : sortQuestionsByOriginalQid(subjPool);
      const picked = ordered.slice(0, target);
      for (const q of picked) {
        usedUids.add(q.uid);
        selected.push(q);
      }
    }
  } else {
    // Deduplicate by uid just in case
    const uniqueMap = new Map<string, Question>();
    for (const q of eligiblePool) {
      if (!uniqueMap.has(q.uid)) uniqueMap.set(q.uid, q);
    }
    let uniquePool = Array.from(uniqueMap.values());

    if (config.qidRange) {
      // Custom QID Range: inclusive endpoints, skips unavailable QIDs, strictly ascending QID order
      uniquePool = filterQuestionsByQidRange(uniquePool, config.qidRange);
      const limit =
        config.questionCount > 0 ? Math.min(config.questionCount, uniquePool.length) : uniquePool.length;
      selected = uniquePool.slice(0, limit);
    } else {
      const ordered =
        config.order === 'random' ? shuffleArray(uniquePool) : sortQuestionsByOriginalQid(uniquePool);
      const limit = config.questionCount > 0 ? Math.min(config.questionCount, ordered.length) : ordered.length;
      selected = ordered.slice(0, limit);
    }
  }

  return selected.map((q, idx) => {
    const orderedOptions = shuffleOptionsWithIdentity(q, config.shuffleOptions);
    return {
      uid: q.uid,
      subject: q.subject,
      qid: q.qid,
      optionOrder: orderedOptions.map((o) => o.originalIndex) as [number, number, number, number],
      shuffledOptionIds: orderedOptions.map((o) => o.optionId),
      selectedOriginalIndex: null,
      visited: idx === 0,
      markedForReview: false,
    };
  });
}

export function createExamSession(
  pool: Question[],
  config: ExamConfig,
  mockPattern?: MockPatternConfig
): ExamSession {
  const items = buildExamItems(pool, config, mockPattern);
  const now = Date.now();
  return {
    id: `exam_${now}_${Math.random().toString(36).slice(2, 8)}`,
    config: {
      ...config,
      questionCount: items.length,
    },
    items,
    currentIndex: 0,
    remainingSeconds: config.durationSeconds,
    elapsedSeconds: 0,
    startedAt: now,
    lastSavedAt: now,
    status: 'in_progress',
  };
}

export function evaluateExamSession(
  session: ExamSession,
  questionsMap: Map<string, Question>
): {
  result: ExamResult;
  wrongItems: Array<{ uid: string; subject: SubjectCode; qid: string }>;
  correctUids: string[];
  attemptedUids: string[];
} {
  const marksPerCorrect = session.config.marksPerCorrect || 2;
  let attempted = 0;
  let correct = 0;
  let wrong = 0;

  const wrongItems: Array<{ uid: string; subject: SubjectCode; qid: string }> = [];
  const correctUids: string[] = [];
  const attemptedUids: string[] = [];

  const subjBuckets: Record<
    SubjectCode,
    { total: number; attempted: number; correct: number; wrong: number }
  > = {
    TT: { total: 0, attempted: 0, correct: 0, wrong: 0 },
    ES: { total: 0, attempted: 0, correct: 0, wrong: 0 },
    WCS: { total: 0, attempted: 0, correct: 0, wrong: 0 },
    ED: { total: 0, attempted: 0, correct: 0, wrong: 0 },
  };

  for (const item of session.items) {
    const bucket = subjBuckets[item.subject];
    bucket.total += 1;

    const q = questionsMap.get(item.uid);
    const { isAttempted, isCorrect } = evaluateSelectedOption(q, item.selectedOriginalIndex);
    if (isAttempted) {
      attempted += 1;
      bucket.attempted += 1;
      attemptedUids.push(item.uid);
      if (isCorrect) {
        correct += 1;
        bucket.correct += 1;
        correctUids.push(item.uid);
      } else {
        wrong += 1;
        bucket.wrong += 1;
        wrongItems.push({ uid: item.uid, subject: item.subject, qid: item.qid });
      }
    }
  }

  const totalQuestions = session.items.length;
  const unattempted = totalQuestions - attempted;
  const obtainedMarks = correct * marksPerCorrect;
  const totalMarks = totalQuestions * marksPerCorrect;
  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 1000) / 10 : 0;

  const subjectPerformance: SubjectPerformance[] = SUBJECT_CODES.filter(
    (s) => subjBuckets[s].total > 0
  ).map((s) => {
    const b = subjBuckets[s];
    const sTotalMarks = b.total * marksPerCorrect;
    const sObtained = b.correct * marksPerCorrect;
    return {
      subject: s,
      total: b.total,
      attempted: b.attempted,
      correct: b.correct,
      wrong: b.wrong,
      unattempted: b.total - b.attempted,
      obtainedMarks: sObtained,
      totalMarks: sTotalMarks,
      percentage: sTotalMarks > 0 ? Math.round((sObtained / sTotalMarks) * 1000) / 10 : 0,
    };
  });

  const result: ExamResult = {
    id: `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sessionId: session.id,
    title: session.config.title,
    type: session.config.type,
    examMode: session.config.examMode,
    languageMode: session.config.languageMode,
    completedAt: Date.now(),
    timeTakenSeconds: session.elapsedSeconds,
    totalQuestions,
    attempted,
    unattempted,
    correct,
    wrong,
    marksPerCorrect,
    obtainedMarks,
    totalMarks,
    percentage,
    ...(session.config.qidRange ? { qidRange: session.config.qidRange } : {}),
    subjectPerformance,
    items: session.items,
  };

  return { result, wrongItems, correctUids, attemptedUids };
}

export function formatTimeHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

export function computeAutoTimerSeconds(questionCount: number): number {
  // Standard ITI CBT pace: ~96 seconds per question (75 Qs = 120 min)
  return Math.max(60, Math.round(questionCount * 96));
}
