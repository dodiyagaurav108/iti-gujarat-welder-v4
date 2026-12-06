import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Play,
  Target,
  TrendingUp,
} from 'lucide-react';
import { formatDegreeSymbols } from '@/src/services/displayFormat';
import { getLocalDateKey } from '@/src/services/db';
import type { PreparationAnalytics } from '@/src/services/progressAnalytics';
import type {
  AppScreen,
  AppSettings,
  DailyStudyState,
  ExamConfig,
  ExamResult,
  SubjectCode,
} from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface ProgressDashboardViewProps {
  analytics: PreparationAnalytics;
  results: ExamResult[];
  dailyStudyState: DailyStudyState;
  settings: AppSettings;
  onStartWeakPractice: (config: ExamConfig, uids: string[]) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const ProgressDashboardView: React.FC<ProgressDashboardViewProps> = ({
  analytics,
  results,
  dailyStudyState,
  settings,
  onStartWeakPractice,
  onNavigate,
}) => {
  const [weakSubjectFilter, setWeakSubjectFilter] = useState<'ALL' | SubjectCode>('ALL');
  const [weakShowCount, setWeakShowCount] = useState(15);

  const todayKey = getLocalDateKey();
  const todayLog = dailyStudyState.logsByDate?.[todayKey];
  const todayUniqueCount = useMemo(() => {
    const combined = new Set<string>([
      ...(todayLog?.attemptedUids || []),
      ...(todayLog?.readUids || []),
    ]);
    return combined.size;
  }, [todayLog]);
  const targetCount = Math.max(1, dailyStudyState.targetCount || 20);
  const dailyPct = Math.min(100, Math.round((todayUniqueCount / targetCount) * 100));
  const dailyCompleted = todayUniqueCount >= targetCount;

  const filteredWeak = useMemo(() => {
    if (weakSubjectFilter === 'ALL') return analytics.weakQuestions;
    return analytics.weakQuestions.filter((w) => w.subject === weakSubjectFilter);
  }, [analytics.weakQuestions, weakSubjectFilter]);

  const visibleWeak = filteredWeak.slice(0, weakShowCount);

  const stillWrongWeak = useMemo(
    () => filteredWeak.filter((w) => w.latestWrong),
    [filteredWeak]
  );

  const recentTrend = useMemo(() => {
    return [...results].slice(0, 12).reverse();
  }, [results]);

  const handlePracticeWeak = (onlyStillWrong: boolean) => {
    const source = onlyStillWrong && stillWrongWeak.length > 0 ? stillWrongWeak : filteredWeak;
    if (source.length === 0) return;
    const subjects = Array.from(new Set(source.map((w) => w.subject)));
    onStartWeakPractice(
      {
        title:
          weakSubjectFilter === 'ALL'
            ? 'Weak Questions Revision'
            : `Weak Questions Revision (${weakSubjectFilter})`,
        type: 'wrong',
        subjects,
        questionCount: source.length,
        order: 'random',
        shuffleOptions: true,
        timerMode: 'unlimited',
        durationSeconds: 0,
        languageMode: settings.defaultLanguage,
        examMode: 'practice',
        marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
        removeWrongOnCorrect: true,
      },
      source.map((w) => w.uid)
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-5 sm:p-6 border border-blue-900/50 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-orange-300">
            Preparation Progress & Performance Analysis
          </div>
          <h1 className="text-2xl font-bold">
            Syllabus Coverage & Accuracy
          </h1>
          <p className="text-sm font-gujarati text-blue-100/85">
            કુલ {analytics.totalQuestions} પ્રશ્નોમાંથી વિષયવાર વાંચન, પરીક્ષા પ્રયાસ, ચોકસાઈ અને નબળા પ્રશ્નોનું વિશ્લેષણ
          </p>
        </div>

        <div className="rounded-2xl bg-blue-950/70 border border-blue-800/70 px-5 py-3.5 text-center shrink-0">
          <div className="text-xs text-blue-200">Overall Mastery</div>
          <div className="text-3xl font-bold font-mono-nums text-emerald-400 mt-0.5">
            {analytics.overallPreparationPercentage}%
          </div>
          <div className="text-[11px] font-mono-nums text-blue-200 mt-0.5">
            {analytics.totalUniqueCorrect} / {analytics.totalQuestions} Mastered
          </div>
        </div>
      </div>

      {/* Top KPI Cards (Unique Metrics - No Double Counting) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Bank</div>
          <div className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white mt-1">
            {analytics.totalQuestions}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-[#0F294A] dark:text-blue-300">Unique Read</div>
          <div className="text-2xl font-bold font-mono-nums text-[#0F294A] dark:text-blue-300 mt-1">
            {analytics.totalUniqueRead}
          </div>
          <div className="text-[11px] font-mono-nums text-slate-400 mt-0.5">
            {analytics.overallReadPercentage}% Read
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Exam Attempted</div>
          <div className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white mt-1">
            {analytics.totalUniqueAttempted}
          </div>
          <div className="text-[11px] font-mono-nums text-slate-400 mt-0.5">
            {analytics.overallAccuracyPercentage}% Acc.
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-emerald-600 dark:text-emerald-400">Unique Correct</div>
          <div className="text-2xl font-bold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {analytics.totalUniqueCorrect}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-red-600 dark:text-red-400">Needs Revision</div>
          <div className="text-2xl font-bold font-mono-nums text-red-600 dark:text-red-400 mt-1">
            {analytics.totalUniqueIncorrect}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Not Attempted</div>
          <div className="text-2xl font-bold font-mono-nums text-slate-700 dark:text-slate-300 mt-1">
            {analytics.totalNotAttempted}
          </div>
        </div>
      </section>

      {/* Overall Progress Bars + Daily Target Status */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Overall Preparation Progress
          </h2>

          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Read Mode Coverage (Separate from Exams)
                </span>
                <span className="font-mono-nums text-slate-600 dark:text-slate-300">
                  {analytics.totalUniqueRead}/{analytics.totalQuestions} ({analytics.overallReadPercentage}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0F294A] dark:bg-blue-500 transition-all"
                  style={{ width: `${Math.min(100, analytics.overallReadPercentage)}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Exam Syllabus Attempted
                </span>
                <span className="font-mono-nums text-slate-600 dark:text-slate-300">
                  {analytics.totalUniqueAttempted}/{analytics.totalQuestions} (
                  {analytics.totalQuestions > 0
                    ? Math.round((analytics.totalUniqueAttempted / analytics.totalQuestions) * 1000) / 10
                    : 0}
                  %)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-orange-600 transition-all"
                  style={{
                    width: `${
                      analytics.totalQuestions > 0
                        ? Math.min(100, (analytics.totalUniqueAttempted / analytics.totalQuestions) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs sm:text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Mastered (Latest Attempt Correct)
                </span>
                <span className="font-mono-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                  {analytics.totalUniqueCorrect}/{analytics.totalQuestions} ({analytics.overallPreparationPercentage}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${Math.min(100, analytics.overallPreparationPercentage)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Daily Study Target Card */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Today&apos;s Study Target
                </h2>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
                  dailyCompleted
                    ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300'
                }`}
              >
                {dailyCompleted ? 'Target Completed' : 'In Progress'}
              </span>
            </div>

            <div className="flex items-baseline justify-between font-mono-nums">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">
                {todayUniqueCount} <span className="text-sm font-normal text-slate-500">/ {targetCount} Qs</span>
              </span>
              <span className="text-sm font-bold text-orange-600 dark:text-orange-400">
                {dailyPct}%
              </span>
            </div>

            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  dailyCompleted ? 'bg-emerald-600' : 'bg-orange-600'
                }`}
                style={{ width: `${dailyPct}%` }}
              />
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
              Today: {todayLog?.attemptedUids?.length || 0} practiced/examined ·{' '}
              {todayLog?.readUids?.length || 0} read
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ name: 'daily' })}
            className="min-h-[42px] w-full rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-[#0F294A] dark:text-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Configure Target / Start Daily Practice</span>
          </button>
        </div>
      </section>

      {/* Subject-Wise Breakdown */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          Subject-Wise Progress Breakdown
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SUBJECT_CODES.map((code) => {
            const m = analytics.bySubject[code];
            const meta = SUBJECT_META[code];
            return (
              <div
                key={code}
                className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-orange-600 dark:text-orange-400">
                      {code} · {m.totalQuestions} Questions
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {meta.nameEn}
                    </h3>
                    <p className="text-xs font-gujarati text-slate-500 dark:text-slate-400">
                      {meta.nameGu}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Accuracy</div>
                    <div className="text-lg font-bold font-mono-nums text-emerald-600 dark:text-emerald-400">
                      {m.accuracyPercentage}%
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 text-center font-mono-nums text-xs">
                  <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Read</div>
                    <div className="font-bold text-[#0F294A] dark:text-blue-300">{m.uniqueRead}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Tried</div>
                    <div className="font-bold text-slate-900 dark:text-white">{m.uniqueAttempted}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
                    <div className="text-[10px] text-emerald-700 dark:text-emerald-300">Correct</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-300">{m.uniqueCorrect}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/30">
                    <div className="text-[10px] text-red-700 dark:text-red-300">Wrong</div>
                    <div className="font-bold text-red-700 dark:text-red-300">{m.uniqueIncorrect}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Left</div>
                    <div className="font-bold text-slate-700 dark:text-slate-300">{m.notAttempted}</div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono-nums text-slate-500 dark:text-slate-400">
                    <span>Read: {m.readPercentage}%</span>
                    <span>Exam Attempted: {m.attemptedPercentage}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                    <div
                      className="h-full bg-emerald-600"
                      style={{
                        width: `${m.totalQuestions > 0 ? (m.uniqueCorrect / m.totalQuestions) * 100 : 0}%`,
                      }}
                    />
                    <div
                      className="h-full bg-red-500"
                      style={{
                        width: `${m.totalQuestions > 0 ? (m.uniqueIncorrect / m.totalQuestions) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'read', launch: { scope: code } })}
                    className="flex-1 min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Read {code}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'subject', subject: code })}
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <span>Practice {code}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Simple Offline SVG Charts: Subject Accuracy + Score Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#0F294A] dark:text-blue-300" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Subject Accuracy Comparison (%)
            </h2>
          </div>
          <svg viewBox="0 0 420 175" className="w-full h-auto block" role="img" aria-label="Subject Accuracy Bar Chart">
            {[0, 25, 50, 75, 100].map((v) => {
              const y = 140 - (v / 100) * 115;
              return (
                <g key={v}>
                  <line
                    x1="36"
                    y1={y}
                    x2="404"
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth="1"
                  />
                  <text
                    x="30"
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono-nums"
                  >
                    {v}%
                  </text>
                </g>
              );
            })}
            {SUBJECT_CODES.map((code, idx) => {
              const acc = analytics.bySubject[code].accuracyPercentage;
              const barH = (Math.max(0, Math.min(100, acc)) / 100) * 115;
              const x = 62 + idx * 88;
              const y = 140 - barH;
              return (
                <g key={code}>
                  <rect
                    x={x}
                    y={y}
                    width="44"
                    height={Math.max(2, barH)}
                    rx="6"
                    fill={acc >= 60 ? '#10b981' : acc >= 33 ? '#ea580c' : '#0F294A'}
                  />
                  <text
                    x={x + 22}
                    y={Math.max(14, y - 6)}
                    textAnchor="middle"
                    className="fill-slate-700 dark:fill-slate-200 text-[10px] font-bold font-mono-nums"
                  >
                    {acc}%
                  </text>
                  <text
                    x={x + 22}
                    y="158"
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-300 text-[11px] font-bold"
                  >
                    {code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Recent Exam Trend
              </h2>
            </div>
            <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
              {results.length} Exams
            </span>
          </div>

          {recentTrend.length === 0 ? (
            <div className="h-[150px] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              Complete an exam to see your score trend chart.
            </div>
          ) : (
            (() => {
              const width = 420;
              const height = 175;
              const padL = 36;
              const padR = 16;
              const padT = 20;
              const padB = 26;
              const plotW = width - padL - padR;
              const plotH = height - padT - padB;
              const n = recentTrend.length;
              const getX = (i: number) => (n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
              const getY = (pct: number) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;
              const pts = recentTrend.map((r, i) => ({ x: getX(i), y: getY(r.percentage), pct: r.percentage }));
              return (
                <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="Recent Exam Score Trend">
                  {[0, 33, 50, 75, 100].map((v) => {
                    const y = getY(v);
                    return (
                      <g key={v}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={width - padR}
                          y2={y}
                          stroke={v === 33 ? '#10b981' : 'currentColor'}
                          strokeDasharray={v === 33 ? '4 4' : undefined}
                          className={v === 33 ? '' : 'text-slate-200 dark:text-slate-800'}
                          strokeWidth="1"
                        />
                        <text x={padL - 5} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-mono-nums">
                          {v}%
                        </text>
                      </g>
                    );
                  })}
                  {pts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#ea580c"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
                    />
                  )}
                  {pts.map((p, i) => (
                    <g key={i}>
                      <circle cx={p.x} cy={p.y} r="4" fill="#0F294A" stroke="#ea580c" strokeWidth="2" />
                      <text
                        x={p.x}
                        y={Math.max(12, p.y - 8)}
                        textAnchor="middle"
                        className="fill-slate-700 dark:fill-slate-200 text-[9px] font-bold font-mono-nums"
                      >
                        {p.pct}%
                      </text>
                    </g>
                  ))}
                </svg>
              );
            })()
          )}
        </div>
      </section>

      {/* Weak / Frequently Incorrect Questions */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Weak & Frequently Incorrect Questions ({filteredWeak.length})
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Questions answered incorrectly in exams or practice, sorted by priority
            </p>
          </div>

          {filteredWeak.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handlePracticeWeak(true)}
                className="min-h-[40px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Play className="w-4 h-4" />
                <span>
                  {stillWrongWeak.length > 0
                    ? `Practice ${stillWrongWeak.length} Unresolved`
                    : `Revise ${filteredWeak.length} Weak Qs`}
                </span>
              </button>
              {stillWrongWeak.length > 0 && stillWrongWeak.length < filteredWeak.length && (
                <button
                  type="button"
                  onClick={() => handlePracticeWeak(false)}
                  className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Practice All ({filteredWeak.length})
                </button>
              )}
            </div>
          )}
        </div>

        {/* Subject filter */}
        <div className="flex flex-wrap gap-2">
          {(['ALL', ...SUBJECT_CODES] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setWeakSubjectFilter(code);
                setWeakShowCount(15);
              }}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                weakSubjectFilter === code
                  ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {code === 'ALL' ? 'All Subjects' : code}
            </button>
          ))}
        </div>

        {visibleWeak.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No weak questions recorded for this filter.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleWeak.map((w) => (
              <div
                key={w.uid}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-nums">
                    <span className="px-2 py-0.5 rounded bg-[#0F294A] text-white font-bold">
                      {w.subject} · QID {w.qid}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 font-semibold">
                      Wrong {w.wrongCount}x
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        w.latestWrong
                          ? 'bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {w.latestWrong ? 'Needs Practice' : 'Improved'}
                    </span>
                  </div>
                  {w.question.questionGu && (
                    <p className="text-sm font-gujarati text-slate-900 dark:text-white line-clamp-2">
                      {formatDegreeSymbols(w.question.questionGu)}
                    </p>
                  )}
                  {w.question.questionEn && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {formatDegreeSymbols(w.question.questionEn)}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      name: 'read',
                      launch: {
                        scope: w.subject,
                        initialUid: w.uid,
                        title: `Read Weak QID ${w.qid}`,
                      },
                    })
                  }
                  className="shrink-0 min-h-[38px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#0F294A] dark:text-blue-300 hover:border-orange-500 inline-flex items-center justify-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Open in Read Mode</span>
                </button>
              </div>
            ))}

            {filteredWeak.length > visibleWeak.length && (
              <button
                type="button"
                onClick={() => setWeakShowCount((c) => c + 20)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Show More ({filteredWeak.length - visibleWeak.length} remaining)
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
