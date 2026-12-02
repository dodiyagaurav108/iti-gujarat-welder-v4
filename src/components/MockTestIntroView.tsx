import React, { useState } from 'react';
import { AlertCircle, ClipboardCheck, Play, Settings } from 'lucide-react';
import type { AppScreen, AppSettings, ExamConfig, LanguageMode, SubjectCode } from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

interface MockTestIntroViewProps {
  counts: Record<SubjectCode | 'total', number>;
  settings: AppSettings;
  onStartExam: (config: ExamConfig) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const MockTestIntroView: React.FC<MockTestIntroViewProps> = ({
  counts,
  settings,
  onStartExam,
  onNavigate,
}) => {
  const { mockPattern } = settings;
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [shuffleOptions, setShuffleOptions] = useState(true);

  const orderedSubjects: SubjectCode[] = ['TT', 'WCS', 'ED', 'ES'];
  const actualAllocations = orderedSubjects.map((code) => {
    const required = mockPattern.counts[code] || 0;
    const available = counts[code] || 0;
    const included = Math.min(required, available);
    return { code, required, available, included };
  });

  const targetTotal = actualAllocations.reduce((s, r) => s + r.required, 0);
  const actualTotal = actualAllocations.reduce((s, r) => s + r.included, 0);
  const totalMarks = actualTotal * mockPattern.marksPerCorrect;
  const isPartial = actualTotal > 0 && actualTotal < targetTotal;

  const handleLaunch = () => {
    if (actualTotal <= 0) return;
    onStartExam({
      title: 'Full CBT Mock Test',
      type: 'mock',
      subjects: orderedSubjects.filter((s) => mockPattern.counts[s] > 0),
      questionCount: actualTotal,
      order: 'random',
      shuffleOptions,
      timerMode: 'custom',
      durationSeconds: mockPattern.durationMinutes * 60,
      languageMode,
      examMode: 'exam',
      marksPerCorrect: mockPattern.marksPerCorrect,
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-5 sm:p-6 border border-blue-900/50 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-orange-300">
            NCVT ITI Welder CBT Examination Pattern
          </span>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'settings' })}
            className="text-xs text-blue-200 hover:text-white inline-flex items-center gap-1"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Edit Pattern</span>
          </button>
        </div>
        <h1 className="text-2xl font-bold">Full CBT Mock Test</h1>
        <p className="text-sm font-gujarati text-blue-100/90">
          સંપૂર્ણ CBT મોક ટેસ્ટ — પરીક્ષા મોડ (સમય મર્યાદા સાથે, નેગેટિવ માર્કિંગ વગર)
        </p>
      </div>

      {/* Pattern Table */}
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            <span>Question Distribution</span>
          </h2>
          <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
            {mockPattern.marksPerCorrect} Marks / Q · No Negative Marking
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 text-xs">
              <tr>
                <th className="px-5 py-3 font-semibold">Subject</th>
                <th className="px-4 py-3 font-semibold text-right">Pattern Qs</th>
                <th className="px-4 py-3 font-semibold text-right">Bank Available</th>
                <th className="px-5 py-3 font-semibold text-right">Marks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {actualAllocations.map((row) => {
                const meta = SUBJECT_META[row.code];
                return (
                  <tr key={row.code} className="text-slate-800 dark:text-slate-200">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold">
                        {meta.nameEn} ({row.code})
                      </div>
                      <div className="text-xs font-gujarati text-slate-500 dark:text-slate-400">
                        {meta.nameGu}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-nums font-semibold">
                      {row.required}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-mono-nums font-semibold ${
                        row.available < row.required
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {row.available}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono-nums">
                      {row.required * mockPattern.marksPerCorrect}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-slate-900/60 font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-slate-700">
              <tr>
                <td className="px-5 py-3.5">Total ({mockPattern.durationMinutes} Minutes)</td>
                <td className="px-4 py-3.5 text-right font-mono-nums">{targetTotal}</td>
                <td className="px-4 py-3.5 text-right font-mono-nums">{actualTotal}</td>
                <td className="px-5 py-3.5 text-right font-mono-nums">
                  {targetTotal * mockPattern.marksPerCorrect}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {counts.total === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            Bundled question bank is loading.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Return to Home to launch the Full CBT Mock Test once bundled questions finish loading.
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
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          {isPartial && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 text-xs sm:text-sm text-orange-800 dark:text-orange-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Some subjects have fewer questions loaded than the full {targetTotal}-question pattern. This mock test will run with{' '}
                <strong className="font-mono-nums">{actualTotal}</strong> available questions ({totalMarks} marks).
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-bold text-slate-900 dark:text-white">
                Exam Language
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { v: 'both', l: 'GU + EN' },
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
                Option Order
              </label>
              <button
                type="button"
                onClick={() => setShuffleOptions((s) => !s)}
                className={`w-full min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                  shuffleOptions
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {shuffleOptions ? 'Shuffle Options: ON' : 'Shuffle Options: OFF'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            className="w-full min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-base flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-5 h-5" />
            <span>
              Begin Full CBT Mock Test ({actualTotal} Qs · {mockPattern.durationMinutes} Min)
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
