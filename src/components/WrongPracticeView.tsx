import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Play, RotateCcw, Trash2, TrendingUp } from 'lucide-react';
import { formatDegreeSymbols } from '@/src/services/displayFormat';
import type {
  AppScreen,
  AppSettings,
  ExamConfig,
  ExamMode,
  ExamResult,
  LanguageMode,
  Question,
  SubjectCode,
  WrongPracticeStats,
  WrongQuestionRecord,
} from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface WrongPracticeViewProps {
  wrongRecords: WrongQuestionRecord[];
  wrongStats: WrongPracticeStats;
  results: ExamResult[];
  allQuestions: Question[];
  settings: AppSettings;
  onStartWrongPractice: (config: ExamConfig, uids: string[]) => void;
  onClearWrongBank: () => void;
  onNavigate: (screen: AppScreen) => void;
}

export const WrongPracticeView: React.FC<WrongPracticeViewProps> = ({
  wrongRecords,
  wrongStats,
  results,
  allQuestions,
  settings,
  onStartWrongPractice,
  onClearWrongBank,
  onNavigate,
}) => {
  const [filterSubject, setFilterSubject] = useState<'ALL' | SubjectCode>('ALL');
  const [examMode, setExamMode] = useState<ExamMode>('practice');
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [removeOnCorrect, setRemoveOnCorrect] = useState(true);
  const [confirmClear, setConfirmClear] = useState(false);

  const questionsMap = useMemo(
    () => new Map(allQuestions.map((q) => [q.uid, q])),
    [allQuestions]
  );

  const countsBySubj = useMemo(() => {
    const map: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };
    for (const r of wrongRecords) {
      map[r.subject] = (map[r.subject] || 0) + 1;
    }
    return map;
  }, [wrongRecords]);

  const filteredRecords = useMemo(() => {
    const base =
      filterSubject === 'ALL'
        ? wrongRecords
        : wrongRecords.filter((r) => r.subject === filterSubject);
    return [...base].sort((a, b) => {
      if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
      return b.lastWrongAt - a.lastWrongAt;
    });
  }, [wrongRecords, filterSubject]);

  const wrongAttemptsHistory = useMemo(() => {
    return results
      .filter((r) => r.type === 'wrong')
      .slice(0, 6)
      .reverse();
  }, [results]);

  const accuracyPct =
    wrongStats.totalAttempts > 0
      ? Math.round((wrongStats.totalCorrect / wrongStats.totalAttempts) * 100)
      : 0;

  const handleStart = () => {
    if (filteredRecords.length === 0) return;
    const subjects =
      filterSubject === 'ALL'
        ? Array.from(new Set(filteredRecords.map((r) => r.subject)))
        : [filterSubject];

    onStartWrongPractice(
      {
        title:
          filterSubject === 'ALL'
            ? 'Wrong Answer Practice (All Subjects)'
            : `Wrong Answer Practice (${filterSubject})`,
        type: 'wrong',
        subjects,
        questionCount: filteredRecords.length,
        order: 'random',
        shuffleOptions: true,
        timerMode: 'unlimited',
        durationSeconds: 0,
        languageMode,
        examMode,
        marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
        removeWrongOnCorrect: removeOnCorrect,
      },
      filteredRecords.map((r) => r.uid)
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-2">
        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          Targeted Revision
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Wrong Answer Practice
        </h1>
        <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300">
          પરીક્ષામાં ખોટા પડેલા પ્રશ્નોનો ફરીથી મહાવરો કરો અને સુધારો ટ્રેક કરો
        </p>
        <p className="text-sm font-mono-nums text-slate-500 dark:text-slate-400 pt-1">
          Pending Wrong Questions: <strong className="text-slate-900 dark:text-white">{wrongRecords.length}</strong>
        </p>
      </div>

      {/* Improvement Tracking Across Repeated Attempts */}
      {(wrongStats.sessionsCompleted > 0 || wrongAttemptsHistory.length > 0) && (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Improvement Across Repeated Attempts
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">Retry Sessions</div>
              <div className="text-xl font-bold font-mono-nums text-slate-900 dark:text-white mt-0.5">
                {wrongStats.sessionsCompleted}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">Retry Accuracy</div>
              <div className="text-xl font-bold font-mono-nums text-[#0F294A] dark:text-blue-300 mt-0.5">
                {accuracyPct}%
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
              <div className="text-xs text-emerald-700 dark:text-emerald-300">Questions Mastered</div>
              <div className="text-xl font-bold font-mono-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                {wrongStats.totalCleared}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Retried</div>
              <div className="text-xl font-bold font-mono-nums text-slate-900 dark:text-white mt-0.5">
                {wrongStats.totalAttempts}
              </div>
            </div>
          </div>

          {wrongAttemptsHistory.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Recent Retry Accuracy Trend
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {wrongAttemptsHistory.map((r, i) => (
                  <div
                    key={r.id}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-nums"
                  >
                    <span className="text-slate-500">#{i + 1}</span>{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {r.percentage}%
                    </strong>{' '}
                    <span className="text-slate-500">
                      ({r.correct}/{r.totalQuestions})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {wrongRecords.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No Wrong Answers Pending
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Whenever you answer a question incorrectly in a Mock Test, Daily Practice, Subject Practice, or Custom Exam, it is automatically saved here for targeted revision.
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Filter by Subject
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setFilterSubject('ALL')}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    filterSubject === 'ALL'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  All ({wrongRecords.length})
                </button>
                {SUBJECT_CODES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    disabled={countsBySubj[code] === 0}
                    onClick={() => setFilterSubject(code)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                      countsBySubj[code] === 0
                        ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                        : filterSubject === code
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {SUBJECT_META[code].shortName} ({countsBySubj[code]})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-900 dark:text-white">
                  Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['practice', 'exam'] as ExamMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setExamMode(m)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                        examMode === m
                          ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {m === 'practice' ? 'Practice Mode' : 'Exam Mode'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-900 dark:text-white">
                  Language
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { v: 'both', l: 'GU+EN' },
                      { v: 'gu', l: 'ગુજરાતી' },
                      { v: 'en', l: 'English' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setLanguageMode(opt.v)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        languageMode === opt.v
                          ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setRemoveOnCorrect((v) => !v)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              <span>Remove question from wrong list once answered correctly</span>
              <span className="font-bold text-orange-600 dark:text-orange-400">
                {removeOnCorrect ? 'ON' : 'OFF'}
              </span>
            </button>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={filteredRecords.length === 0}
                onClick={handleStart}
                className="flex-1 min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-5 h-5" />
                <span>Practice {filteredRecords.length} Wrong Questions</span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear List</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearWrongBank();
                    setConfirmClear(false);
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Confirm Clear All</span>
                </button>
              )}
            </div>
          </div>

          {/* Wrong Questions List Sorted by Frequency with Read Mode Shortcut */}
          <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Wrong Questions Sorted by Frequency ({filteredRecords.length})
            </h2>
            <div className="space-y-2.5">
              {filteredRecords.map((rec) => {
                const q = questionsMap.get(rec.uid);
                return (
                  <div
                    key={rec.uid}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-nums">
                        <span className="px-2 py-0.5 rounded bg-[#0F294A] text-white font-bold">
                          {rec.subject} · QID {rec.qid}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 font-semibold">
                          Wrong {rec.wrongCount}x
                        </span>
                      </div>
                      {q?.questionGu && (
                        <p className="text-sm font-gujarati text-slate-900 dark:text-white line-clamp-2">
                          {formatDegreeSymbols(q.questionGu)}
                        </p>
                      )}
                      {q?.questionEn && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {formatDegreeSymbols(q.questionEn)}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          name: 'read',
                          launch: {
                            scope: rec.subject,
                            initialUid: rec.uid,
                            title: `Revise Wrong QID ${rec.qid}`,
                          },
                        })
                      }
                      className="shrink-0 min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#0F294A] dark:text-blue-300 hover:border-orange-500 inline-flex items-center justify-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Read Answer</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
