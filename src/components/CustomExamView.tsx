import React, { useMemo, useState } from 'react';
import { AlertCircle, BookOpen, Check, Play } from 'lucide-react';
import {
  computeAutoTimerSeconds,
  filterQuestionsByQidRange,
  isQuestionEligibleForExam,
  parseNumericQid,
} from '@/src/services/examEngine';
import type {
  AppScreen,
  AppSettings,
  ExamConfig,
  ExamMode,
  LanguageMode,
  QidRangeSpec,
  Question,
  QuestionOrder,
  SubjectCode,
  TimerMode,
} from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META, SUBJECT_QID_BOUNDS } from '@/src/types/cbt';

interface CustomExamViewProps {
  counts: Record<SubjectCode | 'total', number>;
  allQuestions: Question[];
  settings: AppSettings;
  onStartExam: (config: ExamConfig) => void;
  onNavigate: (screen: AppScreen) => void;
}

const PRESET_COUNTS = [10, 20, 30, 40, 50, 75, 100, 150, 200] as const;

type QuickRangePreset = { label: string; from: number; to: number; subject?: SubjectCode };

const QUICK_RANGE_PRESETS: QuickRangePreset[] = [
  { label: '1–20', from: 1, to: 20, subject: 'TT' },
  { label: '21–40', from: 21, to: 40, subject: 'TT' },
  { label: '41–60', from: 41, to: 60, subject: 'TT' },
  { label: '61–100', from: 61, to: 100, subject: 'TT' },
  { label: '101–200', from: 101, to: 200, subject: 'TT' },
  { label: '201–300', from: 201, to: 300, subject: 'TT' },
  { label: '301–400', from: 301, to: 400, subject: 'TT' },
  { label: '401–479', from: 401, to: 479, subject: 'TT' },
  { label: '480–500', from: 480, to: 500, subject: 'TT' },
  { label: '501–520 (WCS)', from: 501, to: 520, subject: 'WCS' },
  { label: '521–544 (ED)', from: 521, to: 544, subject: 'ED' },
  { label: '545–600 (ES)', from: 545, to: 600, subject: 'ES' },
  { label: '601–670 (ES)', from: 601, to: 670, subject: 'ES' },
  { label: '671–744 (ES)', from: 671, to: 744, subject: 'ES' },
];

