import React, { useMemo, useState } from 'react';
import { AlertCircle, CalendarCheck, Check, CheckCircle2, Play, Target } from 'lucide-react';
import { getLocalDateKey } from '@/src/services/db';
import { computeAutoTimerSeconds } from '@/src/services/examEngine';
import type {
  AppScreen,
  AppSettings,
  DailyStudyState,
  ExamConfig,
  ExamMode,
  ExamResult,
  LanguageMode,
  QuestionOrder,
  SubjectCode,
  TimerMode,
} from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface DailyPracticeViewProps {
  counts: Record<SubjectCode | 'total', number>;
  results: ExamResult[];
  dailyStudyState: DailyStudyState;
  settings: AppSettings;
  onUpdateDailyTarget: (targetCount: number) => Promise<void>;
  onStartExam: (config: ExamConfig) => void;
  onNavigate: (screen: AppScreen) => void;
}

const TARGET_PRESETS = [10, 20, 30, 50] as const;
const DAILY_PRESETS = [10, 20, 30, 50] as const;

export const DailyPracticeView: React.FC<DailyPracticeViewProps> = ({
  counts,
  results,
  dailyStudyState,
  settings,
  onUpdateDailyTarget,
  onStartExam,
  onNavigate,
}) => {
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectCode[]>(() => {
    const nonEmpty = SUBJECT_CODES.filter((s) => counts[s] > 0);
    return nonEmpty.length > 0 ? nonEmpty : ['TT'];
  });
  const [countOption, setCountOption] = useState<'preset' | 'custom'>('preset');
  const [presetValue, setPresetValue] = useState<number>(20);
  const [customInput, setCustomInput] = useState<string>('15');
  const [examMode, setExamMode] = useState<ExamMode>('practice');
  const [order, setOrder] = useState<QuestionOrder>('random');
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [timerMode, setTimerMode] = useState<TimerMode>('unlimited');
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);

  const [customTargetInput, setCustomTargetInput] = useState<string>(
    String(dailyStudyState.targetCount || 20)
  );
  const [showCustomTarget, setShowCustomTarget] = useState<boolean>(
    !TARGET_PRESETS.includes(dailyStudyState.targetCount as (typeof TARGET_PRESETS)[number])
  );
  const [targetSavedMsg, setTargetSavedMsg] = useState(false);

  const todayStats = useMemo(() => {
    const todayKey = getLocalDateKey();
    const log = dailyStudyState.logsByDate?.[todayKey];
    const attemptedUids = new Set(log?.attemptedUids || []);
    const readUids = new Set(log?.readUids || []);
    const combinedUnique = new Set([...attemptedUids, ...readUids]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const startMs = todayStart.getTime();
    const todayResults = results.filter((r) => r.completedAt >= startMs);
    const dailySessions = todayResults.filter((r) => r.type === 'daily').length;

    const targetCount = dailyStudyState.targetCount || 20;
    const completedUnique = combinedUnique.size;
    const progressPct =
      targetCount > 0 ? Math.min(100, Math.round((completedUnique / targetCount) * 100)) : 0;

    return {
      dailySessions,
      attemptedUnique: attemptedUids.size,
      readUnique: readUids.size,
      completedUnique,
      targetCount,
      progressPct,
      isCompleted: completedUnique >= targetCount,
      remaining: Math.max(0, targetCount - completedUnique),
    };
  }, [dailyStudyState, results]);

  const availablePoolCount = useMemo(
    () => selectedSubjects.reduce((sum, s) => sum + (counts[s] || 0), 0),
    [selectedSubjects, counts]
  );

  const toggleSubject = (code: SubjectCode) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(code)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== code);
      }
      return [...prev, code];
    });
  };

  let requestedCount = presetValue;
  if (countOption === 'custom') {
    const parsed = parseInt(customInput, 10);
    requestedCount = Number.isFinite(parsed) ? parsed : 0;
  }

  const countExceedsBank = requestedCount > availablePoolCount;
  const countInvalid = requestedCount <= 0 || countExceedsBank || availablePoolCount === 0;

  const handleSaveTarget = async (val: number) => {
    const clean = Math.max(1, Math.min(counts.total || 687, Math.round(val)));
    await onUpdateDailyTarget(clean);
    setCustomTargetInput(String(clean));
    setTargetSavedMsg(true);
    window.setTimeout(() => setTargetSavedMsg(false), 2000);
  };

  const handleStart = () => {
    if (countInvalid) return;
    onStartExam({
      title: `Daily Practice (${selectedSubjects.join(' + ')})`,
      type: 'daily',
      subjects: selectedSubjects,
      questionCount: requestedCount,
      order,
      shuffleOptions,
      timerMode,
      durationSeconds: timerMode === 'auto' ? computeAutoTimerSeconds(requestedCount) : 0,
      languageMode,
      examMode,
      marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-5 sm:p-6 border border-blue-900/50 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-orange-300 flex items-center gap-1.5">
            <CalendarCheck className="w-4 h-4" />
            <span>Daily ITI Welder Practice &amp; Study Target</span>
          </div>
          <h1 className="text-2xl font-bold">Daily Practice</h1>
          <p className="text-sm font-gujarati text-blue-100/90">
            દરરોજ 10, 20, 30, 50 કે કસ્ટમ પ્રશ્નોનો મહાવરો અને દૈનિક અભ્યાસ લક્ષ્ય ટ્રેકિંગ
          </p>
        </div>

        <div className="rounded-xl bg-blue-950/70 border border-blue-800/70 px-4 py-3 shrink-0 font-mono-nums text-xs sm:text-sm space-y-0.5">
          <div className="text-blue-200">
            Unique Today:{' '}
            <strong className={todayStats.isCompleted ? 'text-emerald-300' : 'text-orange-300'}>
              {todayStats.completedUnique}/{todayStats.targetCount}
            </strong>
          </div>
          <div className="text-blue-200 text-xs">
            Sets: <strong className="text-white">{todayStats.dailySessions}</strong> · Exam{' '}
            {todayStats.attemptedUnique} / Read {todayStats.readUnique}
          </div>
        </div>
      </div>

      {/* Daily Study Target Card */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Daily Study Target
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tracks unique questions completed today (repeated attempts are not double-counted)
              </p>
            </div>
          </div>

          {todayStats.isCompleted ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>Daily Target Completed!</span>
            </span>
          ) : (
            <span className="text-xs font-mono-nums font-semibold text-orange-600 dark:text-orange-400">
              {todayStats.remaining} unique Qs remaining today
            </span>
          )}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono-nums text-slate-600 dark:text-slate-300">
            <span>
              Progress: <strong>{todayStats.completedUnique}</strong> / {todayStats.targetCount} unique questions
            </span>
            <strong>{todayStats.progressPct}%</strong>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                todayStats.isCompleted ? 'bg-emerald-600' : 'bg-orange-600'
              }`}
              style={{ width: `${todayStats.progressPct}%` }}
            />
          </div>
        </div>

        {/* Target Selector */}
        <div className="space-y-2 pt-1">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Set Daily Target (Questions / Day):
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {TARGET_PRESETS.map((num) => {
              const active = !showCustomTarget && dailyStudyState.targetCount === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setShowCustomTarget(false);
                    handleSaveTarget(num);
                  }}
                  className={`min-h-[40px] px-4 rounded-xl text-xs font-mono-nums font-semibold border transition-colors ${
                    active
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {num} Qs
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowCustomTarget(true)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold border transition-colors ${
                showCustomTarget
                  ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              Custom Target
            </button>
            {targetSavedMsg && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                Target saved
              </span>
            )}
          </div>

          {showCustomTarget && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="number"
                min={1}
                max={counts.total || 687}
                value={customTargetInput}
                onChange={(e) => setCustomTargetInput(e.target.value)}
                className="w-28 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-nums text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const parsed = parseInt(customTargetInput, 10);
                  if (Number.isFinite(parsed) && parsed > 0) {
                    handleSaveTarget(parsed);
                  }
                }}
                className="min-h-[40px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
              >
                Save Target
              </button>
            </div>
          )}
        </div>
      </section>

      {counts.total === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No questions available yet.
          </p>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-sm font-semibold"
          >
            Back to Home
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
          {/* 1. Subject Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-900 dark:text-white">
                1. Select Subject(s)
              </label>
              <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                Pool: <strong>{availablePoolCount}</strong> Qs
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
                    className={`min-h-[50px] px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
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

          {/* 2. Daily Question Count */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-900 dark:text-white">
              2. Daily Question Count (No Repeats)
            </label>
            <div className="flex flex-wrap gap-2">
              {DAILY_PRESETS.map((num) => {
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
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-mono-nums font-semibold border transition-colors ${
                      disabled
                        ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                        : active
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {num} Questions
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
                Custom
              </button>
            </div>

            {countOption === 'custom' && (
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="number"
                  min={1}
                  max={availablePoolCount}
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="w-36 min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono-nums text-sm"
                  placeholder={`1 - ${availablePoolCount}`}
                />
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                  Max: {availablePoolCount}
                </span>
              </div>
            )}

            {countExceedsBank && (
              <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Count cannot exceed selected pool ({availablePoolCount}).</span>
              </div>
            )}
          </div>

          {/* 3. Mode, Order, Timer, Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Session Mode
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['practice', 'exam'] as ExamMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExamMode(m)}
                    className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border ${
                      examMode === m
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {m === 'practice' ? 'Practice' : 'Exam'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Question Order
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setOrder('random')}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border ${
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
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border ${
                    order === 'sequential'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  By QID
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Timer &amp; Shuffle
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setTimerMode((t) => (t === 'unlimited' ? 'auto' : 'unlimited'))}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border ${
                    timerMode === 'auto'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {timerMode === 'auto' ? 'Auto Timer' : 'No Timer'}
                </button>
                <button
                  type="button"
                  onClick={() => setShuffleOptions((s) => !s)}
                  className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold border ${
                    shuffleOptions
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {shuffleOptions ? 'Shuffle ON' : 'Shuffle OFF'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Language
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { v: 'both', l: 'GU+EN' },
                    { v: 'gu', l: 'GU' },
                    { v: 'en', l: 'EN' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setLanguageMode(opt.v)}
                    className={`min-h-[42px] px-1 rounded-xl text-xs font-semibold border ${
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
            disabled={countInvalid}
            onClick={handleStart}
            className="w-full min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-5 h-5" />
            <span>Start Daily Practice ({Math.max(0, requestedCount)} Questions)</span>
          </button>
        </div>
      )}
    </div>
  );
};
