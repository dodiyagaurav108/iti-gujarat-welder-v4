import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Grid3X3,
  Maximize2,
  Minimize2,
  Pause,
  Send,
  SkipForward,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { BilingualBlock } from '@/src/components/BilingualBlock';
import { FigureImage } from '@/src/components/FigureImage';
import { ImageZoomModal } from '@/src/components/ImageZoomModal';
import { ReportErrorModal } from '@/src/components/ReportErrorModal';
import { getQuestionFigureKeys } from '@/src/data/questionBank';
import { saveExamSession } from '@/src/services/db';
import {
  formatTimeHMS,
  getPaletteStatus,
  resolveOrderedOptions,
} from '@/src/services/examEngine';
import type {
  AppSettings,
  ExamSession,
  LanguageMode,
  Question,
  SubjectCode,
} from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

interface ExamScreenProps {
  initialSession: ExamSession;
  questionsMap: Map<string, Question>;
  settings: AppSettings;
  bookmarkedUids: Set<string>;
  onToggleBookmark: (item: { uid: string; subject: SubjectCode; qid: string }) => void;
  onSubmitSession: (finalSession: ExamSession) => Promise<void>;
  onPauseAndExit: (savedSession: ExamSession) => void;
  onNotify?: (msg: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const ExamScreen: React.FC<ExamScreenProps> = ({
  initialSession,
  questionsMap,
  settings,
  bookmarkedUids,
  onToggleBookmark,
  onSubmitSession,
  onPauseAndExit,
  onNotify,
}) => {
  const [session, setSession] = useState<ExamSession>(initialSession);
  const [languageMode, setLanguageMode] = useState<LanguageMode>(
    initialSession.config.languageMode
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const [reportingOpen, setReportingOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const submittedOnceRef = useRef(false);
  const examScrollRef = useRef<HTMLElement | null>(null);

  const persistNow = useCallback((nextSession: ExamSession) => {
    saveExamSession({ ...nextSession, lastSavedAt: Date.now() }).catch(() => {
      // IndexedDB failure ignored silently to avoid interrupting exam
    });
  }, []);

  const triggerFinalSubmit = useCallback(
    async (targetSession: ExamSession) => {
      if (submittedOnceRef.current) return;
      submittedOnceRef.current = true;
      setSubmitting(true);
      try {
        await onSubmitSession({
          ...targetSession,
          status: 'submitted',
          lastSavedAt: Date.now(),
        });
      } finally {
        setSubmitting(false);
      }
    },
    [onSubmitSession]
  );

  // Timer tick (1s interval) + periodic save every 5s + save on page hide/unload
  useEffect(() => {
    const isTimed = sessionRef.current.config.durationSeconds > 0;
    if (isTimed && sessionRef.current.remainingSeconds <= 0 && sessionRef.current.status === 'in_progress') {
      triggerFinalSubmit(sessionRef.current);
      return;
    }

    const interval = window.setInterval(() => {
      setSession((prev) => {
        if (prev.status !== 'in_progress') return prev;
        const nextElapsed = prev.elapsedSeconds + 1;
        const nextRemaining = isTimed ? Math.max(0, prev.remainingSeconds - 1) : 0;
        const updated: ExamSession = {
          ...prev,
          elapsedSeconds: nextElapsed,
          remainingSeconds: nextRemaining,
          lastSavedAt: Date.now(),
        };

        if (nextElapsed % 5 === 0) {
          persistNow(updated);
        }

        if (isTimed && nextRemaining <= 0) {
          window.setTimeout(() => {
            triggerFinalSubmit(updated);
          }, 0);
        }

        return updated;
      });
    }, 1000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        persistNow(sessionRef.current);
      }
    };

    const onPageHide = () => {
      persistNow(sessionRef.current);
    };

    const onBeforeUnload = () => {
      persistNow(sessionRef.current);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [persistNow, triggerFinalSubmit]);

  const currentItem = session.items[session.currentIndex];
  const currentQuestion = currentItem ? questionsMap.get(currentItem.uid) : undefined;
  const displayedOptions = useMemo(
    () =>
      currentQuestion && currentItem
        ? resolveOrderedOptions(currentQuestion, currentItem.optionOrder)
        : [],
    [currentQuestion, currentItem]
  );

  const updateAndSave = useCallback(
    (updater: (prev: ExamSession) => ExamSession) => {
      setSession((prev) => {
        const next = updater(prev);
        const stamped = { ...next, lastSavedAt: Date.now() };
        persistNow(stamped);
        return stamped;
      });
    },
    [persistNow]
  );

  const goToIndex = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= session.items.length) return;
    updateAndSave((prev) => {
      const items = prev.items.map((it, idx) =>
        idx === targetIdx ? { ...it, visited: true } : it
      );
      return {
        ...prev,
        items,
        currentIndex: targetIdx,
      };
    });
    setPaletteOpen(false);
    if (examScrollRef.current) {
      examScrollRef.current.scrollTop = 0;
    }
  };

  const handleSelectOption = (displayedIdx: number) => {
    const selectedEntry = displayedOptions[displayedIdx];
    if (!currentItem || !selectedEntry) return;
    const originalIdx = selectedEntry.originalIndex;
    updateAndSave((prev) => {
      const items = prev.items.map((it, idx) =>
        idx === prev.currentIndex
          ? { ...it, selectedOriginalIndex: originalIdx, visited: true }
          : it
      );
      return { ...prev, items };
    });
  };

  const handleClearResponse = () => {
    updateAndSave((prev) => {
      const items = prev.items.map((it, idx) =>
        idx === prev.currentIndex ? { ...it, selectedOriginalIndex: null } : it
      );
      return { ...prev, items };
    });
  };

  const handleToggleMark = () => {
    updateAndSave((prev) => {
      const items = prev.items.map((it, idx) =>
        idx === prev.currentIndex ? { ...it, markedForReview: !it.markedForReview } : it
      );
      return { ...prev, items };
    });
  };

  const handleSkip = () => {
    if (session.currentIndex < session.items.length - 1) {
      goToIndex(session.currentIndex + 1);
    }
  };

  const paletteCounts = useMemo(() => {
    let answered = 0;
    let visitedUnanswered = 0;
    let marked = 0;
    let notVisited = 0;
    let totalAttempted = 0;
    let totalUnanswered = 0;
    let totalMarked = 0;
    for (const item of session.items) {
      if (item.selectedOriginalIndex !== null) totalAttempted++;
      else totalUnanswered++;
      if (item.markedForReview) totalMarked++;

      const st = getPaletteStatus(item);
      if (st === 'answered') answered++;
      else if (st === 'visited_unanswered') visitedUnanswered++;
      else if (st === 'marked') marked++;
      else notVisited++;
    }
    return {
      answered,
      visitedUnanswered,
      marked,
      notVisited,
      totalAttempted,
      totalUnanswered,
      totalMarked,
    };
  }, [session.items]);

  const handleToggleLanguage = () => {
    const nextLang: LanguageMode =
      languageMode === 'both' ? 'gu' : languageMode === 'gu' ? 'en' : 'both';
    setLanguageMode(nextLang);
    updateAndSave((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        languageMode: nextLang,
      },
    }));
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial on unsupported browsers
    }
  };

