import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { BilingualBlock } from '@/src/components/BilingualBlock';
import { FigureImage } from '@/src/components/FigureImage';
import { ImageZoomModal } from '@/src/components/ImageZoomModal';
import { ReportErrorModal } from '@/src/components/ReportErrorModal';
import { getQuestionFigureKeys } from '@/src/data/questionBank';
import {
  filterQuestionsByQidRange,
  parseNumericQid,
  resolveOrderedOptions,
  sortQuestionsByNumericQid,
} from '@/src/services/examEngine';
import type {
  AppScreen,
  AppSettings,
  LanguageMode,
  QidRangeSpec,
  Question,
  ReadModeLaunchConfig,
  ReadingPosition,
  SubjectCode,
} from '@/src/types/cbt';
import { SUBJECT_CODES, SUBJECT_META, SUBJECT_QID_BOUNDS } from '@/src/types/cbt';

interface ReadModeViewProps {
  allQuestions: Question[];
  launch?: ReadModeLaunchConfig;
  lastPosition: ReadingPosition | null;
  readUidSet: Set<string>;
  bookmarkedUids: Set<string>;
  settings: AppSettings;
  onMarkQuestionRead: (uid: string, position: ReadingPosition) => void;
  onToggleBookmark: (item: { uid: string; subject: SubjectCode; qid: string }) => void;
  onNavigate: (screen: AppScreen) => void;
  onNotify?: (msg: string) => void;
  onScrollToTop?: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const ReadModeView: React.FC<ReadModeViewProps> = ({
  allQuestions,
  launch,
  lastPosition,
  readUidSet,
  bookmarkedUids,
  settings,
  onMarkQuestionRead,
  onToggleBookmark,
  onNavigate,
  onNotify,
  onScrollToTop,
}) => {
  const [scope, setScope] = useState<'ALL' | SubjectCode>(() => {
    if (launch?.scope) return launch.scope;
    if (launch?.subjects && launch.subjects.length === 1) return launch.subjects[0];
    if (lastPosition?.scope) return lastPosition.scope;
    return 'ALL';
  });

  const [activeRange, setActiveRange] = useState<QidRangeSpec | undefined>(
    () => launch?.qidRange
  );
  const [customSubjectsFilter, setCustomSubjectsFilter] = useState<SubjectCode[] | undefined>(
    () => launch?.subjects
  );
  const [customUidsFilter, setCustomUidsFilter] = useState<string[] | undefined>(
    () => launch?.customUids
  );

  const [languageMode, setLanguageMode] = useState<LanguageMode>(settings.defaultLanguage);
  const [jumpInput, setJumpInput] = useState('');
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const [reportingQuestion, setReportingQuestion] = useState<Question | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showRangePanel, setShowRangePanel] = useState(false);
  const [rangeFromInput, setRangeFromInput] = useState(() =>
    launch?.qidRange ? String(launch.qidRange.from) : ''
  );
  const [rangeToInput, setRangeToInput] = useState(() =>
    launch?.qidRange ? String(launch.qidRange.to) : ''
  );
  const [rangeError, setRangeError] = useState<string | null>(null);

