import type {
  ExamResult,
  Question,
  SubjectCode,
  WrongQuestionRecord,
} from '@/src/types/cbt';
import { SUBJECT_CODES } from '@/src/types/cbt';

export interface SubjectPreparationMetrics {
  subject: SubjectCode;
  totalQuestions: number;
  uniqueRead: number;
  uniqueAttempted: number;
  uniqueCorrect: number;
  uniqueIncorrect: number;
  notAttempted: number;
  readPercentage: number;
  attemptedPercentage: number;
  accuracyPercentage: number;
}

export interface WeakQuestionSummary {
  uid: string;
  subject: SubjectCode;
  qid: string;
  question: Question;
  wrongCount: number;
  attemptCount: number;
  correctCount: number;
  latestWrong: boolean;
  lastWrongAt: number;
}

export interface PreparationAnalytics {
  totalQuestions: number;
  totalUniqueRead: number;
  totalUniqueAttempted: number;
  totalUniqueCorrect: number;
  totalUniqueIncorrect: number;
  totalNotAttempted: number;
  overallReadPercentage: number;
  overallPreparationPercentage: number;
  overallAccuracyPercentage: number;
  bySubject: Record<SubjectCode, SubjectPreparationMetrics>;
  weakQuestions: WeakQuestionSummary[];
}

