import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Eye, RotateCcw, Trash2, TrendingUp, Trophy } from 'lucide-react';
import { formatTimeHMS } from '@/src/services/examEngine';
import type { AppScreen, ExamResult, SubjectCode } from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface HistoryViewProps {
  results: ExamResult[];
  onNavigate: (screen: AppScreen) => void;
  onRetryWrong: (result: ExamResult) => void;
  onDeleteResult: (id: string) => void;
  onClearAllResults: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  results,
  onNavigate,
  onRetryWrong,
  onDeleteResult,
  onClearAllResults,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const summary = useMemo(() => {
    if (results.length === 0) {
      return {
        totalExams: 0,
        avgPct: 0,
        highestPct: 0,
        highestTitle: '',
        totalCorrect: 0,
        totalQuestions: 0,
        subjectAgg: [] as Array<{
          subject: SubjectCode;
          total: number;
          correct: number;
          wrong: number;
          percentage: number;
        }>,
        trend: [] as ExamResult[],
      };
    }

    const sumPct = results.reduce((s, r) => s + r.percentage, 0);
    const avgPct = Math.round((sumPct / results.length) * 10) / 10;

    let highest = results[0];
    for (const r of results) {
      if (r.percentage > highest.percentage) highest = r;
    }

    const totalCorrect = results.reduce((s, r) => s + r.correct, 0);
    const totalQuestions = results.reduce((s, r) => s + r.totalQuestions, 0);

    const subjMap: Record<SubjectCode, { total: number; correct: number; wrong: number }> = {
      TT: { total: 0, correct: 0, wrong: 0 },
      ES: { total: 0, correct: 0, wrong: 0 },
      WCS: { total: 0, correct: 0, wrong: 0 },
      ED: { total: 0, correct: 0, wrong: 0 },
    };

    for (const r of results) {
      for (const sp of r.subjectPerformance) {
        subjMap[sp.subject].total += sp.total;
        subjMap[sp.subject].correct += sp.correct;
        subjMap[sp.subject].wrong += sp.wrong;
      }
    }

    const subjectAgg = SUBJECT_CODES.filter((s) => subjMap[s].total > 0).map((s) => {
      const b = subjMap[s];
      return {
        subject: s,
        total: b.total,
        correct: b.correct,
        wrong: b.wrong,
        percentage: b.total > 0 ? Math.round((b.correct / b.total) * 1000) / 10 : 0,
      };
    });

    // Chronological order (up to last 15 exams) for improvement chart
    const trend = [...results].slice(0, 15).reverse();

    return {
      totalExams: results.length,
      avgPct,
      highestPct: highest.percentage,
      highestTitle: highest.title,
      totalCorrect,
      totalQuestions,
      subjectAgg,
      trend,
    };
  }, [results]);

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
            Device-Local Performance & History
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            My Exam Results
          </h1>
          <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-1">
            તમારા ઉપકરણ પર સંગ્રહિત પરીક્ષા પરિણામો, વિષયવાર પ્રદર્શન અને સુધારણા ગ્રાફ
          </p>
        </div>

        {results.length > 0 && (
          <div className="shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear All History</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClearAllResults();
                  setConfirmClear(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold"
              >
                Confirm Delete All
              </button>
            )}
          </div>
        )}
      </div>

      {results.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <Award className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No Exam Results Saved Yet
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Complete a Mock Test, Daily Practice, Subject Practice, or Custom Exam to view your performance metrics, subject breakdown, and improvement chart here.
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Exams Completed</div>
              <div className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white mt-1">
                {summary.totalExams}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Average Score</div>
              <div className="text-2xl font-bold font-mono-nums text-[#0F294A] dark:text-blue-300 mt-1">
                {summary.avgPct}%
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" />
                <span>Highest Score</span>
              </div>
              <div className="text-2xl font-bold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {summary.highestPct}%
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Correct</div>
              <div className="text-2xl font-bold font-mono-nums text-orange-600 dark:text-orange-400 mt-1">
                {summary.totalCorrect}
                <span className="text-sm font-normal text-slate-400">/{summary.totalQuestions}</span>
              </div>
            </div>
          </section>

          {/* Pure Offline SVG Improvement Chart */}
          {summary.trend.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Score Improvement Chart
                  </h2>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                  Last {summary.trend.length} {summary.trend.length === 1 ? 'Exam' : 'Exams'} (%)
                </span>
              </div>

              <div className="w-full overflow-hidden">
                {(() => {
                  const width = 640;
                  const height = 180;
                  const padL = 36;
                  const padR = 16;
                  const padT = 18;
                  const padB = 26;
                  const plotW = width - padL - padR;
                  const plotH = height - padT - padB;
                  const n = summary.trend.length;

                  const getX = (idx: number) =>
                    n === 1 ? padL + plotW / 2 : padL + (idx / (n - 1)) * plotW;
                  const getY = (pct: number) =>
                    padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

                  const points = summary.trend.map((r, i) => ({
                    x: getX(i),
                    y: getY(r.percentage),
                    pct: r.percentage,
                    label: `#${i + 1}`,
                  }));

                  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');
                  const passY = getY(33);

                  return (
                    <svg
                      viewBox={`0 0 ${width} ${height}`}
                      className="w-full h-auto block"
                      role="img"
                      aria-label="Exam Score Improvement Trend Chart"
                    >
                      {/* Horizontal grid lines */}
                      {[0, 25, 50, 75, 100].map((v) => {
                        const y = getY(v);
                        return (
                          <g key={v}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={width - padR}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-slate-800"
                              strokeWidth="1"
                            />
                            <text
                              x={padL - 6}
                              y={y + 3}
                              textAnchor="end"
                              className="fill-slate-400 text-[10px] font-mono-nums"
                            >
                              {v}%
                            </text>
                          </g>
                        );
                      })}

                      {/* 33% ITI Passing Line */}
                      <line
                        x1={padL}
                        y1={passY}
                        x2={width - padR}
                        y2={passY}
                        stroke="#10b981"
                        strokeDasharray="4 4"
                        strokeWidth="1.2"
                      />

                      {/* Trend polyline */}
                      {points.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#ea580c"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polyPoints}
                        />
                      )}

                      {/* Data points + labels */}
                      {points.map((p, idx) => (
                        <g key={idx}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r="4.5"
                            fill="#0F294A"
                            stroke="#ea580c"
                            strokeWidth="2"
                          />
                          <text
                            x={p.x}
                            y={Math.max(12, p.y - 8)}
                            textAnchor="middle"
                            className="fill-slate-700 dark:fill-slate-200 text-[10px] font-bold font-mono-nums"
                          >
                            {p.pct}%
                          </text>
                          <text
                            x={p.x}
                            y={height - 6}
                            textAnchor="middle"
                            className="fill-slate-400 text-[10px] font-mono-nums"
                          >
                            {p.label}
                          </text>
                        </g>
                      ))}
                    </svg>
                  );
                })()}
              </div>
            </section>
          )}

          {/* Subject-Wise Performance */}
          {summary.subjectAgg.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#0F294A] dark:text-blue-300" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Cumulative Subject-Wise Performance
                </h2>
              </div>
              <div className="space-y-3">
                {summary.subjectAgg.map((sp) => (
                  <div key={sp.subject} className="space-y-1">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {SUBJECT_META[sp.subject].nameEn} ({sp.subject})
                      </span>
                      <span className="font-mono-nums text-slate-600 dark:text-slate-300">
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {sp.correct}
                        </strong>
                        /{sp.total} ({sp.percentage}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-orange-600 transition-all"
                        style={{ width: `${Math.min(100, sp.percentage)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Exam History List */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Completed Examinations ({results.length})
            </h2>
            {results.map((res) => (
              <div
                key={res.id}
                className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                    {new Date(res.completedAt).toLocaleString()} ·{' '}
                    {res.examMode === 'practice' ? 'Practice' : 'Exam'} ·{' '}
                    {formatTimeHMS(res.timeTakenSeconds)}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                    {res.title}
                  </h2>
                  <div className="text-sm font-mono-nums text-slate-700 dark:text-slate-300">
                    Score:{' '}
                    <strong className="text-[#0F294A] dark:text-orange-400">
                      {res.obtainedMarks}/{res.totalMarks} ({res.percentage}%)
                    </strong>{' '}
                    · Correct: <span className="text-emerald-600 dark:text-emerald-400">{res.correct}</span>{' '}
                    · Wrong: <span className="text-red-600 dark:text-red-400">{res.wrong}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'result', resultId: res.id })}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#0F294A] hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Details</span>
                  </button>

                  {res.wrong > 0 && (
                    <button
                      type="button"
                      onClick={() => onRetryWrong(res)}
                      className="min-h-[42px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Retry Wrong</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteResult(res.id)}
                    aria-label="Delete result"
                    className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:text-slate-400 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
