import React, { useState } from 'react';
import { Play } from 'lucide-react';
import type {
  AppScreen,
  AppSettings,
  ExamConfig,
  ExamMode,
  LanguageMode,
  QuestionOrder,
  SubjectCode,
  TimerMode,
} from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';
import { computeAutoTimerSeconds } from '@/src/services/examEngine';

interface SubjectQuickStartViewProps {
  subject: SubjectCode;
  availableCount: number;
  totalCount?: number;
  settings: AppSettings;
  onStartExam: (config: ExamConfig) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const SubjectQuickStartView: React.FC<SubjectQuickStartViewProps> = ({
  subject,
  availableCount,
  totalCount,
  settings,
  onStartExam,
  onNavigate,
}) => {
  const meta = SUBJECT_META[subject];
  const [countMode, setCountMode] = useState<'all' | number>(
    availableCount > 0 ? Math.min(20, availableCount) : 'all'
  );
  const [order, setOrder] = useState<QuestionOrder>('random');
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [timerMode, setTimerMode] = useState<TimerMode>('unlimited');
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [examMode, setExamMode] = useState<ExamMode>('practice');

  const presets = [10, 20, 30, 50, 100];
  const effectiveCount =
    countMode === 'all' ? availableCount : Math.min(countMode, availableCount);

  const handleStart = () => {
    if (effectiveCount <= 0) return;
    const durationSeconds =
      timerMode === 'unlimited' ? 0 : computeAutoTimerSeconds(effectiveCount);

    onStartExam({
      title: `${meta.nameEn} (${subject})`,
      type: 'subject',
      subjects: [subject],
      questionCount: effectiveCount,
      order,
      shuffleOptions,
      timerMode,
      durationSeconds,
      languageMode,
      examMode,
      marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-2">
        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          Subject Module · {subject}
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          {meta.nameEn}
        </h1>
        <p className="text-base font-gujarati text-slate-600 dark:text-slate-300">
          {meta.nameGu}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400 font-mono-nums pt-1">
          Exam-Ready Question Bank: <strong className="text-slate-900 dark:text-white">{availableCount}</strong> Questions
          {typeof totalCount === 'number' && totalCount > availableCount && (
            <span className="ml-2 text-xs text-orange-600 dark:text-orange-400">
              ({totalCount} in Master Bank · {totalCount - availableCount} pending figures)
            </span>
          )}
        </p>
      </div>

      {availableCount === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {meta.nameEn} ({subject}) is not included in this release yet.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            {meta.nameEn} questions and figures will be added in a future application APK update. You can practice Trade Theory (TT) and Employability Skills (ES) offline right now.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <span>Back to Home</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
          {/* Question Count */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-900 dark:text-white">
              Number of Questions
            </label>
            <div className="flex flex-wrap gap-2">
              {presets
                .filter((p) => p < availableCount)
                .map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCountMode(p)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-mono-nums font-semibold border transition-colors ${
                      countMode === p
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              <button
                type="button"
                onClick={() => setCountMode('all')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  countMode === 'all'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                All Available ({availableCount})
              </button>
            </div>
          </div>

          {/* Mode & Order */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Session Mode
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
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {examMode === 'practice'
                  ? 'Shows instant answer feedback after tapping an option.'
                  : 'Hides correct answers until final exam submission.'}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Question Order
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrder('random')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    order === 'random'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Random
                </button>
                <button
                  type="button"
                  onClick={() => setOrder('sequential')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    order === 'sequential'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Sequential (QID)
                </button>
              </div>
            </div>
          </div>

          {/* Language & Timer & Shuffle */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Language
              </label>
              <div className="grid grid-cols-3 gap-1.5">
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

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Timer
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTimerMode('unlimited')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    timerMode === 'unlimited'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Unlimited
                </button>
                <button
                  type="button"
                  onClick={() => setTimerMode('auto')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    timerMode === 'auto'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Auto Timer
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Shuffle Options
              </label>
              <button
                type="button"
                onClick={() => setShuffleOptions((s) => !s)}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  shuffleOptions
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {shuffleOptions ? 'Shuffle Options: ON' : 'Shuffle Options: OFF'}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleStart}
              className="w-full min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-5 h-5" />
              <span>Start {effectiveCount} Question {examMode === 'practice' ? 'Practice' : 'Exam'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