  const filteredQuestions = useMemo(() => {
    let pool = allQuestions;

    if (customUidsFilter && customUidsFilter.length > 0) {
      const uidSet = new Set(customUidsFilter);
      pool = pool.filter((q) => uidSet.has(q.uid));
      return sortQuestionsByNumericQid(pool);
    }

    if (customSubjectsFilter && customSubjectsFilter.length > 0) {
      const sSet = new Set(customSubjectsFilter);
      pool = pool.filter((q) => sSet.has(q.subject));
    } else if (scope !== 'ALL') {
      pool = pool.filter((q) => q.subject === scope);
    }

    if (activeRange) {
      return filterQuestionsByQidRange(pool, activeRange);
    }

    return sortQuestionsByNumericQid(pool);
  }, [allQuestions, scope, activeRange, customSubjectsFilter, customUidsFilter]);

  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const targetUid = launch?.initialUid || (!launch ? lastPosition?.uid : undefined);
    if (targetUid) {
      const idx = filteredQuestions.findIndex((q) => q.uid === targetUid);
      if (idx >= 0) return idx;
    }
    return 0;
  });

  // Sync currentIndex safely if filteredQuestions shrinks
  useEffect(() => {
    if (currentIndex >= filteredQuestions.length && filteredQuestions.length > 0) {
      setCurrentIndex(0);
    }
  }, [filteredQuestions.length, currentIndex]);

  const currentQuestion = filteredQuestions[currentIndex];

  // Record read question & persist last reading position automatically
  useEffect(() => {
    if (!currentQuestion) return;
    onScrollToTop?.();
    onMarkQuestionRead(currentQuestion.uid, {
      uid: currentQuestion.uid,
      subject: currentQuestion.subject,
      qid: currentQuestion.qid,
      scope: customUidsFilter || activeRange || customSubjectsFilter ? 'ALL' : scope,
      updatedAt: Date.now(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.uid]);

  // Track fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      onNotify?.('Full-screen mode is not supported in this browser window.');
    }
  }, [onNotify]);

  const handlePrev = useCallback(() => {
    setCurrentIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleNext = useCallback(() => {
    setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
  }, [filteredQuestions.length]);

  // Windows / Desktop keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (zoomedImage || reportingQuestion) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if ((e.key === 'b' || e.key === 'B') && currentQuestion) {
        e.preventDefault();
        onToggleBookmark({
          uid: currentQuestion.uid,
          subject: currentQuestion.subject,
          qid: currentQuestion.qid,
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrev, handleNext, currentQuestion, onToggleBookmark, zoomedImage, reportingQuestion]);

  const handleSelectScope = (nextScope: 'ALL' | SubjectCode) => {
    setScope(nextScope);
    setActiveRange(undefined);
    setCustomSubjectsFilter(undefined);
    setCustomUidsFilter(undefined);
    setRangeFromInput('');
    setRangeToInput('');
    setRangeError(null);
    setJumpError(null);
    setCurrentIndex(0);
  };

  const handleJumpToQid = (e: React.FormEvent) => {
    e.preventDefault();
    setJumpError(null);
    const num = parseNumericQid(jumpInput);
    if (num === null) {
      setJumpError('Enter a valid numeric QID (e.g. 45 or 489).');
      return;
    }

    // First try within current filtered list
    const localIdx = filteredQuestions.findIndex((q) => parseNumericQid(q.qid) === num);
    if (localIdx >= 0) {
      setCurrentIndex(localIdx);
      setJumpInput('');
      return;
    }

    // Fallback: search full bank and switch to ALL if found
    const globalMatch = allQuestions.find((q) => parseNumericQid(q.qid) === num);
    if (globalMatch) {
      setScope('ALL');
      setActiveRange(undefined);
      setCustomSubjectsFilter(undefined);
      setCustomUidsFilter(undefined);
      const sortedAll = sortQuestionsByNumericQid(allQuestions);
      const idxInAll = sortedAll.findIndex((q) => q.uid === globalMatch.uid);
      if (idxInAll >= 0) {
        setCurrentIndex(idxInAll);
        setJumpInput('');
        onNotify?.(`Switched to All Subjects to open QID ${num}.`);
        return;
      }
    }

    setJumpError(`QID ${num} is not available in the question bank (missing/excluded ID).`);
  };

  const handleApplyInlineRange = (e: React.FormEvent) => {
    e.preventDefault();
    setRangeError(null);
    const f = parseNumericQid(rangeFromInput);
    const t = parseNumericQid(rangeToInput);
    if (f === null || t === null) {
      setRangeError('Enter valid positive integer From QID and To QID.');
      return;
    }
    if (f > t) {
      setRangeError('From QID cannot be greater than To QID.');
      return;
    }

    const basePool =
      scope === 'ALL'
        ? allQuestions
        : allQuestions.filter((q) => q.subject === scope);
    const matched = filterQuestionsByQidRange(basePool, { from: f, to: t });
    if (matched.length === 0) {
      setRangeError(`No questions found in QID ${f}-${t} for ${scope === 'ALL' ? 'All Subjects' : scope}.`);
      return;
    }

    setCustomUidsFilter(undefined);
    setCustomSubjectsFilter(undefined);
    setActiveRange({ from: f, to: t });
    setCurrentIndex(0);
    setShowRangePanel(false);
  };

  const isBookmarked = currentQuestion ? bookmarkedUids.has(currentQuestion.uid) : false;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 pb-8 md:pb-10 space-y-4">
      {/* Read Mode Header Card */}
      <section className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-4 sm:p-5 border border-blue-900/50 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-orange-300 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              <span>Read Mode · Answer Key Highlighted</span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold mt-0.5">
              {launch?.title ||
                (activeRange
                  ? `Read Mode: QID ${activeRange.from} - ${activeRange.to}`
                  : scope === 'ALL'
                  ? 'Study All Questions (Read Mode)'
                  : `${SUBJECT_META[scope].nameEn} (${scope})`)}
            </h1>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setLanguageMode((prev) =>
                  prev === 'both' ? 'gu' : prev === 'gu' ? 'en' : 'both'
                )
              }
              className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold"
              title="Switch Question Language"
            >
              {languageMode === 'both' ? 'GU + EN' : languageMode === 'gu' ? 'ગુજરાતી' : 'English'}
            </button>

            <button
              type="button"
              onClick={() => setShowRangePanel((v) => !v)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                showRangePanel || activeRange
                  ? 'bg-orange-600 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>QID Range</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Full-Screen Study Mode'}
              className="hidden sm:inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Subject Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleSelectScope('ALL')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
              scope === 'ALL' && !customUidsFilter && !customSubjectsFilter
                ? 'bg-orange-600 text-white'
                : 'bg-blue-950/70 text-blue-100 hover:bg-blue-900'
            }`}
          >
            All ({allQuestions.length})
          </button>
          {SUBJECT_CODES.map((code) => {
            const cnt = allQuestions.filter((q) => q.subject === code).length;
            const active = scope === code && !customUidsFilter && !customSubjectsFilter;
            return (
              <button
                key={code}
                type="button"
                onClick={() => handleSelectScope(code)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-orange-600 text-white'
                    : 'bg-blue-950/70 text-blue-100 hover:bg-blue-900'
                }`}
              >
                {code} ({cnt})
              </button>
            );
          })}
        </div>

        {/* Inline QID Range Selector */}
        {showRangePanel && (
          <form
            onSubmit={handleApplyInlineRange}
            className="rounded-xl bg-blue-950/80 border border-blue-800/80 p-3 space-y-2.5"
          >
            <div className="text-xs text-blue-100 flex flex-wrap items-center justify-between gap-2">
              <span>
                Filter {scope === 'ALL' ? 'All Subjects (1-744)' : `${scope} (${SUBJECT_QID_BOUNDS[scope].min}-${SUBJECT_QID_BOUNDS[scope].max})`} by inclusive QID range:
              </span>
              {activeRange && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveRange(undefined);
                    setRangeFromInput('');
                    setRangeToInput('');
                    setRangeError(null);
                    setCurrentIndex(0);
                  }}
                  className="text-orange-300 underline font-semibold"
                >
                  Clear Range
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                value={rangeFromInput}
                onChange={(e) => setRangeFromInput(e.target.value)}
                placeholder="From QID"
                className="w-28 min-h-[38px] px-3 rounded-lg bg-white text-slate-900 font-mono-nums text-xs font-semibold"
              />
              <span className="text-xs text-blue-200">to</span>
              <input
                type="number"
                min={1}
                value={rangeToInput}
                onChange={(e) => setRangeToInput(e.target.value)}
                placeholder="To QID"
                className="w-28 min-h-[38px] px-3 rounded-lg bg-white text-slate-900 font-mono-nums text-xs font-semibold"
              />
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
              >
                Apply Range
              </button>
            </div>
            {rangeError && <p className="text-xs text-red-300 font-medium">{rangeError}</p>}
          </form>
        )}

        {/* Jump to QID + Read Counter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-blue-800/70">
          <div className="text-xs font-mono-nums text-blue-100">
            {filteredQuestions.length > 0 ? (
              <>
                Question <strong>{currentIndex + 1}</strong> of{' '}
                <strong>{filteredQuestions.length}</strong> · Read Unique:{' '}
                <strong className="text-emerald-300">{readUidSet.size}</strong>/{allQuestions.length}
              </>
            ) : (
              '0 questions in selection'
            )}
          </div>

          <form onSubmit={handleJumpToQid} className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder="Jump to QID..."
              aria-label="Jump to Original QID"
              className="w-32 min-h-[38px] px-3 rounded-lg bg-white text-slate-900 text-xs font-mono-nums font-semibold placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[38px] px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <span>Go</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {jumpError && (
          <div className="text-xs text-orange-200 bg-orange-950/60 border border-orange-700/70 rounded-lg px-3 py-2">
            {jumpError}
          </div>
        )}
      </section>

      {/* Main Question Reader Card */}
      {!currentQuestion ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No matching questions found for this selection.
          </p>
          <button
            type="button"
            onClick={() => handleSelectScope('ALL')}
            className="min-h-[44px] px-5 rounded-xl bg-[#0F294A] text-white text-sm font-semibold"
          >
            Show All Questions
          </button>
        </div>
      ) : (
        <article className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5">
          {/* Meta + Bookmark + Report */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
            <div className="text-slate-600 dark:text-slate-300">
              <strong className="text-[#0F294A] dark:text-blue-300">
                {SUBJECT_META[currentQuestion.subject].nameEn} ({currentQuestion.subject})
              </strong>{' '}
              · Original QID:{' '}
              <span className="font-mono-nums font-bold text-slate-900 dark:text-white">
                {currentQuestion.qid}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onToggleBookmark({
                    uid: currentQuestion.uid,
                    subject: currentQuestion.subject,
                    qid: currentQuestion.qid,
                  })
                }
                className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  isBookmarked
                    ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-700 dark:text-orange-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
              </button>

              <button
                type="button"
                onClick={() => setReportingQuestion(currentQuestion)}
                className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Report Error</span>
              </button>
            </div>
          </div>

          {/* Question Text */}
          <BilingualBlock
            textEn={currentQuestion.questionEn}
            textGu={currentQuestion.questionGu}
            languageMode={languageMode}
            gujaratiSize={settings.gujaratiFontSize}
            englishSize={settings.englishFontSize}
            variant="question"
          />

          {/* Question Figures */}
          {(() => {
            const figKeys = getQuestionFigureKeys(currentQuestion);
            if (figKeys.length === 0) return null;
            return (
              <div className="flex flex-wrap gap-3 pt-1">
                {figKeys.map((figKey, figIdx) => (
                  <FigureImage
                    key={`${currentQuestion.uid}_read_fig_${figIdx}_${figKey}`}
                    figureKey={figKey}
                    alt={`Figure ${figKeys.length > 1 ? `${figIdx + 1} ` : ''}for ${currentQuestion.subject} QID ${currentQuestion.qid}`}
                    onZoom={(src, alt) => setZoomedImage({ src, alt })}
                  />
                ))}
              </div>
            );
          })()}

          {/* All 4 Options with Correct Answer Highlighted in Green */}
          <div className="space-y-3 pt-1">
            {resolveOrderedOptions(currentQuestion).map((entry, idx) => {
              const isCorrect = entry.isCorrect;
              return (
                <div
                  key={`${currentQuestion.uid}_read_opt_${entry.optionId}`}
                  className={`p-3.5 sm:p-4 rounded-xl border flex items-start gap-3.5 ${
                    isCorrect
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg border font-mono-nums text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                      isCorrect
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {OPTION_LETTERS[idx]}
                  </span>

                  <div className="flex-1 min-w-0 space-y-2">
                    {!(
                      entry.imageKey &&
                      /^[A-D]$/.test(entry.textEn.trim()) &&
                      /^[A-D]$/.test(entry.textGu.trim())
                    ) && (
                      <BilingualBlock
                        textEn={entry.textEn}
                        textGu={entry.textGu}
                        languageMode={languageMode}
                        gujaratiSize={settings.gujaratiFontSize}
                        englishSize={settings.englishFontSize}
                        variant="option"
                      />
                    )}
                    {entry.imageKey && (
                      <FigureImage
                        figureKey={entry.imageKey}
                        alt={`Option ${OPTION_LETTERS[idx]} figure`}
                        compact
                        onZoom={(src, alt) => setZoomedImage({ src, alt })}
                      />
                    )}
                  </div>

                  {isCorrect && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0 mt-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Correct Answer</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={handlePrev}
              className="min-h-[46px] px-4 sm:px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-mono-nums text-slate-500 dark:text-slate-400 hidden sm:inline">
              Use ← / → keys on Windows · B to Bookmark
            </span>

            <button
              type="button"
              disabled={currentIndex >= filteredQuestions.length - 1}
              onClick={handleNext}
              className="min-h-[46px] px-5 sm:px-6 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </article>
      )}

      {/* Quick Exit to Search */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'search' })}
          className="text-xs font-semibold text-[#0F294A] dark:text-blue-300 hover:underline"
        >
          Search by Keyword or QID →
        </button>
      </div>

      {zoomedImage && (
        <ImageZoomModal
          src={zoomedImage.src}
          alt={zoomedImage.alt}
          onClose={() => setZoomedImage(null)}
        />
      )}

      {reportingQuestion && (
        <ReportErrorModal
          question={reportingQuestion}
          bankVersion={settings.bankVersion}
          onClose={() => setReportingQuestion(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