export const CustomExamView: React.FC<CustomExamViewProps> = ({
  counts,
  allQuestions,
  settings,
  onStartExam,
  onNavigate,
}) => {
  const [selectedSubjects, setSelectedSubjects] = useState<SubjectCode[]>(() => {
    const nonEmpty = SUBJECT_CODES.filter((s) => counts[s] > 0);
    return nonEmpty.length > 0 ? nonEmpty : ['TT'];
  });

  const [selectionMode, setSelectionMode] = useState<'count' | 'qidRange'>('qidRange');
  const [countOption, setCountOption] = useState<'preset' | 'custom' | 'all'>('all');
  const [presetValue, setPresetValue] = useState<number>(30);
  const [customInput, setCustomInput] = useState<string>('25');

  const [fromQidInput, setFromQidInput] = useState<string>('1');
  const [toQidInput, setToQidInput] = useState<string>('20');

  const [order, setOrder] = useState<QuestionOrder>('random');
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [timerMode, setTimerMode] = useState<TimerMode>('auto');
  const [customMinutes, setCustomMinutes] = useState<string>('45');
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [sessionStyle, setSessionStyle] = useState<'read' | ExamMode>('practice');

  const subjectEligiblePool = useMemo(() => {
    const sSet = new Set(selectedSubjects);
    return allQuestions.filter((q) => sSet.has(q.subject) && isQuestionEligibleForExam(q));
  }, [allQuestions, selectedSubjects]);

  const availablePoolCount = subjectEligiblePool.length;

  const qidRangeEval = useMemo(() => {
    const fromTrim = fromQidInput.trim();
    const toTrim = toQidInput.trim();
    if (!fromTrim || !toTrim) {
      return {
        valid: false,
        error: 'Enter both From QID and To QID (positive integers).',
        range: undefined as QidRangeSpec | undefined,
        matched: [] as Question[],
      };
    }

    const fromNum = parseNumericQid(fromTrim);
    const toNum = parseNumericQid(toTrim);
    if (fromNum === null || toNum === null) {
      return {
        valid: false,
        error: 'From QID and To QID must be valid positive whole numbers.',
        range: undefined,
        matched: [],
      };
    }

    if (fromNum > toNum) {
      return {
        valid: false,
        error: `Reversed range: From QID (${fromNum}) cannot be greater than To QID (${toNum}).`,
        range: undefined,
        matched: [],
      };
    }

    const range: QidRangeSpec = { from: fromNum, to: toNum };
    const matched = filterQuestionsByQidRange(subjectEligiblePool, range);
    if (matched.length === 0) {
      return {
        valid: false,
        error: `No questions available in QID range ${fromNum}–${toNum} for ${selectedSubjects.join(', ')}.`,
        range,
        matched: [],
      };
    }

    return {
      valid: true,
      error: null as string | null,
      range,
      matched,
    };
  }, [fromQidInput, toQidInput, subjectEligiblePool, selectedSubjects]);

  const relevantQuickRanges = useMemo(() => {
    const sSet = new Set(selectedSubjects);
    return QUICK_RANGE_PRESETS.filter((p) => !p.subject || sSet.has(p.subject));
  }, [selectedSubjects]);

  const toggleSubject = (code: SubjectCode) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(code)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== code);
      }
      return [...prev, code];
    });
  };

  let requestedCount = availablePoolCount;
  if (selectionMode === 'qidRange') {
    requestedCount = qidRangeEval.matched.length;
  } else if (countOption === 'preset') {
    requestedCount = presetValue;
  } else if (countOption === 'custom') {
    const parsed = parseInt(customInput, 10);
    requestedCount = Number.isFinite(parsed) ? parsed : 0;
  }

  const countExceedsBank = selectionMode === 'count' && requestedCount > availablePoolCount;
  const countInvalid =
    selectionMode === 'qidRange'
      ? !qidRangeEval.valid
      : requestedCount <= 0 || countExceedsBank || availablePoolCount === 0;

  const customMinsParsed = parseInt(customMinutes, 10);
  const timerInvalid =
    sessionStyle !== 'read' &&
    timerMode === 'custom' &&
    (!Number.isFinite(customMinsParsed) || customMinsParsed <= 0);

  const handleApplyQuickRange = (preset: QuickRangePreset) => {
    if (preset.subject && !selectedSubjects.includes(preset.subject)) {
      setSelectedSubjects([preset.subject]);
    }
    setSelectionMode('qidRange');
    setFromQidInput(String(preset.from));
    setToQidInput(String(preset.to));
  };

  const handleStart = () => {
    if (countInvalid || timerInvalid) return;

    if (sessionStyle === 'read') {
      if (selectionMode === 'qidRange' && qidRangeEval.range) {
        onNavigate({
          name: 'read',
          launch: {
            subjects: selectedSubjects,
            qidRange: qidRangeEval.range,
            title: `Read Mode (${selectedSubjects.join(' + ')}) · QID ${qidRangeEval.range.from}–${qidRangeEval.range.to}`,
          },
        });
      } else {
        onNavigate({
          name: 'read',
          launch: {
            subjects: selectedSubjects,
            title: `Read Mode (${selectedSubjects.join(' + ')})`,
          },
        });
      }
      return;
    }

    const durationSeconds =
      timerMode === 'unlimited'
        ? 0
        : timerMode === 'custom'
        ? customMinsParsed * 60
        : computeAutoTimerSeconds(requestedCount);

    const isRange = selectionMode === 'qidRange' && Boolean(qidRangeEval.range);
    const rangeTag =
      isRange && qidRangeEval.range
        ? ` · QID ${qidRangeEval.range.from}–${qidRangeEval.range.to}`
        : '';

    onStartExam({
      title: `Custom ${sessionStyle === 'practice' ? 'Practice' : 'Exam'} (${selectedSubjects.join(' + ')})${rangeTag}`,
      type: 'custom',
      subjects: selectedSubjects,
      questionCount: requestedCount,
      order: isRange ? 'sequential' : order,
      shuffleOptions,
      timerMode,
      durationSeconds,
      languageMode,
      examMode: sessionStyle,
      marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
      ...(isRange && qidRangeEval.range ? { qidRange: qidRangeEval.range } : {}),
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          Custom Examination &amp; QID Range Builder
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Custom Exam &amp; QID Range
        </h1>
        <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-1">
          વિષય, ચોક્કસ QID રેન્જ (દા.ત. 1–20, 480–500) અથવા પ્રશ્ન સંખ્યા પસંદ કરીને Read, Practice કે Exam શરૂ કરો
        </p>
      </div>

      {counts.total === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            Question bank is currently initializing.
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
                const bounds = SUBJECT_QID_BOUNDS[code];
                const cnt = counts[code];
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleSubject(code)}
                    className={`min-h-[54px] px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors ${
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
                        {cnt} Qs · Original QID {bounds.min}–{bounds.max}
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

          {/* 2. Selection Method: Custom QID Range vs Question Count */}
          <div className="space-y-3">
            <label className="block text-sm font-bold text-slate-900 dark:text-white">
              2. Question Selection Method
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectionMode('qidRange')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  selectionMode === 'qidRange'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Custom QID Range (From – To)
              </button>
              <button
                type="button"
                onClick={() => setSelectionMode('count')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  selectionMode === 'count'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Number of Questions
              </button>
            </div>

            {selectionMode === 'qidRange' ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-from-qid"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                    >
                      From QID (Inclusive)
                    </label>
                    <input
                      id="custom-from-qid"
                      type="number"
                      min={1}
                      max={9999}
                      value={fromQidInput}
                      onChange={(e) => setFromQidInput(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono-nums text-sm font-semibold focus:outline-none focus:border-orange-500"
                      placeholder="e.g. 1"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-to-qid"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                    >
                      To QID (Inclusive)
                    </label>
                    <input
                      id="custom-to-qid"
                      type="number"
                      min={1}
                      max={9999}
                      value={toQidInput}
                      onChange={(e) => setToQidInput(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono-nums text-sm font-semibold focus:outline-none focus:border-orange-500"
                      placeholder="e.g. 20"
                    />
                  </div>
                </div>

                {/* Quick Range Selection Buttons */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Quick QID Ranges:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {relevantQuickRanges.map((preset) => {
                      const active =
                        fromQidInput.trim() === String(preset.from) &&
                        toQidInput.trim() === String(preset.to);
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleApplyQuickRange(preset)}
                          className={`min-h-[36px] px-3 rounded-lg border text-xs font-mono-nums font-semibold transition-colors ${
                            active
                              ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Validation & Available Count */}
                {qidRangeEval.error ? (
                  <div className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs sm:text-sm text-red-700 dark:text-red-300 font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{qidRangeEval.error}</span>
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Available Questions in QID{' '}
                      <strong className="font-mono-nums">
                        {qidRangeEval.range?.from}–{qidRangeEval.range?.to}
                      </strong>
                      :{' '}
                      <strong className="font-mono-nums text-base">
                        {qidRangeEval.matched.length}
                      </strong>
                    </span>
                    <span className="text-[11px] opacity-85">
                      Ascending QID order · Missing QIDs skipped automatically
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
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
            )}
          </div>

          {/* 3. Mode: Read Mode, Practice Mode, Exam Mode */}
          <div className="space-y-2.5">
            <label className="block text-sm font-bold text-slate-900 dark:text-white">
              3. Study / Examination Mode
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSessionStyle('read')}
                className={`min-h-[46px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  sessionStyle === 'read'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Read Mode (Answer Key)
              </button>
              <button
                type="button"
                onClick={() => setSessionStyle('practice')}
                className={`min-h-[46px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  sessionStyle === 'practice'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Practice Mode
              </button>
              <button
                type="button"
                onClick={() => setSessionStyle('exam')}
                className={`min-h-[46px] px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  sessionStyle === 'exam'
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Exam Mode
              </button>
            </div>
          </div>

          {/* 4. Order & Option Shuffle (only relevant for Practice/Exam) */}
          {sessionStyle !== 'read' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-900 dark:text-white">
                  4. Question Order
                </label>
                {selectionMode === 'qidRange' ? (
                  <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-semibold text-[#0F294A] dark:text-blue-300 flex items-center">
                    Ascending QID Order (Locked for QID Range)
                  </div>
                ) : (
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
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-bold text-slate-900 dark:text-white">
                  5. Shuffle Options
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
          )}

          {/* 5. Timer & Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {sessionStyle !== 'read' && (
              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-slate-900 dark:text-white">
                  6. Timer
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setTimerMode('auto')}
                    className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      timerMode === 'auto'
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Auto Timer
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimerMode('custom')}
                    className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      timerMode === 'custom'
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Custom
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimerMode('unlimited')}
                    className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      timerMode === 'unlimited'
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Unlimited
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
            )}

            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                {sessionStyle === 'read' ? '4. Language' : '7. Language'}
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
          </div>

          <button
            type="button"
            disabled={countInvalid || timerInvalid}
            onClick={handleStart}
            className={`w-full min-h-[48px] rounded-xl disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-base flex items-center justify-center gap-2 transition-colors ${
              sessionStyle === 'read'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-orange-600 hover:bg-orange-500'
            }`}
          >
            {sessionStyle === 'read' ? <BookOpen className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span>
              {sessionStyle === 'read'
                ? `Open Read Mode (${Math.max(0, requestedCount)} Questions)`
                : `Start Custom ${sessionStyle === 'practice' ? 'Practice' : 'Exam'} (${Math.max(0, requestedCount)} Questions)`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
