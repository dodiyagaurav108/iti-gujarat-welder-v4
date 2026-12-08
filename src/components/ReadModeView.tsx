import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Star,
  X,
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
  mainScrollRef: React.RefObject<HTMLElement | null>;
  onMarkQuestionRead: (uid: string, position: ReadingPosition) => void;
  onToggleBookmark: (item: { uid: string; subject: SubjectCode; qid: string }) => void;
  onNavigate: (screen: AppScreen) => void;
  onNotify?: (msg: string) => void;
  onScrollToTop?: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const READ_UI_STORAGE_KEY = 'welder_cbt_read_ui_state_v1';

const QUICK_RANGES: ReadonlyArray<{ label: string; from: number; to: number }> = [
  { label: '1–20', from: 1, to: 20 },
  { label: '21–40', from: 21, to: 40 },
  { label: '41–60', from: 41, to: 60 },
  { label: '480–500', from: 480, to: 500 },
];

interface StoredReadUiState {
  hasConfirmedSelection: boolean;
  isCollapsed: boolean;
  scope: 'ALL' | SubjectCode;
  activeRange?: QidRangeSpec;
  languageMode?: LanguageMode;
}

function loadStoredReadUiState(): StoredReadUiState | null {
  try {
    const raw = window.localStorage.getItem(READ_UI_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReadUiState>;
    const validScope =
      parsed.scope === 'ALL' ||
      parsed.scope === 'TT' ||
      parsed.scope === 'ES' ||
      parsed.scope === 'WCS' ||
      parsed.scope === 'ED'
        ? parsed.scope
        : 'ALL';
    const validRange =
      parsed.activeRange &&
      Number.isInteger(parsed.activeRange.from) &&
      Number.isInteger(parsed.activeRange.to) &&
      parsed.activeRange.from > 0 &&
      parsed.activeRange.from <= parsed.activeRange.to
        ? parsed.activeRange
        : undefined;
    const validLang =
      parsed.languageMode === 'both' ||
      parsed.languageMode === 'gu' ||
      parsed.languageMode === 'en'
        ? parsed.languageMode
        : undefined;
    return {
      hasConfirmedSelection: Boolean(parsed.hasConfirmedSelection),
      isCollapsed: Boolean(parsed.isCollapsed),
      scope: validScope,
      activeRange: validRange,
      languageMode: validLang,
    };
  } catch {
    return null;
  }
}

function saveStoredReadUiState(state: StoredReadUiState): void {
  try {
    window.localStorage.setItem(READ_UI_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore localStorage quota / private browsing errors
  }
}

export const ReadModeView: React.FC<ReadModeViewProps> = ({
  allQuestions,
  launch,
  lastPosition,
  readUidSet,
  bookmarkedUids,
  settings,
  mainScrollRef,
  onMarkQuestionRead,
  onToggleBookmark,
  onNavigate,
  onNotify,
  onScrollToTop,
}) => {
  const initialStored = useMemo(() => loadStoredReadUiState(), []);

  const [scope, setScope] = useState<'ALL' | SubjectCode>(() => {
    if (launch?.scope) return launch.scope;
    if (launch?.subjects && launch.subjects.length === 1) return launch.subjects[0];
    if (initialStored?.hasConfirmedSelection) return initialStored.scope;
    if (lastPosition?.scope) return lastPosition.scope;
    return 'ALL';
  });

  const [activeRange, setActiveRange] = useState<QidRangeSpec | undefined>(() => {
    if (launch?.qidRange) return launch.qidRange;
    if (!launch && initialStored?.hasConfirmedSelection) return initialStored.activeRange;
    return undefined;
  });

  const [customSubjectsFilter, setCustomSubjectsFilter] = useState<SubjectCode[] | undefined>(
    () => launch?.subjects
  );
  const [customUidsFilter, setCustomUidsFilter] = useState<string[] | undefined>(
    () => launch?.customUids
  );

  const [languageMode, setLanguageMode] = useState<LanguageMode>(() => {
    if (!launch && initialStored?.languageMode) return initialStored.languageMode;
    return settings.defaultLanguage;
  });

  // Auto-collapse once user has confirmed selection or launched directly; expand initially when no prior selection exists
  const [isPanelExpanded, setIsPanelExpanded] = useState<boolean>(() => {
    if (launch) return false;
    if (initialStored?.hasConfirmedSelection) return !initialStored.isCollapsed;
    if (lastPosition?.uid) return false;
    return true;
  });

  // Initial setup form inputs (before clicking Start Reading)
  const [setupRangeFrom, setSetupRangeFrom] = useState(() =>
    launch?.qidRange
      ? String(launch.qidRange.from)
      : !launch && initialStored?.activeRange
      ? String(initialStored.activeRange.from)
      : ''
  );
  const [setupRangeTo, setSetupRangeTo] = useState(() =>
    launch?.qidRange
      ? String(launch.qidRange.to)
      : !launch && initialStored?.activeRange
      ? String(initialStored.activeRange.to)
      : ''
  );
  const [setupError, setSetupError] = useState<string | null>(null);

  // Filters Side Drawer state
  const [filtersDrawerOpen, setFiltersDrawerOpen] = useState(false);
  const [draftScope, setDraftScope] = useState<'ALL' | SubjectCode>(scope);
  const [draftLanguage, setDraftLanguage] = useState<LanguageMode>(languageMode);
  const [draftRangeFrom, setDraftRangeFrom] = useState('');
  const [draftRangeTo, setDraftRangeTo] = useState('');
  const [draftJumpQid, setDraftJumpQid] = useState('');
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const [reportingQuestion, setReportingQuestion] = useState<Question | null>(null);

  const subjectCounts = useMemo(() => {
    const map: Record<SubjectCode, number> = { TT: 0, ES: 0, WCS: 0, ED: 0 };
    for (const q of allQuestions) {
      map[q.subject] = (map[q.subject] || 0) + 1;
    }
    return map;
  }, [allQuestions]);

  const computePool = useCallback(
    (
      targetScope: 'ALL' | SubjectCode,
      targetRange?: QidRangeSpec,
      targetSubjects?: SubjectCode[],
      targetUids?: string[]
    ) => {
      let pool = allQuestions;

      if (targetUids && targetUids.length > 0) {
        const uidSet = new Set(targetUids);
        pool = pool.filter((q) => uidSet.has(q.uid));
        return sortQuestionsByNumericQid(pool);
      }

      if (targetSubjects && targetSubjects.length > 0) {
        const sSet = new Set(targetSubjects);
        pool = pool.filter((q) => sSet.has(q.subject));
      } else if (targetScope !== 'ALL') {
        pool = pool.filter((q) => q.subject === targetScope);
      }

      if (targetRange) {
        return filterQuestionsByQidRange(pool, targetRange);
      }

      return sortQuestionsByNumericQid(pool);
    },
    [allQuestions]
  );

  const filteredQuestions = useMemo(
    () => computePool(scope, activeRange, customSubjectsFilter, customUidsFilter),
    [computePool, scope, activeRange, customSubjectsFilter, customUidsFilter]
  );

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

  const scrollToQuestionTop = useCallback(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
    onScrollToTop?.();
  }, [mainScrollRef, onScrollToTop]);

  // Record read question & scroll to top of question whenever currentQuestion changes in reading mode
  useEffect(() => {
    if (isPanelExpanded || !currentQuestion) return;
    scrollToQuestionTop();
    const frame = window.requestAnimationFrame(() => {
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = 0;
      }
    });
    onMarkQuestionRead(currentQuestion.uid, {
      uid: currentQuestion.uid,
      subject: currentQuestion.subject,
      qid: currentQuestion.qid,
      scope: customUidsFilter || activeRange || customSubjectsFilter ? 'ALL' : scope,
      updatedAt: Date.now(),
    });
    return () => window.cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.uid, isPanelExpanded]);

  const handlePrev = useCallback(() => {
    setCurrentIndex((i) => Math.max(0, i - 1));
    scrollToQuestionTop();
  }, [scrollToQuestionTop]);

  const handleNext = useCallback(() => {
    setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1));
    scrollToQuestionTop();
  }, [filteredQuestions.length, scrollToQuestionTop]);

  // Keyboard navigation + Escape handling
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedImage) setZoomedImage(null);
        else if (reportingQuestion) setReportingQuestion(null);
        else if (filtersDrawerOpen) setFiltersDrawerOpen(false);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (zoomedImage || reportingQuestion || filtersDrawerOpen || isPanelExpanded) return;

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
  }, [
    handlePrev,
    handleNext,
    currentQuestion,
    onToggleBookmark,
    zoomedImage,
    reportingQuestion,
    filtersDrawerOpen,
    isPanelExpanded,
  ]);

  const openFiltersDrawer = () => {
    setDraftScope(scope);
    setDraftLanguage(languageMode);
    setDraftRangeFrom(activeRange ? String(activeRange.from) : '');
    setDraftRangeTo(activeRange ? String(activeRange.to) : '');
    setDraftJumpQid('');
    setDrawerError(null);
    setFiltersDrawerOpen(true);
  };

  // Preview count inside initial selection panel
  const setupPreview = useMemo(() => {
    const hasFrom = setupRangeFrom.trim().length > 0;
    const hasTo = setupRangeTo.trim().length > 0;
    if (!hasFrom && !hasTo) {
      return {
        valid: true,
        count: computePool(scope).length,
        range: undefined as QidRangeSpec | undefined,
      };
    }
    if (!hasFrom || !hasTo) {
      return { valid: false, count: 0, range: undefined };
    }
    const f = parseNumericQid(setupRangeFrom);
    const t = parseNumericQid(setupRangeTo);
    if (f === null || t === null || f > t) {
      return { valid: false, count: 0, range: undefined };
    }
    const range = { from: f, to: t };
    return { valid: true, count: computePool(scope, range).length, range };
  }, [setupRangeFrom, setupRangeTo, scope, computePool]);

  const handleStartReadingFromSetup = (e?: React.FormEvent) => {
    e?.preventDefault();
    setSetupError(null);
    const hasFrom = setupRangeFrom.trim().length > 0;
    const hasTo = setupRangeTo.trim().length > 0;
    let nextRange: QidRangeSpec | undefined;

    if (hasFrom || hasTo) {
      const f = parseNumericQid(setupRangeFrom);
      const t = parseNumericQid(setupRangeTo);
      if (f === null || t === null) {
        setSetupError('Enter valid positive integers for From QID and To QID.');
        return;
      }
      if (f > t) {
        setSetupError('From QID cannot be greater than To QID.');
        return;
      }
      const matched = computePool(scope, { from: f, to: t });
      if (matched.length === 0) {
        setSetupError(
          `No questions found in QID ${f}–${t} for ${scope === 'ALL' ? 'All Subjects' : scope}.`
        );
        return;
      }
      nextRange = { from: f, to: t };
    }

    setCustomSubjectsFilter(undefined);
    setCustomUidsFilter(undefined);
    setActiveRange(nextRange);
    setCurrentIndex(0);
    setIsPanelExpanded(false);
    saveStoredReadUiState({
      hasConfirmedSelection: true,
      isCollapsed: true,
      scope,
      activeRange: nextRange,
      languageMode,
    });
    scrollToQuestionTop();
  };

  // Preview count inside Filters Drawer
  const drawerPreview = useMemo(() => {
    const hasFrom = draftRangeFrom.trim().length > 0;
    const hasTo = draftRangeTo.trim().length > 0;
    if (!hasFrom && !hasTo) {
      return { valid: true, count: computePool(draftScope).length };
    }
    if (!hasFrom || !hasTo) {
      return { valid: false, count: 0 };
    }
    const f = parseNumericQid(draftRangeFrom);
    const t = parseNumericQid(draftRangeTo);
    if (f === null || t === null || f > t) {
      return { valid: false, count: 0 };
    }
    return { valid: true, count: computePool(draftScope, { from: f, to: t }).length };
  }, [draftScope, draftRangeFrom, draftRangeTo, computePool]);

  const applyDrawerFilters = (explicitJumpOnly?: boolean) => {
    setDrawerError(null);
    const hasFrom = draftRangeFrom.trim().length > 0;
    const hasTo = draftRangeTo.trim().length > 0;
    let nextScope = draftScope;
    let nextRange: QidRangeSpec | undefined;

    if (!explicitJumpOnly && (hasFrom || hasTo)) {
      const f = parseNumericQid(draftRangeFrom);
      const t = parseNumericQid(draftRangeTo);
      if (f === null || t === null) {
        setDrawerError('Enter valid positive numbers for From QID and To QID.');
        return;
      }
      if (f > t) {
        setDrawerError('From QID cannot be greater than To QID.');
        return;
      }
      const matched = computePool(nextScope, { from: f, to: t });
      if (matched.length === 0) {
        setDrawerError(
          `No questions found in QID ${f}–${t} for ${
            nextScope === 'ALL' ? 'All Subjects' : nextScope
          }.`
        );
        return;
      }
      nextRange = { from: f, to: t };
    } else if (explicitJumpOnly) {
      nextRange = activeRange;
    }

    let targetPool = computePool(nextScope, nextRange);
    let nextIndex = 0;

    // Preserve current position if filter pool did not change (e.g., language-only switch) and no jump QID entered
    const jumpTrim = draftJumpQid.trim();
    if (explicitJumpOnly && !jumpTrim) {
      setDrawerError('Enter a numeric QID to jump to.');
      return;
    }
    if (!jumpTrim) {
      if (
        currentQuestion &&
        nextScope === scope &&
        nextRange?.from === activeRange?.from &&
        nextRange?.to === activeRange?.to &&
        !customUidsFilter &&
        !customSubjectsFilter
      ) {
        const sameIdx = targetPool.findIndex((q) => q.uid === currentQuestion.uid);
        if (sameIdx >= 0) nextIndex = sameIdx;
      }
    } else {
      const jumpNum = parseNumericQid(jumpTrim);
      if (jumpNum === null) {
        setDrawerError('Enter a valid numeric QID to jump (e.g. 45 or 489).');
        return;
      }
      const localIdx = targetPool.findIndex((q) => parseNumericQid(q.qid) === jumpNum);
      if (localIdx >= 0) {
        nextIndex = localIdx;
      } else {
        const globalMatch = allQuestions.find((q) => parseNumericQid(q.qid) === jumpNum);
        if (!globalMatch) {
          setDrawerError(`QID ${jumpNum} is not available in the question bank.`);
          return;
        }
        nextScope = 'ALL';
        nextRange = undefined;
        targetPool = computePool('ALL');
        const idxInAll = targetPool.findIndex((q) => q.uid === globalMatch.uid);
        nextIndex = idxInAll >= 0 ? idxInAll : 0;
        onNotify?.(`Switched to All Subjects to open QID ${jumpNum}.`);
      }
    }

    setScope(nextScope);
    setActiveRange(nextRange);
    setLanguageMode(draftLanguage);
    setCustomSubjectsFilter(undefined);
    setCustomUidsFilter(undefined);
    setCurrentIndex(nextIndex);
    setIsPanelExpanded(false);
    setFiltersDrawerOpen(false);
    setDraftJumpQid('');
    saveStoredReadUiState({
      hasConfirmedSelection: true,
      isCollapsed: true,
      scope: nextScope,
      activeRange: nextRange,
      languageMode: draftLanguage,
    });
    scrollToQuestionTop();
  };

  const isBookmarked = currentQuestion ? bookmarkedUids.has(currentQuestion.uid) : false;

  const progressPct =
    allQuestions.length > 0 ? Math.round((readUidSet.size / allQuestions.length) * 100) : 0;

  const selectedScopeLabel = useMemo(() => {
    if (customUidsFilter && customUidsFilter.length > 0) return 'Filtered';
    if (customSubjectsFilter && customSubjectsFilter.length > 0) {
      return customSubjectsFilter.join('+');
    }
    if (activeRange) {
      return `${scope === 'ALL' ? 'All' : scope} ${activeRange.from}–${activeRange.to}`;
    }
    return scope === 'ALL' ? 'All' : scope;
  }, [customUidsFilter, customSubjectsFilter, activeRange, scope]);

  return (
    <>
      {/* Compact Single-Row Top Toolbar (shown after selection collapses) */}
      {!isPanelExpanded && (
        <div className="no-print shrink-0 z-20 bg-[#0F294A] dark:bg-[#0B192E] text-white border-b border-blue-900/50 dark:border-slate-800">
          <div className="max-w-4xl mx-auto px-3 py-1.5 min-h-[42px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded bg-orange-600 text-white text-[11px] font-bold whitespace-nowrap shrink-0">
                {selectedScopeLabel}
              </span>
              {filteredQuestions.length > 0 && currentQuestion ? (
                <>
                  <span className="font-mono-nums text-xs font-bold whitespace-nowrap">
                    {currentIndex + 1}/{filteredQuestions.length}
                  </span>
                  <span className="font-mono-nums text-xs font-semibold text-orange-300 whitespace-nowrap truncate">
                    QID {currentQuestion.qid}
                  </span>
                </>
              ) : (
                <span className="text-xs text-blue-200 truncate">0 Qs</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="flex items-center gap-1.5"
                title={`Reading progress: ${readUidSet.size} of ${allQuestions.length} (${progressPct}%)`}
              >
                <div className="w-10 sm:w-14 h-1.5 rounded-full bg-blue-950 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-200"
                    style={{ width: `${Math.min(100, progressPct)}%` }}
                  />
                </div>
                <span className="font-mono-nums text-[11px] font-semibold text-emerald-300">
                  {readUidSet.size}/{allQuestions.length}
                </span>
              </div>

              <button
                type="button"
                onClick={openFiltersDrawer}
                aria-label="Open Study Filters"
                className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 active:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Main Scroll Container */}
      <main ref={mainScrollRef} className="app-scroll-main">
        {isPanelExpanded ? (
          <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 pb-8">
            <form
              onSubmit={handleStartReadingFromSetup}
              className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-4 sm:p-6 border border-blue-900/50 dark:border-slate-800 space-y-5 shadow-sm"
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold text-orange-300 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span>Read Mode · Answer Key Highlighted</span>
                </div>
                <h1 className="text-xl font-bold">Select Study Set</h1>
                <p className="text-xs font-gujarati text-blue-100/90">
                  વિષય, ભાષા અને QID રેન્જ પસંદ કરીને વાંચન શરૂ કરો
                </p>
              </div>

              {/* Subject Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-blue-200">
                  Subject
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setScope('ALL');
                      setSetupError(null);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                      scope === 'ALL'
                        ? 'bg-orange-600 text-white'
                        : 'bg-blue-950/75 text-blue-100 hover:bg-blue-900'
                    }`}
                  >
                    All Subjects ({allQuestions.length})
                  </button>
                  {SUBJECT_CODES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setScope(code);
                        setSetupError(null);
                      }}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                        scope === code
                          ? 'bg-orange-600 text-white'
                          : 'bg-blue-950/75 text-blue-100 hover:bg-blue-900'
                      }`}
                    >
                      {SUBJECT_META[code].shortName} ({subjectCounts[code]})
                    </button>
                  ))}
                </div>
              </div>

              {/* Language Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-blue-200">
                  Language
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'both', label: 'Gujarati + English' },
                      { value: 'gu', label: 'Gujarati Only' },
                      { value: 'en', label: 'English Only' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setLanguageMode(opt.value)}
                      className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        languageMode === opt.value
                          ? 'bg-orange-600 text-white'
                          : 'bg-blue-950/75 text-blue-100 hover:bg-blue-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional QID Range */}
              <div className="space-y-2.5 rounded-xl bg-blue-950/60 border border-blue-800/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-blue-200">
                    Custom QID Range (Optional)
                  </label>
                  {(setupRangeFrom || setupRangeTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSetupRangeFrom('');
                        setSetupRangeTo('');
                        setSetupError(null);
                      }}
                      className="text-xs text-orange-300 underline font-semibold"
                    >
                      Clear Range
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={setupRangeFrom}
                    onChange={(e) => {
                      setSetupRangeFrom(e.target.value);
                      setSetupError(null);
                    }}
                    placeholder="From QID"
                    className="w-28 min-h-[40px] px-3 rounded-lg bg-white text-slate-900 font-mono-nums text-xs font-semibold"
                  />
                  <span className="text-xs text-blue-200">to</span>
                  <input
                    type="number"
                    min={1}
                    value={setupRangeTo}
                    onChange={(e) => {
                      setSetupRangeTo(e.target.value);
                      setSetupError(null);
                    }}
                    placeholder="To QID"
                    className="w-28 min-h-[40px] px-3 rounded-lg bg-white text-slate-900 font-mono-nums text-xs font-semibold"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_RANGES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        if (scope !== 'ALL' && scope !== 'TT') {
                          setScope('ALL');
                        }
                        setSetupRangeFrom(String(preset.from));
                        setSetupRangeTo(String(preset.to));
                        setSetupError(null);
                      }}
                      className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-mono-nums font-semibold text-blue-100"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {setupError && (
                <div className="rounded-xl bg-red-950/70 border border-red-700/80 px-3 py-2 text-xs text-red-200 font-medium">
                  {setupError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-xs font-mono-nums text-blue-100">
                  {setupPreview.valid ? (
                    <>
                      Available: <strong className="text-emerald-300">{setupPreview.count}</strong>{' '}
                      question(s)
                    </>
                  ) : (
                    <span className="text-orange-200">Enter valid From and To QID</span>
                  )}
                </div>

                <button
                  type="submit"
                  className="min-h-[48px] px-6 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shadow-lg"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Start Reading</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto px-2.5 sm:px-4 py-2.5 sm:py-4">
            {!currentQuestion ? (
              <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3">
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  No matching questions found for this selection.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={openFiltersDrawer}
                    className="min-h-[42px] px-4 rounded-xl bg-orange-600 text-white text-sm font-semibold"
                  >
                    Open Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScope('ALL');
                      setActiveRange(undefined);
                      setCustomSubjectsFilter(undefined);
                      setCustomUidsFilter(undefined);
                      setCurrentIndex(0);
                      saveStoredReadUiState({
                        hasConfirmedSelection: true,
                        isCollapsed: true,
                        scope: 'ALL',
                        languageMode,
                      });
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F294A] text-white text-sm font-semibold"
                  >
                    Show All Questions
                  </button>
                </div>
              </div>
            ) : (
              <article className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-3 sm:p-5 space-y-3.5">
                {/* Compact Question Meta + Icon Actions */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 text-xs">
                  <div className="text-slate-600 dark:text-slate-300 min-w-0 truncate">
                    <strong className="text-[#0F294A] dark:text-blue-300">
                      {SUBJECT_META[currentQuestion.subject].shortName} ({currentQuestion.subject})
                    </strong>{' '}
                    ·{' '}
                    <span className="font-mono-nums font-bold text-slate-900 dark:text-white">
                      QID {currentQuestion.qid}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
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
                      title={isBookmarked ? 'Remove Bookmark (B)' : 'Bookmark Question (B)'}
                      className={`min-h-[34px] min-w-[34px] px-2 rounded-lg border inline-flex items-center justify-center transition-colors ${
                        isBookmarked
                          ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-600 dark:text-orange-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setReportingQuestion(currentQuestion)}
                      aria-label="Report Question Error"
                      title="Report Question Error"
                      className="min-h-[34px] min-w-[34px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 inline-flex items-center justify-center transition-colors"
                    >
                      <AlertTriangle className="w-4 h-4" />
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
                    <div className="flex flex-wrap gap-2.5">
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
                <div className="space-y-2.5">
                  {resolveOrderedOptions(currentQuestion).map((entry, idx) => {
                    const isCorrect = entry.isCorrect;
                    return (
                      <div
                        key={`${currentQuestion.uid}_read_opt_${entry.optionId}`}
                        className={`p-3 sm:p-3.5 rounded-xl border flex items-start gap-3 ${
                          isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 dark:border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border font-mono-nums text-xs sm:text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            isCorrect
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {OPTION_LETTERS[idx]}
                        </span>

                        <div className="flex-1 min-w-0 space-y-1.5">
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
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="hidden sm:inline">Correct</span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            )}
          </div>
        )}
      </main>

      {/* Fixed Non-Shrinking Previous & Next Bar (immediately above BottomNav on mobile) */}
      {!isPanelExpanded && currentQuestion && (
        <div className="no-print shrink-0 z-20 bg-white/95 dark:bg-[#0B192E]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-3 py-1.5 md:pb-safe">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={handlePrev}
              className="min-h-[40px] px-3.5 sm:px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400 truncate">
              <span className="sm:hidden">
                QID {currentQuestion.qid} · {currentIndex + 1}/{filteredQuestions.length}
              </span>
              <span className="hidden sm:inline">
                QID {currentQuestion.qid} · ← / → keys · B to Bookmark
              </span>
            </span>

            <button
              type="button"
              disabled={currentIndex >= filteredQuestions.length - 1}
              onClick={handleNext}
              className="min-h-[40px] px-4 sm:px-5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Right-Side Filters Drawer (only mounted while open; never leaves invisible overlay) */}
      {filtersDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-black/55 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Read Mode Filters"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFiltersDrawerOpen(false);
          }}
        >
          <div className="w-full max-w-sm h-full bg-white dark:bg-[#101B2D] text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col">
            {/* Drawer Header */}
            <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between pt-safe">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <h2 className="text-base font-bold">Study Filters</h2>
              </div>
              <button
                type="button"
                onClick={() => setFiltersDrawerOpen(false)}
                aria-label="Close Filters Drawer"
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Independently Scrollable Drawer Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-4 space-y-5">
              {/* Reading Progress */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Reading Progress
                  </span>
                  <span className="font-mono-nums font-bold text-emerald-600 dark:text-emerald-400">
                    {readUidSet.size}/{allQuestions.length} ({progressPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all"
                    style={{ width: `${Math.min(100, progressPct)}%` }}
                  />
                </div>
              </div>

              {/* Subjects */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Subject
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftScope('ALL');
                      setDrawerError(null);
                    }}
                    className={`w-full min-h-[40px] px-3.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                      draftScope === 'ALL'
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span>All Subjects</span>
                    <span className="font-mono-nums font-bold">({allQuestions.length})</span>
                  </button>

                  {SUBJECT_CODES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setDraftScope(code);
                        setDrawerError(null);
                      }}
                      className={`w-full min-h-[40px] px-3.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                        draftScope === code
                          ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span>{SUBJECT_META[code].nameEn}</span>
                      <span className="font-mono-nums font-bold">({subjectCounts[code]})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Language */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Language
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { value: 'both', label: 'GU + EN' },
                      { value: 'gu', label: 'ગુજરાતી' },
                      { value: 'en', label: 'English' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftLanguage(opt.value)}
                      className={`min-h-[40px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                        draftLanguage === opt.value
                          ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom QID Range */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Custom QID Range
                  </span>
                  {(draftRangeFrom || draftRangeTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftRangeFrom('');
                        setDraftRangeTo('');
                        setDrawerError(null);
                      }}
                      className="text-xs font-semibold text-orange-600 dark:text-orange-400 underline"
                    >
                      Clear Range
                    </button>
                  )}
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Bounds:{' '}
                  {draftScope === 'ALL'
                    ? '1–744'
                    : `${SUBJECT_QID_BOUNDS[draftScope].min}–${SUBJECT_QID_BOUNDS[draftScope].max}`}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={draftRangeFrom}
                    onChange={(e) => {
                      setDraftRangeFrom(e.target.value);
                      setDrawerError(null);
                    }}
                    placeholder="From QID"
                    className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-nums text-xs font-semibold"
                  />
                  <span className="text-xs text-slate-500">to</span>
                  <input
                    type="number"
                    min={1}
                    value={draftRangeTo}
                    onChange={(e) => {
                      setDraftRangeTo(e.target.value);
                      setDrawerError(null);
                    }}
                    placeholder="To QID"
                    className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-nums text-xs font-semibold"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_RANGES.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        if (draftScope !== 'ALL' && draftScope !== 'TT') {
                          setDraftScope('ALL');
                        }
                        setDraftRangeFrom(String(preset.from));
                        setDraftRangeTo(String(preset.to));
                        setDrawerError(null);
                      }}
                      className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] font-mono-nums font-semibold text-slate-700 dark:text-slate-300 hover:border-orange-400"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400">
                  {drawerPreview.valid
                    ? `Selection match: ${drawerPreview.count} question(s)`
                    : 'Enter valid From and To QID'}
                </div>
              </div>

              {/* Jump to QID */}
              <div className="space-y-2">
                <label
                  htmlFor="drawer-jump-qid"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Jump to Original QID
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="drawer-jump-qid"
                    type="number"
                    min={1}
                    value={draftJumpQid}
                    onChange={(e) => {
                      setDraftJumpQid(e.target.value);
                      setDrawerError(null);
                    }}
                    placeholder="e.g. 45 or 489"
                    className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono-nums text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => applyDrawerFilters(true)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0F294A] hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Go</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Search Link */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFiltersDrawerOpen(false);
                    onNavigate({ name: 'search' });
                  }}
                  className="text-xs font-semibold text-[#0F294A] dark:text-blue-300 hover:underline"
                >
                  Search by Keyword or QID →
                </button>
              </div>

              {drawerError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-medium">
                  {drawerError}
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="shrink-0 p-4 border-t border-slate-200 dark:border-slate-800 pb-safe bg-white dark:bg-[#101B2D]">
              <button
                type="button"
                onClick={() => applyDrawerFilters(false)}
                className="w-full min-h-[46px] rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <span>Apply & Continue</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
    </>
  );
};
