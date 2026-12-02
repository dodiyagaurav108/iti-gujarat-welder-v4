import React from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  CalendarCheck,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FileText,
  Flame,
  History,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  AppScreen,
  AppSettings,
  ExamSession,
  LanguageMode,
  SubjectCode,
} from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

interface HomeViewProps {
  counts: Record<SubjectCode | 'total', number>;
  papersCount: number;
  wrongCount: number;
  bookmarksCount: number;
  resultsCount: number;
  activeSession: ExamSession | null;
  settings: AppSettings;
  onChangeLanguage: (lang: LanguageMode) => void;
  onNavigate: (screen: AppScreen) => void;
  onResumeSession: (sessionId: string) => void;
  onDiscardSession: (sessionId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  counts,
  papersCount,
  wrongCount,
  bookmarksCount,
  resultsCount,
  activeSession,
  settings,
  onChangeLanguage,
  onNavigate,
  onResumeSession,
  onDiscardSession,
}) => {
  const { mockPattern } = settings;
  const mockTotalQ =
    mockPattern.counts.TT +
    mockPattern.counts.WCS +
    mockPattern.counts.ED +
    mockPattern.counts.ES;
  const mockTotalMarks = mockTotalQ * mockPattern.marksPerCorrect;

  const subjectCards: Array<{
    code: SubjectCode;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { code: 'TT', icon: Flame },
    { code: 'ES', icon: BookOpen },
    { code: 'WCS', icon: Calculator },
    { code: 'ED', icon: Compass },
  ];

  const langOptions: Array<{ value: LanguageMode; label: string }> = [
    { value: 'both', label: 'GU + EN' },
    { value: 'gu', label: 'ગુજરાતી' },
    { value: 'en', label: 'English' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 pt-5 pb-24 md:pb-10 space-y-6">
      {/* Hero / Title & Language Selector Strip */}
      <section className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-5 sm:p-6 border border-blue-900/50 dark:border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-orange-300 tracking-wide">
              NCVT / DGT Pattern · Offline Question Bank v{settings.bankVersion}
            </p>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-balance">
              GUJARAT ITI WELDER – OFFLINE CBT EXAM
            </h1>
            <p className="text-sm text-blue-100/85 font-gujarati">
              ગુજરાત આઈ.ટી.આઈ. વેલ્ડર ટ્રેડ · સંપૂર્ણ ઓફલાઈન CBT પરીક્ષા પ્રેક્ટિસ ·{' '}
              <span className="font-mono-nums font-semibold text-white">
                {counts.total}
              </span>{' '}
              Total Questions Loaded
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div
              role="group"
              aria-label="Preferred Language"
              className="inline-flex items-center p-1 rounded-xl bg-blue-950/70 border border-blue-800/70"
            >
              {langOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeLanguage(opt.value)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    settings.defaultLanguage === opt.value
                      ? 'bg-orange-600 text-white'
                      : 'text-blue-100 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interrupted Exam Resume Banner */}
      {activeSession && (
        <section className="rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-300 dark:border-orange-800/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-orange-700 dark:text-orange-400">
              Exam In Progress · Auto-Saved Offline
            </p>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {activeSession.config.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 font-mono-nums">
              Question {activeSession.currentIndex + 1} of {activeSession.items.length} ·{' '}
              {activeSession.items.filter((i) => i.selectedOriginalIndex !== null).length} Answered
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onDiscardSession(activeSession.id)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-4 h-4" />
              <span>Discard</span>
            </button>
            <button
              type="button"
              onClick={() => onResumeSession(activeSession.id)}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>Resume Exam</span>
            </button>
          </div>
        </section>
      )}

      {/* Primary Featured Exam Modes: Full CBT Mock Test & Custom Exam */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 5. Full CBT Mock Test */}
        <button
          type="button"
          onClick={() => onNavigate({ name: 'mock' })}
          className="lg:col-span-7 text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 hover:border-orange-500 dark:hover:border-orange-500 transition-colors flex flex-col justify-between gap-4 group"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                CBT Mock Test Pattern
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                Full CBT Mock Test
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-gujarati">
                સંપૂર્ણ CBT મોક ટેસ્ટ (TT 38 + WCS 6 + ED 6 + ES 25)
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-6 h-6" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-mono-nums">
              {mockTotalQ} Questions · {mockTotalMarks} Marks · {mockPattern.durationMinutes} Min · No Negative
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-orange-600 dark:text-orange-400 whitespace-nowrap">
              <span>Start Mock Test</span>
              <ChevronRight className="w-4 h-4" />
            </span>
          </div>
        </button>

        {/* 6. Custom Exam */}
        <button
          type="button"
          onClick={() => onNavigate({ name: 'custom' })}
          className="lg:col-span-5 text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 hover:border-[#0F294A] dark:hover:border-blue-500 transition-colors flex flex-col justify-between gap-4 group"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#0F294A] dark:text-blue-400">
                Flexible Practice & Exam Builder
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Custom Exam
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-gujarati">
                તમારી પસંદગી મુજબ વિષય, પ્રશ્નો અને સમય નક્કી કરો
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0F294A] dark:text-blue-300 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-6 h-6" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Multi-Subject · Random/QID · Timer · Mode
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F294A] dark:text-blue-400 whitespace-nowrap">
              <span>Configure</span>
              <ChevronRight className="w-4 h-4" />
            </span>
          </div>
        </button>
      </section>

      {/* Subjects Section (Modules 1 - 4) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Subject-Wise Practice & Exam
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
            4 ITI Welder Modules
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {subjectCards.map(({ code, icon: Icon }) => {
            const meta = SUBJECT_META[code];
            const count = counts[code];
            return (
              <button
                key={code}
                type="button"
                onClick={() => onNavigate({ name: 'subject', subject: code })}
                className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-orange-500 dark:hover:border-orange-500 transition-colors flex flex-col justify-between gap-4 min-h-[144px]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                      {code}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {meta.nameEn}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 font-gujarati leading-snug">
                      {meta.nameGu}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#0F294A] dark:text-blue-300 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono-nums">
                    {count} Questions
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Practice, Papers, Bookmarks, Results & Question Bank Management */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          Daily Practice, Revision & Local Tools
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Daily Practice */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'daily' })}
            className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-orange-500 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Daily Practice
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-gujarati mt-0.5">
                  દરરોજ 10, 20, 30 કે કસ્ટમ પ્રશ્નોનો મહાવરો
                </p>
              </div>
              <CalendarCheck className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="font-mono-nums font-medium text-slate-700 dark:text-slate-300">
                10 · 20 · 30 · Custom Qs
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* Bookmarked Questions */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'bookmarks' })}
            className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-orange-500 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Bookmarked Questions
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-gujarati mt-0.5">
                  બુકમાર્ક કરેલા મહત્વના પ્રશ્નોનો ટેસ્ટ
                </p>
              </div>
              <Star className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="font-mono-nums font-medium text-slate-700 dark:text-slate-300">
                {bookmarksCount} Saved
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* 7. Previous Year Papers */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'papers' })}
            className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-[#0F294A] dark:hover:border-blue-500 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Previous Year Papers
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-gujarati mt-0.5">
                  અગાઉના વર્ષના પ્રશ્નપત્રો
                </p>
              </div>
              <FileText className="w-5 h-5 text-[#0F294A] dark:text-blue-300 shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="font-mono-nums font-medium text-slate-700 dark:text-slate-300">
                {papersCount} Papers
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* 8. Wrong Answer Practice */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'wrong' })}
            className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-orange-500 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Wrong Answer Practice
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-gujarati mt-0.5">
                  ખોટા પડેલા પ્રશ્નોનો મહાવરો
                </p>
              </div>
              <RotateCcw className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="font-mono-nums font-medium text-slate-700 dark:text-slate-300">
                {wrongCount} Questions
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* 9. My Exam Results */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'history' })}
            className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-[#0F294A] dark:hover:border-blue-500 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  My Exam Results
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-gujarati mt-0.5">
                  મારા પરીક્ષા પરિણામો
                </p>
              </div>
              <Award className="w-5 h-5 text-[#0F294A] dark:text-blue-300 shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="font-mono-nums font-medium text-slate-700 dark:text-slate-300">
                {resultsCount} Saved
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* 10. Settings */}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'settings' })}
            className="text-left rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 hover:border-[#0F294A] dark:hover:border-blue-500 transition-colors flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Settings
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-gujarati mt-0.5">
                  સેટિંગ્સ અને પ્રશ્ન બેંક વ્યવસ્થાપન
                </p>
              </div>
              <Settings className="w-5 h-5 text-[#0F294A] dark:text-blue-300 shrink-0" />
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-slate-400" />
                <span>Theme, Version & Backup</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>
      </section>

      {/* Mandatory Footer */}
      <footer className="pt-6 border-t border-slate-200 dark:border-slate-800 text-center space-y-1.5">
        <p className="text-xs sm:text-sm font-bold tracking-wide text-[#0F294A] dark:text-blue-300">
          100% FREE | 100% OFFLINE | NO ADS
        </p>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          App Developer: <span className="font-semibold text-slate-900 dark:text-white">Gaurav Dodiya (ITI PORBANDAR)</span>
        </p>
      </footer>
    </div>
  );
};
