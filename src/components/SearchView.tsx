import React, { useMemo, useState } from 'react';
import { BookOpen, Image as ImageIcon, Search, Star, X } from 'lucide-react';
import { getQuestionFigureKeys } from '@/src/data/questionBank';
import { formatDegreeSymbols } from '@/src/services/displayFormat';
import { sortQuestionsByNumericQid } from '@/src/services/examEngine';
import type { AppScreen, Question, SubjectCode } from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface SearchViewProps {
  allQuestions: Question[];
  bookmarkedUids: Set<string>;
  onNavigate: (screen: AppScreen) => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  allQuestions,
  bookmarkedUids,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'ALL' | SubjectCode>('ALL');
  const [onlyWithFigures, setOnlyWithFigures] = useState(false);

  const results = useMemo(() => {
    const trimmed = query.trim();
    const lower = trimmed.toLowerCase();
    const numericOnly = /^\d+$/.test(trimmed);

    const pool = allQuestions.filter((q) => {
      if (subjectFilter !== 'ALL' && q.subject !== subjectFilter) return false;
      if (onlyWithFigures) {
        const hasQFig = getQuestionFigureKeys(q).length > 0;
        const hasOptFig = q.options.some((o) => Boolean(o.imageKey));
        if (!hasQFig && !hasOptFig) return false;
      }
      if (!lower) return true;

      if (String(q.qid).toLowerCase() === lower) return true;
      if (String(q.qid).includes(lower)) return true;
      if ((q.questionEn || '').toLowerCase().includes(lower)) return true;
      if ((q.questionGu || '').toLowerCase().includes(lower)) return true;
      for (const opt of q.options) {
        if ((opt.textEn || '').toLowerCase().includes(lower)) return true;
        if ((opt.textGu || '').toLowerCase().includes(lower)) return true;
      }
      return false;
    });

    const sorted = sortQuestionsByNumericQid(pool);
    if (!numericOnly) return sorted;

    // Place exact QID match at top
    return [...sorted].sort((a, b) => {
      const aExact = a.qid === trimmed ? 0 : 1;
      const bExact = b.qid === trimmed ? 0 : 1;
      return aExact - bExact;
    });
  }, [allQuestions, query, subjectFilter, onlyWithFigures]);

  const handleOpenInReadMode = (question: Question) => {
    onNavigate({
      name: 'read',
      launch: {
        customUids: results.map((r) => r.uid),
        initialUid: question.uid,
        title: query.trim()
          ? `Search: "${query.trim()}" (${results.length} Qs)`
          : subjectFilter === 'ALL'
          ? 'Read Mode (All Questions)'
          : `Read Mode (${subjectFilter})`,
      },
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div>
          <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
            100% Offline Search
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Question Search
          </h1>
          <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-0.5">
            ઓરિજિનલ QID અથવા ગુજરાતી / અંગ્રેજી શબ્દો દ્વારા પ્રશ્ન શોધો અને Read Mode માં ખોલો
          </p>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by QID (e.g. 489) or Gujarati / English keyword..."
            className="w-full min-h-[46px] pl-10 pr-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear Search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Subject & Figure Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubjectFilter('ALL')}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
              subjectFilter === 'ALL'
                ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            All ({allQuestions.length})
          </button>
          {SUBJECT_CODES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setSubjectFilter(code)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
                subjectFilter === code
                  ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {SUBJECT_META[code].shortName} ({code})
            </button>
          ))}
          <button
            type="button"
            onClick={() => setOnlyWithFigures((v) => !v)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors ${
              onlyWithFigures
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>With Figures</span>
          </button>
        </div>

        <div className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
          Showing <strong>{Math.min(results.length, 100)}</strong> of{' '}
          <strong>{results.length}</strong> matching question(s)
        </div>
      </div>

      {/* Matching Results */}
      {results.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No matching questions found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Try another QID or keyword in English or Gujarati, or switch subject filter to All.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {results.slice(0, 100).map((q) => {
            const hasFig =
              getQuestionFigureKeys(q).length > 0 || q.options.some((o) => Boolean(o.imageKey));
            const isBm = bookmarkedUids.has(q.uid);
            return (
              <div
                key={q.uid}
                className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-nums text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-[#0F294A] dark:text-blue-300">
                      {q.subject}
                    </span>
                    <span>· QID: {q.qid}</span>
                    {hasFig && (
                      <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-sans font-semibold">
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Figure</span>
                      </span>
                    )}
                    {isBm && (
                      <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-sans font-semibold">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>Bookmarked</span>
                      </span>
                    )}
                  </div>

                  {q.questionGu && (
                    <p className="text-sm font-gujarati font-medium text-slate-900 dark:text-slate-100 break-words">
                      {formatDegreeSymbols(q.questionGu)}
                    </p>
                  )}
                  {q.questionEn && q.questionEn !== q.questionGu && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 break-words">
                      {formatDegreeSymbols(q.questionEn)}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenInReadMode(q)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Open in Read Mode</span>
                </button>
              </div>
            );
          })}
          {results.length > 100 && (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-2">
              Showing first 100 matches. Refine your keyword or subject filter to narrow down.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
