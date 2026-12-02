import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, Play } from 'lucide-react';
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
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';
import { computeAutoTimerSeconds } from '@/src/services/examEngine';

interface CustomExamViewProps {
  counts: Record<SubjectCode | 'total', number>;
  settings: AppSettings;
  onStartExam: (config: ExamConfig) => void;
  onNavigate: (screen: AppScreen) => void;
}

const PRESET_COUNTS = [10, 20, 30, 40, 50, 75, 100, 150, 200] as const;

export const CustomExamView: React.FC<CustomExamViewProps> = ({
  counts,
  settings,
  onStartExam,
  onNavigate,
}) => {
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectCode[]>(() => {
    const nonEmpty = SUBJECT_CODES.filter((s) => counts[s] > 0);
    return nonEmpty.length > 0 ? nonEmpty : ['TT'];
  });

  const [countOption, setCountOption] = useState<'preset' | 'custom' | 'all'>('all');
  const [presetValue, setPresetValue] = useState<number>(30);
  const [customInput, setCustomInput] = useState<string>('25');

  const [order, setOrder] = useState<QuestionOrder>('random');
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [timerMode, setTimerMode] = useState<TimerMode>('auto');
  const [customMinutes, setCustomMinutes] = useState<string>('45');
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [examMode, setExamMode] = useState<ExamMode>('practice');

  const availablePoolCount = useMemo(
    () => selectedSubjects.reduce((sum, s) => sum + (counts[s] || 0), 0),
    [selectedSubjects, counts]
  );

  const toggleSubject = (code: SubjectCode) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(code)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
        return prev.filter((s) => s !== code);
      }
      return [...prev, code];
    });
  };

  let requestedCount = availablePoolCount;
  if (countOption === 'preset') {
    requestedCount = presetValue;
  } else if (countOption === 'custom') {
    const parsed = parseInt(customInput, 10);
    requestedCount = Number.isFinite(parsed) ? parsed : 0;
  }

  const countExceedsBank = requestedCount > availablePoolCount;
  const countInvalid = requestedCount <= 0 || countExceedsBank || availablePoolCount === 0;

  const customMinsParsed = parseInt(customMinutes, 10);
  const timerInvalid =
    timerMode === 'custom' && (!Number.isFinite(customMinsParsed) || customMinsParsed <= 0);

  const handleStart = () => {
    if (countInvalid || timerInvalid) return;

    const durationSeconds =
      timerMode === 'unlimited'
        ? 0
        : timerMode === 'custom'
        ? customMinsParsed * 60
        : computeAutoTimerSeconds(requestedCount);

    onStartExam({
      title: `Custom Exam (${selectedSubjects.join(' + ')})`,
      type: 'custom',
      subjects: selectedSubjects,
      questionCount: requestedCount,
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
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          Custom Examination Builder
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Custom Exam
        </h1>
        <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-1">
          એક અથવા વધુ વિષયો, પ્રશ્નોની સંખ્યા, સમય મર્યાદા અને ભાષા પસંદ કરો
        </p>
      </div>

      {counts.total === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            Question bank is currently initializing.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Please return to Home to reload the bundled offline question bank.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <span>Back to Home</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
          {/* 1. Subjects */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-900 dark:text-white">
                1. Select Subject(s)
              </label>
              <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                Selected Pool: <strong>{availablePoolCount}</strong> Qs
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SUBJECT_CODES.map((code) => {
                const selected = selectedSubjects.includes(code);
                const meta = SUBJECT_META[code];
                const cnt = counts[code];
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleSubject(code)}
                    className={`min-h-[52px] px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-[#0F294A] dark:border-orange-500 text-slate-900 dark:text-white'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {meta.nameEn} ({code})
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                        {cnt} available
                      </div>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                        selected
                          ? 'bg-[#0F294A] dark:bg-orange-600 border-transparent text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {selected && <Check className="w-4 h-4" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Question Count */}
          <div className="space-y-3">
            <label className="block text-sm font-bold text-slate-900 dark:text-white">
              2. Question Count
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_COUNTS.map((num) => {
                const disabled = num > availablePoolCount;
                const active = countOption === 'preset' && presetValue === num;
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setCountOption('preset');
                      setPresetValue(num);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-mono-nums font-semibold border transition-colors ${
                      disabled
                        ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                        : active
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCountOption('custom')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  countOption === 'custom'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Custom Number
              </button>

              <button
                type="button"
                onClick={() => setCountOption('all')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  countOption === 'all'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                All Available Questions ({availablePoolCount})
              </button>
            </div>

            {countOption === 'custom' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <input
                  type="number"
                  min={1}
                  max={availablePoolCount}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="w-full sm:w-48 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono-nums text-sm focus:outline-none focus:border-orange-500"
                  placeholder={`1 - ${availablePoolCount}`}
                />
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                  Maximum allowed: {availablePoolCount}
                </span>
              </div>
            )}

            {countExceedsBank && (
              <div className="flex items-center gap-2 text-xs sm:text-sm text-red-600 dark:text-red-400 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Question count ({requestedCount}) cannot exceed the available question bank ({availablePoolCount}).
                </span>
              </div>
            )}
          </div>

          {/* 3. Question Order & Option Shuffle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                3. Question Order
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
                  Random Questions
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
                  Sequential by QID
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                4. Shuffle Options
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShuffleOptions(true)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    shuffleOptions
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Shuffle ON
                </button>
                <button
                  type="button"
                  onClick={() => setShuffleOptions(false)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    !shuffleOptions
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Shuffle OFF
                </button>
              </div>
            </div>
          </div>

          {/* 5. Timer Settings */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-900 dark:text-white">
              5. Timer
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTimerMode('auto')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  timerMode === 'auto'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Automatic Timer
              </button>
              <button
                type="button"
                onClick={() => setTimerMode('custom')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  timerMode === 'custom'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Custom Timer
              </button>
              <button
                type="button"
                onClick={() => setTimerMode('unlimited')}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  timerMode === 'unlimited'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Unlimited Time
              </button>
            </div>
            {timerMode === 'custom' && (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  className="w-36 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono-nums text-sm focus:outline-none focus:border-orange-500"
                />
                <span className="text-sm text-slate-600 dark:text-slate-300">Minutes</span>
              </div>
            )}
          </div>

          {/* 6. Language & 7. Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                6. Language
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { v: 'gu', l: 'Gujarati Only' },
                    { v: 'en', l: 'English Only' },
                    { v: 'both', l: 'GU + EN' },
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
                7. Examination Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExamMode('practice')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    examMode === 'practice'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Practice Mode
                </button>
                <button
                  type="button"
                  onClick={() => setExamMode('exam')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    examMode === 'exam'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Exam Mode
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={countInvalid || timerInvalid}
            onClick={handleStart}
            className="w-full min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-5 h-5" />
            <span>
              Start Custom {examMode === 'practice' ? 'Practice' : 'Exam'} ({Math.max(0, requestedCount)} Questions)
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
