import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookmarksView } from '@/src/components/BookmarksView';
import { BottomNav } from '@/src/components/BottomNav';
import { CustomExamView } from '@/src/components/CustomExamView';
import { DailyPracticeView } from '@/src/components/DailyPracticeView';
import { ExamScreen } from '@/src/components/ExamScreen';
import { HistoryView } from '@/src/components/HistoryView';
import { HomeView } from '@/src/components/HomeView';
import { MockTestIntroView } from '@/src/components/MockTestIntroView';
import { PreviousPapersView } from '@/src/components/PreviousPapersView';
import { ResultScreen } from '@/src/components/ResultScreen';
import { ReviewScreen } from '@/src/components/ReviewScreen';
import { SettingsView } from '@/src/components/SettingsView';
import { SubjectQuickStartView } from '@/src/components/SubjectQuickStartView';
import { TopHeader } from '@/src/components/TopHeader';
import { WrongPracticeView } from '@/src/components/WrongPracticeView';
import { syncBuiltInQuestionBank } from '@/src/services/bundledLoader';
import {
  clearBookmarks,
  clearExamResults,
  clearWrongBank,
  deleteExamResult,
  deleteExamSession,
  getActiveExamSession,
  getBookmarkedQuestions,
  getEligibleSubjectCounts,
  getExamResultById,
  getExamResults,
  getExamSession,
  getFiguresCount,
  getPreviousPapers,
  getQuestionsByPaper,
  getQuestionsBySubjects,
  getQuestionsByUids,
  getSettings,
  getSubjectCounts,
  getWrongPracticeStats,
  getWrongQuestions,
  initializeDatabase,
  recordWrongPracticeAttemptStats,
  recordWrongQuestions,
  removeBookmarkQuestion,
  removeWrongQuestion,
  saveExamResult,
  saveExamSession,
  saveSettings,
  toggleBookmarkQuestion,
} from '@/src/services/db';
import { createExamSession, evaluateExamSession } from '@/src/services/examEngine';
import type {
  AppScreen,
  AppSettings,
  BookmarkRecord,
  ExamConfig,
  ExamResult,
  ExamSession,
  LanguageMode,
  PreviousPaperMeta,
  Question,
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

  // Active loaded session / result & question lookup map
  const [examSession, setExamSession] = useState<ExamSession | null>(null);
  const [currentResult, setCurrentResult] = useState<ExamResult | null>(null);
  const [questionsMap, setQuestionsMap] = useState<Map<string, Question>>(new Map());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const bookmarkedUids = useMemo(
    () => new Set(bookmarks.map((b) => b.uid)),
    [bookmarks]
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
      loadedCounts,
      loadedEligibleCounts,
      loadedFiguresCount,
      loadedPapers,
      loadedWrong,
      loadedWrongStats,
      loadedBookmarks,
      loadedResults,
      loadedSession,
    ] = await Promise.all([
      getSettings(),
      getSubjectCounts(),
      getEligibleSubjectCounts(),
      getFiguresCount(),
      getPreviousPapers(),
      getWrongQuestions(),
      getWrongPracticeStats(),
      getBookmarkedQuestions(),
      getExamResults(),
      getActiveExamSession(),
    ]);

    setSettings(loadedSettings);
    setCounts(loadedCounts);
    setEligibleCounts(loadedEligibleCounts);
    setFiguresCount(loadedFiguresCount);
    setPapers(loadedPapers);
    setWrongRecords(loadedWrong);
    setWrongStats(loadedWrongStats);
    setBookmarks(loadedBookmarks);
    setResults(loadedResults);
    setActiveSession(loadedSession || null);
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
    window.scrollTo({ top: 0 });
  };

  const handleStartExam = async (config: ExamConfig) => {
    const pool = config.paperId
      ? await getQuestionsByPaper(config.paperId)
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
    window.scrollTo({ top: 0 });
  };

  const handleDiscardSession = async (sessionId: string) => {
    await deleteExamSession(sessionId);
    setActiveSession(null);
    showToast('Saved exam session discarded.');
  };

  const handlePauseAndExit = async () => {
    await refreshData();
    setScreen({ name: 'home' });
    window.scrollTo({ top: 0 });
  };

  const handleSubmitSession = async (finalSession: ExamSession) => {
    const { result, wrongItems, correctUids } = evaluateExamSession(
      finalSession,
      questionsMap
    );

    await saveExamResult(result);
    await deleteExamSession(finalSession.id);

    if (wrongItems.length > 0) {
      await recordWrongQuestions(wrongItems);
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
        result.attempted,
        correctUids.length,
        clearedCount
      );
    }

    setCurrentResult(result);
    setExamSession(null);
    await refreshData();
    setScreen({ name: 'result', resultId: result.id });
    window.scrollTo({ top: 0 });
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
    window.scrollTo({ top: 0 });
  };

  const handleRetryWrongFromResult = async (result: ExamResult) => {
    const uids = result.items.map((i) => i.uid);
    const pool = await getQuestionsByUids(uids);
    const qMap = new Map(pool.map((q) => [q.uid, q]));

    const wrongPool: Question[] = [];
    for (const item of result.items) {
      const q = qMap.get(item.uid);
      if (q && item.selectedOriginalIndex !== null && item.selectedOriginalIndex !== q.correctOptionIndex) {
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
          src="/branding/splash.png"
          alt="GUJARAT ITI WELDER – OFFLINE CBT EXAM"
          className="max-h-full max-w-full w-auto h-auto object-contain"
        />
      </div>
    );
  }

  const isExamScreen = screen.name === 'exam';
  const isReviewScreen = screen.name === 'review';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#09111E] text-slate-900 dark:text-slate-100 overflow-x-hidden">
      {!isExamScreen && (
        <TopHeader
          screen={screen}
          theme={settings.theme}
          onToggleTheme={handleToggleTheme}
          onNavigate={handleNavigate}
        />
      )}

      {toastMsg && (
        <div className="fixed top-16 right-4 z-50 max-w-sm rounded-xl bg-[#0F294A] text-white px-4 py-3 text-xs sm:text-sm font-medium shadow-xl border border-blue-800">
          {toastMsg}
        </div>
      )}

      {screen.name === 'home' && (
        <HomeView
          counts={counts}
          papersCount={papers.length}
          wrongCount={wrongRecords.length}
          bookmarksCount={bookmarks.length}
          resultsCount={results.length}
          activeSession={activeSession}
          settings={settings}
          onChangeLanguage={handleChangeLanguage}
          onNavigate={handleNavigate}
          onResumeSession={handleResumeSession}
          onDiscardSession={handleDiscardSession}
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
          settings={settings}
          onStartExam={handleStartExam}
          onNavigate={handleNavigate}
        />
      )}

      {screen.name === 'custom' && (
        <CustomExamView
          counts={eligibleCounts}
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
          settings={settings}
          onStartWrongPractice={handleStartByUids}
          onClearWrongBank={async () => {
            await clearWrongBank();
            await refreshData();
          }}
        />
      )}

      {screen.name === 'history' && (
        <HistoryView
          results={results}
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

      {screen.name === 'exam' && examSession && (
        <ExamScreen
          initialSession={examSession}
          questionsMap={questionsMap}
          settings={settings}
          bookmarkedUids={bookmarkedUids}
          onToggleBookmark={handleToggleBookmark}
          onSubmitSession={handleSubmitSession}
          onPauseAndExit={handlePauseAndExit}
        />
      )}

      {screen.name === 'result' && currentResult && (
        <ResultScreen
          result={currentResult}
          onNavigate={handleNavigate}
          onRetryWrong={handleRetryWrongFromResult}
          onStartNewExam={handleStartNewExamFromResult}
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
        />
      )}

      {!isExamScreen && !isReviewScreen && (
        <BottomNav screen={screen} onNavigate={handleNavigate} />
      )}
    </div>
  );
}
