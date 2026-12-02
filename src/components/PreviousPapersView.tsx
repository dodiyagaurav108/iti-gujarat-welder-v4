import React, { useState } from 'react';
import { FileText, Play } from 'lucide-react';
import type {
  AppScreen,
  AppSettings,
  ExamConfig,
  ExamMode,
  LanguageMode,
  PreviousPaperMeta,
} from '@/src/types/cbt';
import { computeAutoTimerSeconds } from '@/src/services/examEngine';

interface PreviousPapersViewProps {
  papers: PreviousPaperMeta[];
  settings: AppSettings;
  onStartExam: (config: ExamConfig) => void;
  onNavigate: (screen: AppScreen) => void;
}

export const PreviousPapersView: React.FC<PreviousPapersViewProps> = ({
  papers,
  settings,
  onStartExam,
  onNavigate,
}) => {
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [examMode, setExamMode] = useState<ExamMode>('exam');

  const launchPaper = (paper: PreviousPaperMeta) => {
    onStartExam({
      title: paper.title,
      type: 'paper',
      subjects: paper.subjects,
      questionCount: paper.questionCount,
      order: 'sequential',
      shuffleOptions: false,
      timerMode: examMode === 'exam' ? 'auto' : 'unlimited',
      durationSeconds: examMode === 'exam' ? computeAutoTimerSeconds(paper.questionCount) : 0,
      languageMode,
      examMode,
      marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
      paperId: paper.id,
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
            Previous Year Question Sets
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            Previous Year Papers
          </h1>
          <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-1">
            અગાઉના વર્ષના AITT / NCVT પ્રશ્નપત્રો
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            {(['exam', 'practice'] as ExamMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setExamMode(m)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  examMode === m
                    ? 'bg-[#0F294A] text-white dark:bg-orange-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'exam' ? 'Exam' : 'Practice'}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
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
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  languageMode === opt.v
                    ? 'bg-[#0F294A] text-white dark:bg-orange-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {papers.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-bold text-slate-900 dark:text-white">
              No Previous Year Papers Included Yet
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Previous year AITT / NCVT papers will be distributed directly inside future APK updates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'home' })}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <span>Back to Home</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {papers.map((paper) => (
            <div
              key={paper.id}
              className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {paper.subjects.join(' · ')}
                  {paper.year ? ` · ${paper.year}` : ''}
                  {paper.shift ? ` · ${paper.shift}` : ''}
                </div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {paper.title}
                </h2>
                <p className="text-sm font-mono-nums text-slate-600 dark:text-slate-300">
                  {paper.questionCount} Questions
                </p>
              </div>
              <button
                type="button"
                onClick={() => launchPaper(paper)}
                className="w-full min-h-[44px] rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Start Paper ({examMode === 'exam' ? 'Exam' : 'Practice'})</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