export function computePreparationAnalytics(
  allQuestions: Question[],
  results: ExamResult[],
  readUids: string[],
  wrongBank: WrongQuestionRecord[]
): PreparationAnalytics {
  const qMap = new Map<string, Question>();
  const subjectTotals: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };

  for (const q of allQuestions) {
    qMap.set(q.uid, q);
    subjectTotals[q.subject] = (subjectTotals[q.subject] || 0) + 1;
  }

  // Unique read UIDs valid against current bank (kept strictly separate from exam metrics)
  const uniqueReadSet = new Set<string>();
  const readBySubj: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };
  for (const uid of readUids) {
    const q = qMap.get(uid);
    if (q && !uniqueReadSet.has(uid)) {
      uniqueReadSet.add(uid);
      readBySubj[q.subject] += 1;
    }
  }

  // Process exam results chronologically oldest -> newest so latest attempt status is accurate
  const chronological = [...results].sort((a, b) => a.completedAt - b.completedAt);

  const attemptStats = new Map<
    string,
    {
      attempts: number;
      correct: number;
      wrong: number;
      latestCorrect: boolean;
      lastWrongAt: number;
    }
  >();

  for (const res of chronological) {
    for (const item of res.items) {
      if (item.selectedOriginalIndex === null) continue;
      const q = qMap.get(item.uid);
      if (!q) continue;

      const isCorrect = item.selectedOriginalIndex === q.correctOptionIndex;
      const prev = attemptStats.get(item.uid) || {
        attempts: 0,
        correct: 0,
        wrong: 0,
        latestCorrect: false,
        lastWrongAt: 0,
      };
      prev.attempts += 1;
      if (isCorrect) {
        prev.correct += 1;
      } else {
        prev.wrong += 1;
        prev.lastWrongAt = Math.max(prev.lastWrongAt, res.completedAt);
      }
      prev.latestCorrect = isCorrect;
      attemptStats.set(item.uid, prev);
    }
  }

  const wrongBankMap = new Map(wrongBank.map((w) => [w.uid, w]));

  const attemptedBySubj: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };
  const correctBySubj: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };
  const wrongBySubj: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };

  for (const [uid, st] of attemptStats.entries()) {
    const q = qMap.get(uid);
    if (!q) continue;
    attemptedBySubj[q.subject] += 1;
    if (st.latestCorrect) {
      correctBySubj[q.subject] += 1;
    } else {
      wrongBySubj[q.subject] += 1;
    }
  }

  // Weak / frequently incorrect questions (combine history wrong counts + persistent wrongBank)
  const weakQuestions: WeakQuestionSummary[] = [];
  const seenWeakUids = new Set<string>();

  for (const [uid, st] of attemptStats.entries()) {
    const q = qMap.get(uid);
    if (!q) continue;
    const wb = wrongBankMap.get(uid);
    const totalWrong = Math.max(st.wrong, wb?.wrongCount || 0);
    if (totalWrong > 0 || !st.latestCorrect) {
      seenWeakUids.add(uid);
      weakQuestions.push({
        uid,
        subject: q.subject,
        qid: q.qid,
        question: q,
        wrongCount: totalWrong,
        attemptCount: Math.max(st.attempts, wb?.attemptsCount || 0),
        correctCount: Math.max(st.correct, wb?.correctCount || 0),
        latestWrong: !st.latestCorrect,
        lastWrongAt: Math.max(st.lastWrongAt, wb?.lastWrongAt || 0),
      });
    }
  }

  for (const wb of wrongBank) {
    if (seenWeakUids.has(wb.uid)) continue;
    const q = qMap.get(wb.uid);
    if (!q) continue;
    weakQuestions.push({
      uid: wb.uid,
      subject: q.subject,
      qid: q.qid,
      question: q,
      wrongCount: wb.wrongCount || 1,
      attemptCount: wb.attemptsCount || wb.wrongCount || 1,
      correctCount: wb.correctCount || 0,
      latestWrong: true,
      lastWrongAt: wb.lastWrongAt || 0,
    });
  }

  weakQuestions.sort((a, b) => {
    if (a.latestWrong !== b.latestWrong) return a.latestWrong ? -1 : 1;
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    return b.lastWrongAt - a.lastWrongAt;
  });

  const bySubject = {} as Record<SubjectCode, SubjectPreparationMetrics>;
  let totalQuestions = 0;
  let totalUniqueRead = 0;
  let totalUniqueAttempted = 0;
  let totalUniqueCorrect = 0;
  let totalUniqueIncorrect = 0;

  for (const subj of SUBJECT_CODES) {
    const tot = subjectTotals[subj] || 0;
    const read = readBySubj[subj] || 0;
    const att = attemptedBySubj[subj] || 0;
    const cor = correctBySubj[subj] || 0;
    const wrg = wrongBySubj[subj] || 0;
    const notAtt = Math.max(0, tot - att);

    totalQuestions += tot;
    totalUniqueRead += read;
    totalUniqueAttempted += att;
    totalUniqueCorrect += cor;
    totalUniqueIncorrect += wrg;

    bySubject[subj] = {
      subject: subj,
      totalQuestions: tot,
      uniqueRead: read,
      uniqueAttempted: att,
      uniqueCorrect: cor,
      uniqueIncorrect: wrg,
      notAttempted: notAtt,
      readPercentage: tot > 0 ? Math.round((read / tot) * 1000) / 10 : 0,
      attemptedPercentage: tot > 0 ? Math.round((att / tot) * 1000) / 10 : 0,
      accuracyPercentage: att > 0 ? Math.round((cor / att) * 1000) / 10 : 0,
    };
  }

  const totalNotAttempted = Math.max(0, totalQuestions - totalUniqueAttempted);
  const overallReadPercentage =
    totalQuestions > 0 ? Math.round((totalUniqueRead / totalQuestions) * 1000) / 10 : 0;
  const overallPreparationPercentage =
    totalQuestions > 0 ? Math.round((totalUniqueCorrect / totalQuestions) * 1000) / 10 : 0;
  const overallAccuracyPercentage =
    totalUniqueAttempted > 0
      ? Math.round((totalUniqueCorrect / totalUniqueAttempted) * 1000) / 10
      : 0;

  return {
    totalQuestions,
    totalUniqueRead,
    totalUniqueAttempted,
    totalUniqueCorrect,
    totalUniqueIncorrect,
    totalNotAttempted,
    overallReadPercentage,
    overallPreparationPercentage,
    overallAccuracyPercentage,
    bySubject,
    weakQuestions,
  };
}
