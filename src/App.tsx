import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookmarksView } from '@/src/components/BookmarksView';
import { BottomNav } from '@/src/components/BottomNav';
import { CustomExamView } from '@/src/components/CustomExamView';
import { DailyPracticeView } from '@/src/components/DailyPracticeView';
import { ExamScreen } from '@/src/components/ExamScreen';
import { HistoryView } from '@/src/components/HistoryView';
import { HomeView } from '@/src/components/HomeView';
import { MockTestIntroView } from '@/src/components/MockTestIntroView';
import { PreviousPapersView } from '@/src/components/PreviousPapersView';
import { ProgressDashboardView } from '@/src/components/ProgressDashboardView';
import { ReadModeView } from '@/src/components/ReadModeView';
import { ResultScreen } from '@/src/components/ResultScreen';
import { ReviewScreen } from '@/src/components/ReviewScreen';
import { SearchView } from '@/src/components/SearchView';
import { SettingsView } from '@/src/components/SettingsView';
import { SubjectQuickStartView } from '@/src/components/SubjectQuickStartView';
import { TopHeader } from '@/src/components/TopHeader';
import { WrongPracticeView } from '@/src/components/WrongPracticeView';
import { resolveAssetUrl } from '@/src/services/assetUrl';
import { syncBuiltInQuestionBank } from '@/src/services/bundledLoader';
import {
  clearBookmarks,
  clearExamResults,
  clearWrongBank,
  commitSubmittedExamSession,
  deleteExamResult,
  deleteExamSession,
  getActiveExamSession,
  getAllQuestions,
  getBookmarkedQuestions,
  getDailyStudyState,
  getEligibleSubjectCounts,
  getExamResultById,
  getExamResults,
  getExamSession,
  getFiguresCount,
  getPreviousPapers,
  getQuestionsByPaper,
  getQuestionsByQidRange,
  getQuestionsBySubjects,
  getQuestionsByUids,
  getReadingProgress,
  getSettings,
  getSubjectCounts,
  getWrongPracticeStats,
  getWrongQuestions,
  initializeDatabase,
  recordDailyStudyActivity,
  recordQuestionRead,
  recordWrongPracticeAttemptStats,
  recordWrongQuestions,
  removeBookmarkQuestion,
  removeWrongQuestion,
  saveDailyStudyTarget,
  saveExamSession,
  saveSettings,
  toggleBookmarkQuestion,
} from '@/src/services/db';
import {
  createExamSession,
  evaluateExamSession,
  evaluateSelectedOption,
} from '@/src/services/examEngine';
import { computePreparationAnalytics } from '@/src/services/progressAnalytics';
import type {
  AppScreen,
  AppSettings,
  BookmarkRecord,
  DailyStudyState,
  ExamConfig,
  ExamResult,
  ExamSession,
  LanguageMode,
  PreviousPaperMeta,
  Question,
  ReadingPosition,
  ReadingProgressState,
  StudentProfile,
  SubjectCode,
  WrongPracticeStats,
  WrongQuestionRecord,
} from '@/src/types/cbt';
import { DEFAULT_SETTINGS } from '@/src/types/cbt';

