import React, { useEffect, useMemo, useState } from 'react';
import { Image as ImageIcon, Play, RotateCcw, Star, Trash2 } from 'lucide-react';
import { getQuestionFigureKeys } from '@/src/data/questionBank';
import { getQuestionsByUids } from '@/src/services/db';
import { formatDegreeSymbols } from '@/src/services/displayFormat';
import { computeAutoTimerSeconds } from '@/src/services/examEngine';
import type {
  AppSettings,
  BookmarkRecord,
  ExamConfig,
  ExamMode,
  LanguageMode,
  Question,
  QuestionOrder,
  SubjectCode,
  TimerMode,
} from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface BookmarksViewProps {
  bookmarks: BookmarkRecord[];
  settings: AppSettings;
  onStartBookmarkExam: (config: ExamConfig, uids: string[]) => void;
  onRemoveBookmark: (uid: string) => void;
  onClearBookmarks: () => void;
}

export const BookmarksView: React.FC<BookmarksViewProps> = ({
  bookmarks,
  settings,
  onStartBookmarkExam,
  onRemoveBookmark,
  onClearBookmarks,
}) => {
  const [filterSubject, setFilterSubject] = useState<'ALL' | SubjectCode>('ALL');
  const [countMode, setCountMode] = useState<'all' | 'custom' | number>('all');
  const [customCount, setCustomCount] = useState('15');
  const [examMode, setExamMode] = useState<ExamMode>('practice');
  const [order, setOrder] = useState<QuestionOrder>('random');
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [timerMode, setTimerMode] = useState<TimerMode>('unlimited');
  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [confirmClear, setConfirmClear] = useState(false);
  const [questionsMap, setQuestionsMap] = useState<Map<string, Question>>(new Map());

  useEffect(() => {
    let active = true;
    const uids = bookmarks.map((b) => b.uid);
    if (uids.length === 0) {
      setQuestionsMap(new Map());
      return;
    }
    getQuestionsByUids(uids)
      .then((list) => {
        if (!active) return;
        setQuestionsMap(new Map(list.map((q) => [q.uid, q])));
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [bookmarks]);

  const countsBySubj = useMemo(() => {
    const map: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };
    for (const b of bookmarks) {
      map[b.subject] = (map[b.subject] || 0) + 1;
    }
    return map;
  }, [bookmarks]);

  const filteredBookmarks = useMemo(() => {
    if (filterSubject === 'ALL') return bookmarks;
    return bookmarks.filter((b) => b.subject === filterSubject);
  }, [bookmarks, filterSubject]);

  const maxCount = filteredBookmarks.length;
  let effectiveCount = maxCount;
  if (typeof countMode === 'number') {
    effectiveCount = Math.min(countMode, maxCount);
  } else if (countMode === 'custom') {
    const parsed = parseInt(customCount, 10);
    effectiveCount = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, maxCount) : 0;
  }

  const handleStart = () => {
    if (effectiveCount <= 0 || filteredBookmarks.length === 0) return;
    const subjects =
      filterSubject === 'ALL'
        ? Array.from(new Set(filteredBookmarks.map((b) => b.subject)))
        : [filterSubject];

    onStartBookmarkExam(
      {
        title:
          filterSubject === 'ALL'
            ? 'Bookmarked Questions Exam'
            : `Bookmarked Questions (${filterSubject})`,
        type: 'bookmarks',
        subjects,
        questionCount: effectiveCount,
        order,
        shuffleOptions,
        timerMode,
        durationSeconds: timerMode === 'auto' ? computeAutoTimerSeconds(effectiveCount) : 0,
        languageMode,
        examMode,
        marksPerCorrect: settings.mockPattern.marksPerCorrect || 2,
      },
      filteredBookmarks.map((b) => b.uid)
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-2">
        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          Saved Revision Bank
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Bookmarked Questions
        </h1>
        <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300">
          બુકમાર્ક કરેલા મહત્વપૂર્ણ પ્રશ્નોનો કસ્ટમ અભ્યાસ અને પરીક્ષા કરો
        </p>
        <p className="text-sm font-mono-nums text-slate-500 dark:text-slate-400 pt-1">
          Total Bookmarked: <strong className="text-slate-900 dark:text-white">{bookmarks.length}</strong> Questions
        </p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <Star className="w-10 h-10 text-orange-500 mx-auto" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No Bookmarked Questions Yet
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Tap the Bookmark button on any question during an exam, practice session, or answer review to save it here for quick custom tests.
          </p>
        </div>
      ) : (
        <>
          {/* Custom Exam Builder from Bookmarks */}
          <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Start Custom Exam from Bookmarks
            </h2>

            {/* Subject Filter */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Filter by Subject
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setFilterSubject('ALL')}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                    filterSubject === 'ALL'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  All ({bookmarks.length})
                </button>
                {SUBJECT_CODES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    disabled={countsBySubj[code] === 0}
                    onClick={() => setFilterSubject(code)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                      countsBySubj[code] === 0
                        ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                        : filterSubject === code
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {SUBJECT_META[code].shortName} ({countsBySubj[code]})
                  </button>
                ))}
              </div>
            </div>

            {/* Question Count */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Number of Questions
              </label>
              <div className="flex flex-wrap gap-2">
                {[10, 20, 30]
                  .filter((n) => n < maxCount)
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCountMode(n)}
                      className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-mono-nums font-semibold border transition-colors ${
                        countMode === n
                          ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setCountMode('custom')}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                    countMode === 'custom'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Custom
                </button>
                <button
                  type="button"
                  onClick={() => setCountMode('all')}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                    countMode === 'all'
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  All ({maxCount})
                </button>
              </div>
              {countMode === 'custom' && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={1}
                    max={maxCount}
                    value={customCount}
                    onChange={(e) => setCustomCount(e.target.value)}
                    className="w-32 min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-nums text-sm text-slate-900 dark:text-white"
                  />
                  <span className="text-xs text-slate-500 font-mono-nums">Max {maxCount}</span>
                </div>
              )}
            </div>

            {/* Mode, Order, Timer, Language */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Mode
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
                  Order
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
                  Timer & Shuffle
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

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={effectiveCount <= 0}
                onClick={handleStart}
                className="flex-1 min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-5 h-5" />
                <span>
                  Start Bookmarked {examMode === 'practice' ? 'Practice' : 'Exam'} ({effectiveCount} Qs)
                </span>
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear All</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearBookmarks();
                    setConfirmClear(false);
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Confirm Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Saved Questions List */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">
              Saved Questions ({filteredBookmarks.length})
            </h2>
            {filteredBookmarks.map((b) => {
              const q = questionsMap.get(b.uid);
              const figCount = q ? getQuestionFigureKeys(q).length : 0;
              return (
                <div
                  key={b.uid}
                  className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                      <span className="font-bold text-[#0F294A] dark:text-blue-300">
                        {b.subject}
                      </span>
                      <span>· QID: {b.qid}</span>
                      {figCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400 font-sans font-semibold">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Figure</span>
                        </span>
                      )}
                    </div>
                    {q ? (
                      <>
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
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">Loading question...</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(b.uid)}
                    aria-label="Remove Bookmark"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-orange-600 dark:text-orange-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