  // Windows & Keyboard CBT Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (zoomedImage) setZoomedImage(null);
        else if (reportingOpen) setReportingOpen(false);
        else if (submitConfirmOpen) setSubmitConfirmOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        return;
      }

      if (zoomedImage || reportingOpen || submitConfirmOpen || paletteOpen) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (session.currentIndex > 0) goToIndex(session.currentIndex - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (session.currentIndex < session.items.length - 1) goToIndex(session.currentIndex + 1);
      } else if (e.key === '1' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        handleSelectOption(0);
      } else if (e.key === '2' || e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (e.key.toLowerCase() === 'b' && e.shiftKey && currentQuestion) {
          onToggleBookmark({
            uid: currentQuestion.uid,
            subject: currentQuestion.subject,
            qid: currentQuestion.qid,
          });
        } else {
          handleSelectOption(1);
        }
      } else if (e.key === '3' || e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleSelectOption(2);
      } else if (e.key === '4' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleSelectOption(3);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMark();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isTimed = session.config.durationSeconds > 0;
  const isLowTime = isTimed && session.remainingSeconds <= 300;
  const isPractice = session.config.examMode === 'practice';

  const palettePanel = useMemo(() => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Question Palette ({session.items.length})
        </h2>
        <button
          type="button"
          onClick={() => setPaletteOpen(false)}
          className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close Palette"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Legend */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <span className="w-4 h-4 rounded bg-emerald-600 shrink-0" />
          <span className="font-mono-nums">Answered ({paletteCounts.answered})</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <span className="w-4 h-4 rounded bg-red-600 shrink-0" />
          <span className="font-mono-nums">Unanswered ({paletteCounts.visitedUnanswered})</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <span className="w-4 h-4 rounded bg-purple-600 shrink-0" />
          <span className="font-mono-nums">Marked ({paletteCounts.marked})</span>
        </div>
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <span className="w-4 h-4 rounded bg-slate-300 dark:bg-slate-700 shrink-0" />
          <span className="font-mono-nums">Not Visited ({paletteCounts.notVisited})</span>
        </div>
      </div>

      {/* Grid of Question Numbers */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2">
          {session.items.map((item, idx) => {
            const st = getPaletteStatus(item);
            const isCurrent = idx === session.currentIndex;

            let colorCls =
              'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700';
            if (st === 'answered') {
              colorCls = 'bg-emerald-600 text-white border-emerald-700';
            } else if (st === 'visited_unanswered') {
              colorCls = 'bg-red-600 text-white border-red-700';
            } else if (st === 'marked') {
              colorCls = 'bg-purple-600 text-white border-purple-700';
            }

            return (
              <button
                key={item.uid}
                type="button"
                onClick={() => goToIndex(idx)}
                className={`min-h-[42px] rounded-lg border font-mono-nums text-sm font-bold flex items-center justify-center relative transition-transform active:scale-95 ${colorCls} ${
                  isCurrent ? 'ring-2 ring-orange-500 ring-offset-2 dark:ring-offset-[#101B2D]' : ''
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Submit Action inside Palette */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setPaletteOpen(false);
            setSubmitConfirmOpen(true);
          }}
          className="w-full min-h-[44px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <Send className="w-4 h-4" />
          <span>Submit Exam</span>
        </button>
      </div>
    </div>
  ), [session.items, session.currentIndex, paletteCounts]);

  if (!currentItem || !currentQuestion) {
    return (
      <main className="app-scroll-main flex items-center justify-center p-6">
        <div className="max-w-xl mx-auto text-center space-y-4">
          <p className="text-base font-bold text-slate-900 dark:text-white">
            Question data unavailable for this session.
          </p>
          <button
            type="button"
            onClick={() => onPauseAndExit(session)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F294A] text-white text-sm font-semibold"
          >
            Return Home
          </button>
        </div>
      </main>
    );
  }

  const subjectMeta = SUBJECT_META[currentQuestion.subject];

  const isBookmarked = bookmarkedUids.has(currentQuestion.uid);

  return (
    <>
      {/* Non-shrinking Exam Top Bar */}
      <header className="shrink-0 z-30 bg-[#0F294A] dark:bg-[#0B192E] text-white border-b border-blue-900/60 dark:border-slate-800 pt-safe">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 py-2 flex items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex-1 min-w-0">
            <div className="text-[11px] sm:text-xs text-orange-300 font-semibold truncate">
              {subjectMeta.shortName} ({currentQuestion.subject}) · QID: {currentQuestion.qid}
            </div>
            <div className="text-xs sm:text-base font-bold font-mono-nums truncate">
              Q {session.currentIndex + 1}/{session.items.length}
              <span className="ml-1.5 text-[11px] sm:text-xs font-sans font-normal text-blue-200">
                {isPractice ? 'Practice' : 'Exam'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Quick Language Toggle */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="min-h-[36px] sm:min-h-[38px] px-1.5 sm:px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] sm:text-xs font-semibold whitespace-nowrap"
              title="Switch Question Language"
            >
              {languageMode === 'both' ? 'GU+EN' : languageMode === 'gu' ? 'GU' : 'EN'}
            </button>

            {/* Timer */}
            <div
              className={`min-h-[36px] sm:min-h-[38px] px-2 sm:px-3 rounded-lg font-mono-nums text-[11px] sm:text-sm font-bold flex items-center gap-1 ${
                isLowTime
                  ? 'bg-red-600 text-white'
                  : 'bg-blue-950/80 text-white border border-blue-800/70'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isTimed
                  ? formatTimeHMS(session.remainingSeconds)
                  : formatTimeHMS(session.elapsedSeconds)}
              </span>
            </div>

            {/* Mobile Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open Question Palette"
              className="lg:hidden min-h-[36px] min-w-[36px] sm:min-h-[38px] px-2 sm:px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center justify-center gap-1"
            >
              <Grid3X3 className="w-4 h-4" />
              <span className="hidden sm:inline">Palette</span>
            </button>

            {/* Save & Pause Exit */}
            <button
              type="button"
              onClick={() => {
                persistNow(session);
                onPauseAndExit(session);
              }}
              aria-label="Save and Pause Exam"
              className="min-h-[36px] min-w-[36px] sm:min-h-[38px] px-2 sm:px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center justify-center gap-1"
              title="Save progress and resume later"
            >
              <Pause className="w-4 h-4" />
              <span className="hidden sm:inline">Save & Exit</span>
            </button>

            {/* Full-Screen CBT Toggle */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Full-Screen CBT Mode'}
              className="hidden sm:flex min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/15 items-center justify-center"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Submit button */}
            <button
              type="button"
              onClick={() => setSubmitConfirmOpen(true)}
              className="min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-bold whitespace-nowrap"
            >
              Submit
            </button>
          </div>
        </div>
      </header>

      {/* Single Main Scroll Container: Question Area + Desktop Palette */}
      <main ref={examScrollRef} className="app-scroll-main">
        <div className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 px-3 sm:px-4 py-4 pb-8">
          {/* Question & Options Stage */}
          <section className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4 min-w-0">
          <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5">
            {/* Meta Line + Report + Bookmark */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span>
                <strong className="text-[#0F294A] dark:text-blue-300">
                  {subjectMeta.nameEn}
                </strong>{' '}
                · Original QID:{' '}
                <span className="font-mono-nums font-semibold text-slate-800 dark:text-slate-200">
                  {currentQuestion.qid}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {currentItem.markedForReview && (
                  <span className="font-semibold text-purple-600 dark:text-purple-400 flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 fill-current" />
                    <span>Marked for Review</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setReportingOpen(true)}
                  aria-label="Report Question Error"
                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Report Error</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onToggleBookmark({
                      uid: currentQuestion.uid,
                      subject: currentQuestion.subject,
                      qid: currentQuestion.qid,
                    })
                  }
                  aria-label={isBookmarked ? 'Remove Bookmark' : 'Bookmark Question'}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                    isBookmarked
                      ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-700 dark:text-orange-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                  <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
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

            {/* Question Figure(s) */}
            {(() => {
              const figKeys = getQuestionFigureKeys(currentQuestion);
              if (figKeys.length === 0) return null;
              return (
                <div className="pt-1 flex flex-wrap gap-3">
                  {figKeys.map((figKey, figIdx) => (
                    <FigureImage
                      key={`${currentQuestion.uid}_fig_${figIdx}_${figKey}`}
                      figureKey={figKey}
                      alt={`Figure ${figKeys.length > 1 ? `${figIdx + 1} ` : ''}for ${currentQuestion.subject} QID ${currentQuestion.qid}`}
                      onZoom={(src, alt) => setZoomedImage({ src, alt })}
                    />
                  ))}
                </div>
              );
            })()}

            {/* 4 Options */}
            <div className="space-y-3 pt-2">
              {displayedOptions.map((entry, dispIdx) => {
                const isSelected = currentItem.selectedOriginalIndex === entry.originalIndex;
                const isCorrectOpt = entry.isCorrect;
                const showPracticeFeedback =
                  isPractice && currentItem.selectedOriginalIndex !== null;

                let containerStyle =
                  'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 hover:border-[#0F294A] dark:hover:border-blue-500';
                let badgeStyle =
                  'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600';

                if (showPracticeFeedback) {
                  if (isCorrectOpt) {
                    containerStyle =
                      'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-600';
                    badgeStyle = 'bg-emerald-600 text-white border-emerald-600';
                  } else if (isSelected && !isCorrectOpt) {
                    containerStyle =
                      'bg-red-50 dark:bg-red-950/40 border-red-500 dark:border-red-600';
                    badgeStyle = 'bg-red-600 text-white border-red-600';
                  }
                } else if (isSelected) {
                  containerStyle =
                    'bg-orange-50 dark:bg-orange-950/35 border-orange-500 dark:border-orange-500';
                  badgeStyle = 'bg-orange-600 text-white border-orange-600';
                }

                return (
                  <div
                    key={`${currentItem.uid}_opt_${entry.optionId}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectOption(dispIdx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectOption(dispIdx);
                      }
                    }}
                    className={`w-full min-h-[56px] p-3.5 sm:p-4 rounded-xl border text-left flex items-start gap-3.5 cursor-pointer transition-colors select-none focus-visible:outline-2 focus-visible:outline-orange-500 ${containerStyle}`}
                  >
                    <span
                      className={`w-8 h-8 rounded-lg border font-mono-nums text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 ${badgeStyle}`}
                    >
                      {OPTION_LETTERS[dispIdx]}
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
                        <div>
                          <FigureImage
                            figureKey={entry.imageKey}
                            alt={`Option ${OPTION_LETTERS[dispIdx]} figure`}
                            compact
                            onZoom={(src, alt) => setZoomedImage({ src, alt })}
                          />
                        </div>
                      )}
                    </div>

                    {showPracticeFeedback && isCorrectOpt && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                    )}
                    {showPracticeFeedback && isSelected && !isCorrectOpt && (
                      <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-1" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop Action Controls */}
          <div className="hidden lg:flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={session.currentIndex === 0}
                onClick={() => goToIndex(session.currentIndex - 1)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={handleClearResponse}
                disabled={currentItem.selectedOriginalIndex === null}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Eraser className="w-4 h-4" />
                <span>Clear Response</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMark}
                className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  currentItem.markedForReview
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>{currentItem.markedForReview ? 'Unmark Review' : 'Mark for Review'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              {session.currentIndex < session.items.length - 1 && (
                <button
                  type="button"
                  onClick={handleSkip}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Skip</span>
                </button>
              )}

              {session.currentIndex < session.items.length - 1 ? (
                <button
                  type="button"
                  onClick={() => goToIndex(session.currentIndex + 1)}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSubmitConfirmOpen(true)}
                  className="min-h-[44px] px-5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold inline-flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  <span>Submit Exam</span>
                </button>
              )}
            </div>
          </div>
          </section>

          {/* Desktop Sidebar Question Palette */}
          <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 min-w-0">
            <div className="lg:sticky lg:top-4 max-h-[calc(100dvh-100px)] rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
              {palettePanel}
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Non-shrinking Bottom Exam Controls */}
      <div className="lg:hidden shrink-0 z-30 bg-white/95 dark:bg-[#0B192E]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 sm:px-3 py-2 pb-safe">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            disabled={session.currentIndex === 0}
            onClick={() => goToIndex(session.currentIndex - 1)}
            aria-label="Previous Question"
            className="min-h-[44px] px-2.5 sm:px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={handleClearResponse}
            disabled={currentItem.selectedOriginalIndex === null}
            aria-label="Clear Response"
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
          >
            <Eraser className="w-4 h-4" />
            <span className="hidden sm:inline">Clear</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMark}
            aria-label="Mark for Review"
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
              currentItem.markedForReview
                ? 'bg-purple-600 text-white border-purple-600'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span className="hidden sm:inline">Mark</span>
          </button>

          <button
            type="button"
            onClick={handleSkip}
            disabled={session.currentIndex >= session.items.length - 1}
            aria-label="Skip Question"
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40"
          >
            <SkipForward className="w-4 h-4" />
            <span className="hidden sm:inline">Skip</span>
          </button>

          {session.currentIndex < session.items.length - 1 ? (
            <button
              type="button"
              onClick={() => goToIndex(session.currentIndex + 1)}
              className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-[#0F294A] dark:bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSubmitConfirmOpen(true)}
              className="min-h-[44px] px-3 sm:px-4 rounded-xl bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Submit</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Palette Slide-over Drawer */}
      {paletteOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 flex justify-end">
          <div className="w-full max-w-sm bg-white dark:bg-[#101B2D] h-full shadow-2xl">
            {palettePanel}
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {submitConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-2xl">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Submit Examination?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-gujarati">
                શું તમે પરીક્ષા સબમિટ કરવા માંગો છો?
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                <div className="text-xs text-emerald-700 dark:text-emerald-300">Attempted</div>
                <div className="text-lg font-bold font-mono-nums text-emerald-800 dark:text-emerald-200">
                  {paletteCounts.totalAttempted}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800">
                <div className="text-xs text-red-700 dark:text-red-300">Unanswered</div>
                <div className="text-lg font-bold font-mono-nums text-red-800 dark:text-red-200">
                  {paletteCounts.totalUnanswered}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800">
                <div className="text-xs text-purple-700 dark:text-purple-300">Marked for Review</div>
                <div className="text-lg font-bold font-mono-nums text-purple-800 dark:text-purple-200">
                  {paletteCounts.totalMarked}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <div className="text-xs text-slate-600 dark:text-slate-300">Not Visited</div>
                <div className="text-lg font-bold font-mono-nums text-slate-900 dark:text-white">
                  {paletteCounts.notVisited}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSubmitConfirmOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => triggerFinalSubmit(session)}
                className="flex-1 min-h-[44px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold"
              >
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tap-to-Zoom Modal */}
      {zoomedImage && (
        <ImageZoomModal
          src={zoomedImage.src}
          alt={zoomedImage.alt}
          onClose={() => setZoomedImage(null)}
        />
      )}

      {/* Report Question Error Modal */}
      {reportingOpen && currentQuestion && (
        <ReportErrorModal
          question={currentQuestion}
          bankVersion={settings.bankVersion}
          onClose={() => setReportingOpen(false)}
          onNotify={onNotify}
        />
      )}
    </>
  );
};