export default function App() {
  const [ready, setReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [screen, setScreen] = useState<AppScreen>({ name: 'home' });
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [counts, setCounts] = useState<Record<SubjectCode | 'total', number>>({
    TT: 0,
    ES: 0,
    WCS: 0,
    ED: 0,
    total: 0,
  });
  const [eligibleCounts, setEligibleCounts] = useState<Record<SubjectCode | 'total', number>>({
    TT: 0,
    ES: 0,
    WCS: 0,
    ED: 0,
    total: 0,
  });
  const [figuresCount, setFiguresCount] = useState(0);
  const [papers, setPapers] = useState<PreviousPaperMeta[]>([]);
  const [wrongRecords, setWrongRecords] = useState<WrongQuestionRecord[]>([]);
  const [wrongStats, setWrongStats] = useState<WrongPracticeStats>({
    sessionsCompleted: 0,
    totalAttempts: 0,
    totalCorrect: 0,
    totalCleared: 0,
  });
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [activeSession, setActiveSession] = useState<ExamSession | null>(null);
  const [readingProgress, setReadingProgress] = useState<ReadingProgressState>({
    readUids: [],
    lastPosition: null,
  });
  const [dailyStudyState, setDailyStudyState] = useState<DailyStudyState>({
    targetCount: 20,
    logsByDate: {},
  });

  // Active loaded session / result & question lookup map
  const [examSession, setExamSession] = useState<ExamSession | null>(null);
  const [currentResult, setCurrentResult] = useState<ExamResult | null>(null);
  const [questionsMap, setQuestionsMap] = useState<Map<string, Question>>(new Map());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const submittingSessionIdsRef = useRef<Set<string>>(new Set());
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const scrollMainToTop = useCallback(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, []);

  const bookmarkedUids = useMemo(
    () => new Set(bookmarks.map((b) => b.uid)),
    [bookmarks]
  );

  const readUidSet = useMemo(
    () => new Set(readingProgress.readUids),
    [readingProgress.readUids]
  );

  const analytics = useMemo(
    () =>
      computePreparationAnalytics(
        allQuestions,
        results,
        readingProgress.readUids,
        wrongRecords
      ),
    [allQuestions, results, readingProgress.readUids, wrongRecords]
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  const refreshData = useCallback(async () => {
    const [
      loadedSettings,
      loadedAllQuestions,
      loadedCounts,
      loadedEligibleCounts,
      loadedFiguresCount,
      loadedPapers,
      loadedWrong,
      loadedWrongStats,
      loadedBookmarks,
      loadedResults,
      loadedSession,
      loadedReadingProgress,
      loadedDailyStudy,
    ] = await Promise.all([
      getSettings(),
      getAllQuestions(),
      getSubjectCounts(),
      getEligibleSubjectCounts(),
      getFiguresCount(),
      getPreviousPapers(),
      getWrongQuestions(),
      getWrongPracticeStats(),
      getBookmarkedQuestions(),
      getExamResults(),
      getActiveExamSession(),
      getReadingProgress(),
      getDailyStudyState(),
    ]);

    setSettings(loadedSettings);
    setAllQuestions(loadedAllQuestions);
    setCounts(loadedCounts);
    setEligibleCounts(loadedEligibleCounts);
    setFiguresCount(loadedFiguresCount);
    setPapers(loadedPapers);
    setWrongRecords(loadedWrong);
    setWrongStats(loadedWrongStats);
    setBookmarks(loadedBookmarks);
    setResults(loadedResults);
    setActiveSession(loadedSession || null);
    setReadingProgress(loadedReadingProgress);
    setDailyStudyState(loadedDailyStudy);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSplashDone(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await initializeDatabase();
        await syncBuiltInQuestionBank();
        await refreshData();
      } catch {
        try {
          await refreshData();
        } catch {
          // Ignore secondary refresh error
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshData]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  };

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    handleUpdateSettings({ ...settings, theme: nextTheme });
  };

  const handleChangeLanguage = (lang: LanguageMode) => {
    handleUpdateSettings({ ...settings, defaultLanguage: lang });
  };

  const handleUpdateProfile = async (profile: StudentProfile) => {
    await handleUpdateSettings({
      ...settings,
      studentProfile: profile,
    });
    showToast('Student profile saved.');
  };

  const handleUpdateDailyTarget = async (targetCount: number) => {
    const updated = await saveDailyStudyTarget(targetCount);
    setDailyStudyState(updated);
    await handleUpdateSettings({
      ...settings,
      dailyTargetCount: updated.targetCount,
    });
    showToast(`Daily study target updated to ${updated.targetCount} questions.`);
  };

  const handleMarkQuestionRead = useCallback(
    (uid: string, position: ReadingPosition) => {
      recordQuestionRead(uid, position)
        .then((nextProgress) => setReadingProgress(nextProgress))
        .catch(() => {
          // Ignore IDB write failures while browsing
        });
      recordDailyStudyActivity({ readUids: [uid] })
        .then((nextDaily) => setDailyStudyState(nextDaily))
        .catch(() => {
          // Ignore IDB write failures
        });
    },
    []
  );

  const handleToggleBookmark = async (item: {
    uid: string;
    subject: SubjectCode;
    qid: string;
  }) => {
    const isNowBookmarked = await toggleBookmarkQuestion(item);
    const updated = await getBookmarkedQuestions();
    setBookmarks(updated);
    showToast(isNowBookmarked ? 'Question bookmarked.' : 'Bookmark removed.');
  };

  const launchExamWithPool = async (pool: Question[], config: ExamConfig) => {
    if (pool.length === 0) {
      showToast('No questions available for the selected configuration.');
      return;
    }

    const session = createExamSession(
      pool,
      config,
      config.type === 'mock' ? settings.mockPattern : undefined
    );

    if (session.items.length === 0) {
      showToast('No questions matched the selected criteria.');
      return;
    }

    const qMap = new Map<string, Question>();
    for (const q of pool) {
      qMap.set(q.uid, q);
    }

    await saveExamSession(session);
    setQuestionsMap(qMap);
    setExamSession(session);
    setActiveSession(session);
    setScreen({ name: 'exam', sessionId: session.id });
    scrollMainToTop();
  };

  const handleStartExam = async (config: ExamConfig) => {
    const pool = config.paperId
      ? await getQuestionsByPaper(config.paperId)
      : config.qidRange
      ? await getQuestionsByQidRange(config.subjects, config.qidRange)
      : await getQuestionsBySubjects(config.subjects);
    await launchExamWithPool(pool, config);
  };

  const handleStartByUids = async (config: ExamConfig, uids: string[]) => {
    const pool = await getQuestionsByUids(uids);
    await launchExamWithPool(pool, config);
  };

  const handleResumeSession = async (sessionId: string) => {
    const sess = await getExamSession(sessionId);
    if (!sess) {
      showToast('Saved exam session not found.');
      await refreshData();
      return;
    }

    const pool = await getQuestionsByUids(sess.items.map((i) => i.uid));
    const qMap = new Map<string, Question>();
    for (const q of pool) {
      qMap.set(q.uid, q);
    }

    setQuestionsMap(qMap);
    setExamSession(sess);
    setScreen({ name: 'exam', sessionId: sess.id });
    scrollMainToTop();
  };

  const handleDiscardSession = async (sessionId: string) => {
    await deleteExamSession(sessionId);
    setActiveSession(null);
    showToast('Saved exam session discarded.');
  };

  const handlePauseAndExit = async () => {
    await refreshData();
    setScreen({ name: 'home' });
    scrollMainToTop();
  };

  const handleSubmitSession = async (finalSession: ExamSession) => {
    if (submittingSessionIdsRef.current.has(finalSession.id)) return;
    submittingSessionIdsRef.current.add(finalSession.id);

    try {
      const { result, wrongItems, correctUids, attemptedUids } = evaluateExamSession(
        finalSession,
        questionsMap
      );

      const profileSnap: StudentProfile = {
        studentName: (settings.studentProfile?.studentName || '').trim(),
        instituteName: (settings.studentProfile?.instituteName || '').trim(),
        enrollmentNumber: (settings.studentProfile?.enrollmentNumber || '').trim(),
        batch: (settings.studentProfile?.batch || '').trim(),
        trade: (settings.studentProfile?.trade || 'Welder').trim() || 'Welder',
      };

      const savedResult = await commitSubmittedExamSession(finalSession.id, {
        ...result,
        traineeProfile: profileSnap,
      });

      if (wrongItems.length > 0) {
        await recordWrongQuestions(wrongItems);
      }
      if (attemptedUids.length > 0) {
        await recordDailyStudyActivity({ attemptedUids });
      }
      if (finalSession.config.type === 'wrong') {
        let clearedCount = 0;
        if (finalSession.config.removeWrongOnCorrect && correctUids.length > 0) {
          for (const uid of correctUids) {
            await removeWrongQuestion(uid);
            clearedCount++;
          }
        }
        await recordWrongPracticeAttemptStats(
          savedResult.attempted,
          correctUids.length,
          clearedCount
        );
      }

      setCurrentResult(savedResult);
      setExamSession(null);
      await refreshData();
      setScreen({ name: 'result', resultId: savedResult.id });
      scrollMainToTop();
    } finally {
      submittingSessionIdsRef.current.delete(finalSession.id);
    }
  };

  const handleNavigate = async (target: AppScreen) => {
    if (target.name === 'result') {
      const res =
        currentResult?.id === target.resultId
          ? currentResult
          : await getExamResultById(target.resultId);
      if (res) {
        setCurrentResult(res);
      }
    } else if (target.name === 'review') {
      const res =
        currentResult?.id === target.resultId
          ? currentResult
          : await getExamResultById(target.resultId);
      if (res) {
        setCurrentResult(res);
        const uids = res.items.map((i) => i.uid);
        const pool = await getQuestionsByUids(uids);
        const qMap = new Map<string, Question>();
        for (const q of pool) qMap.set(q.uid, q);
        setQuestionsMap(qMap);
      }
    }

    setScreen(target);
    scrollMainToTop();
  };

  const handleRetryWrongFromResult = async (result: ExamResult) => {
    const uids = result.items.map((i) => i.uid);
    const pool = await getQuestionsByUids(uids);
    const qMap = new Map(pool.map((q) => [q.uid, q]));

    const wrongPool: Question[] = [];
    for (const item of result.items) {
      const q = qMap.get(item.uid);
      const { isAttempted, isCorrect } = evaluateSelectedOption(q, item.selectedOriginalIndex);
      if (q && isAttempted && !isCorrect) {
        wrongPool.push(q);
      }
    }

    if (wrongPool.length === 0) {
      showToast('No wrong questions available to retry.');
      return;
    }

    const subjects = Array.from(new Set(wrongPool.map((q) => q.subject)));
    await launchExamWithPool(wrongPool, {
      title: `Retry Wrong (${result.title})`,
      type: 'wrong',
      subjects,
      questionCount: wrongPool.length,
      order: 'random',
      shuffleOptions: true,
      timerMode: 'unlimited',
      durationSeconds: 0,
      languageMode: result.languageMode || settings.defaultLanguage,
      examMode: 'practice',
      marksPerCorrect: result.marksPerCorrect || 2,
      removeWrongOnCorrect: true,
    });
  };

  const handleStartNewExamFromResult = (result: ExamResult) => {
    if (result.type === 'mock') {
      handleNavigate({ name: 'mock' });
    } else if (result.type === 'daily') {
      handleNavigate({ name: 'daily' });
    } else if (result.type === 'bookmarks') {
      handleNavigate({ name: 'bookmarks' });
    } else if (result.type === 'custom') {
      handleNavigate({ name: 'custom' });
    } else if (result.type === 'paper') {
      handleNavigate({ name: 'papers' });
    } else if (result.type === 'wrong') {
      handleNavigate({ name: 'wrong' });
    } else if (result.subjectPerformance.length === 1) {
      handleNavigate({ name: 'subject', subject: result.subjectPerformance[0].subject });
    } else {
      handleNavigate({ name: 'home' });
    }
  };

  if (!ready || !splashDone) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F294A] overflow-hidden select-none">
        <img
          src={resolveAssetUrl('/branding/splash.png')}
          alt="GUJARAT ITI WELDER – OFFLINE CBT EXAM"
          className="max-h-full max-w-full w-auto h-auto object-contain"
        />
      </div>
    );
  }

  const isExamScreen = screen.name === 'exam' && Boolean(examSession);
  const isReviewScreen = screen.name === 'review';

  return (
    <div className="app-shell bg-slate-50 dark:bg-[#09111E] text-slate-900 dark:text-slate-100">
      {toastMsg && (
        <div className="no-print pointer-events-none fixed top-16 right-4 z-50 max-w-sm rounded-xl bg-[#0F294A] text-white px-4 py-3 text-xs sm:text-sm font-medium shadow-xl border border-blue-800">
          {toastMsg}
        </div>
      )}

      {isExamScreen && examSession ? (
        <ExamScreen
          initialSession={examSession}
          questionsMap={questionsMap}
          settings={settings}
          bookmarkedUids={bookmarkedUids}
          onToggleBookmark={handleToggleBookmark}
          onSubmitSession={handleSubmitSession}
          onPauseAndExit={handlePauseAndExit}
          onNotify={showToast}
        />
      ) : (
        <>
          <TopHeader
            screen={screen}
            theme={settings.theme}
            onToggleTheme={handleToggleTheme}
            onNavigate={handleNavigate}
          />

          {screen.name === 'read' ? (
            <ReadModeView
              key={JSON.stringify(screen.launch || 'default')}
              allQuestions={allQuestions}
              launch={screen.launch}
              lastPosition={readingProgress.lastPosition}
              readUidSet={readUidSet}
              bookmarkedUids={bookmarkedUids}
              settings={settings}
              mainScrollRef={mainScrollRef}
              onMarkQuestionRead={handleMarkQuestionRead}
              onToggleBookmark={handleToggleBookmark}
              onNavigate={handleNavigate}
              onNotify={showToast}
              onScrollToTop={scrollMainToTop}
            />
          ) : (
            <main ref={mainScrollRef} className="app-scroll-main">
              {screen.name === 'home' && (
                <HomeView
                  counts={counts}
                  papersCount={papers.length}
                  wrongCount={wrongRecords.length}
                  bookmarksCount={bookmarks.length}
                  resultsCount={results.length}
                  activeSession={activeSession}
                  dailyStudyState={dailyStudyState}
                  analytics={analytics}
                  lastReadPosition={readingProgress.lastPosition}
                  settings={settings}
                  onChangeLanguage={handleChangeLanguage}
                  onNavigate={handleNavigate}
                  onResumeSession={handleResumeSession}
                  onDiscardSession={handleDiscardSession}
                />
              )}

            {screen.name === 'search' && (
              <SearchView
                allQuestions={allQuestions}
                bookmarkedUids={bookmarkedUids}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'progress' && (
              <ProgressDashboardView
                analytics={analytics}
                results={results}
                dailyStudyState={dailyStudyState}
                settings={settings}
                onStartWeakPractice={handleStartByUids}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'subject' && (
              <SubjectQuickStartView
                key={screen.subject}
                subject={screen.subject}
                availableCount={eligibleCounts[screen.subject]}
                totalCount={counts[screen.subject]}
                settings={settings}
                onStartExam={handleStartExam}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'mock' && (
              <MockTestIntroView
                counts={eligibleCounts}
                settings={settings}
                onStartExam={handleStartExam}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'daily' && (
              <DailyPracticeView
                counts={eligibleCounts}
                results={results}
                dailyStudyState={dailyStudyState}
                settings={settings}
                onUpdateDailyTarget={handleUpdateDailyTarget}
                onStartExam={handleStartExam}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'custom' && (
              <CustomExamView
                counts={eligibleCounts}
                allQuestions={allQuestions}
                settings={settings}
                onStartExam={handleStartExam}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'papers' && (
              <PreviousPapersView
                papers={papers}
                settings={settings}
                onStartExam={handleStartExam}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'bookmarks' && (
              <BookmarksView
                bookmarks={bookmarks}
                settings={settings}
                onStartBookmarkExam={handleStartByUids}
                onRemoveBookmark={async (uid) => {
                  await removeBookmarkQuestion(uid);
                  await refreshData();
                }}
                onClearBookmarks={async () => {
                  await clearBookmarks();
                  await refreshData();
                }}
              />
            )}

            {screen.name === 'wrong' && (
              <WrongPracticeView
                wrongRecords={wrongRecords}
                wrongStats={wrongStats}
                results={results}
                allQuestions={allQuestions}
                settings={settings}
                onStartWrongPractice={handleStartByUids}
                onClearWrongBank={async () => {
                  await clearWrongBank();
                  await refreshData();
                }}
                onNavigate={handleNavigate}
              />
            )}

            {screen.name === 'history' && (
              <HistoryView
                results={results}
                settings={settings}
                onUpdateProfile={handleUpdateProfile}
                onNavigate={handleNavigate}
                onRetryWrong={handleRetryWrongFromResult}
                onDeleteResult={async (id) => {
                  await deleteExamResult(id);
                  await refreshData();
                }}
                onClearAllResults={async () => {
                  await clearExamResults();
                  await refreshData();
                }}
                onNotify={showToast}
              />
            )}

            {screen.name === 'settings' && (
              <SettingsView
                settings={settings}
                counts={counts}
                figuresCount={figuresCount}
                onUpdateSettings={handleUpdateSettings}
                onRefreshData={refreshData}
              />
            )}

            {screen.name === 'result' && currentResult && (
              <ResultScreen
                result={currentResult}
                settings={settings}
                onNavigate={handleNavigate}
                onRetryWrong={handleRetryWrongFromResult}
                onStartNewExam={handleStartNewExamFromResult}
                onNotify={showToast}
              />
            )}

            {screen.name === 'review' && currentResult && (
              <ReviewScreen
                result={currentResult}
                initialFilter={screen.filter}
                questionsMap={questionsMap}
                settings={settings}
                bookmarkedUids={bookmarkedUids}
                onToggleBookmark={handleToggleBookmark}
                onNavigate={handleNavigate}
                onNotify={showToast}
              />
            )}
          </main>
          )}

          {!isReviewScreen && (
            <BottomNav screen={screen} onNavigate={handleNavigate} />
          )}
        </>
      )}
    </div>
  );
}
