import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  MinusCircle,
  Star,
  XCircle,
} from 'lucide-react';
import { BilingualBlock } from '@/src/components/BilingualBlock';
import { FigureImage } from '@/src/components/FigureImage';
import { ImageZoomModal } from '@/src/components/ImageZoomModal';
import { ReportErrorModal } from '@/src/components/ReportErrorModal';
import { getQuestionFigureKeys } from '@/src/data/questionBank';
import type {
  AppScreen,
  AppSettings,
  ExamResult,
  LanguageMode,
  Question,
  SubjectCode,
} from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

interface ReviewScreenProps {
  result: ExamResult;
  initialFilter: 'all' | 'wrong' | 'correct' | 'unattempted';
  questionsMap: Map<string, Question>;
  settings: AppSettings;
  bookmarkedUids: Set<string>;
  onToggleBookmark: (item: { uid: string; subject: SubjectCode; qid: string }) => void;
  onNavigate: (screen: AppScreen) => void;
  onNotify?: (msg: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  result,
  initialFilter,
  questionsMap,
  settings,
  bookmarkedUids,
  onToggleBookmark,
  onNavigate,
  onNotify,
}) => {
  const [filter, setFilter] = useState(initialFilter);
  const [languageMode, setLanguageMode] = useState<LanguageMode>(
    result.languageMode || settings.defaultLanguage
  );
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt: string } | null>(null);
  const [reportingQuestion, setReportingQuestion] = useState<Question | null>(null);

  const annotatedItems = useMemo(() => {
    return result.items.map((item, idx) => {
      const q = questionsMap.get(item.uid);
      const isAttempted = item.selectedOriginalIndex !== null;
      const isCorrect = Boolean(
        q && isAttempted && item.selectedOriginalIndex === q.correctOptionIndex
      );
      const isWrong = Boolean(
        q && isAttempted && item.selectedOriginalIndex !== q.correctOptionIndex
      );
      return {
        index: idx + 1,
        item,
        question: q,
        isAttempted,
        isCorrect,
        isWrong,
      };
    });
  }, [result.items, questionsMap]);

  const filtered = useMemo(() => {
    return annotatedItems.filter((entry) => {
      if (filter === 'wrong') return entry.isWrong;
      if (filter === 'correct') return entry.isCorrect;
      if (filter === 'unattempted') return !entry.isAttempted;
      return true;
    });
  }, [annotatedItems, filter]);

  return (
    <div className="max-w-4xl mx-auto px-4 pt-5 pb-24 md:pb-12 space-y-5">
      {/* Top Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'result', resultId: result.id })}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            aria-label="Back to Result"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Answer Review
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {result.title} · {result.correct}/{result.totalQuestions} Correct
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            {(
              [
                { v: 'all', l: `All (${result.totalQuestions})` },
                { v: 'wrong', l: `Wrong (${result.wrong})` },
                { v: 'correct', l: `Correct (${result.correct})` },
                { v: 'unattempted', l: `Skipped (${result.unattempted})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.v}
                type="button"
                onClick={() => setFilter(tab.v)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  filter === tab.v
                    ? 'bg-[#0F294A] text-white dark:bg-orange-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.l}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setLanguageMode((prev) =>
                prev === 'both' ? 'gu' : prev === 'gu' ? 'en' : 'both'
              )
            }
            className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {languageMode === 'both' ? 'GU+EN' : languageMode === 'gu' ? 'GU' : 'EN'}
          </button>
        </div>
      </div>

      {/* Review List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
          No questions match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(({ index, item, question, isAttempted, isCorrect }) => {
            if (!question) {
              return (
                <div
                  key={item.uid}
                  className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 text-sm text-slate-500"
                >
                  Q{index} ({item.uid}) — Question data was removed from local bank.
                </div>
              );
            }

            return (
              <article
                key={item.uid}
                className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-mono-nums">
                    <strong className="text-slate-900 dark:text-white">Q{index}</strong> ·{' '}
                    {SUBJECT_META[question.subject].shortName} ({question.subject}) · QID:{' '}
                    {question.qid}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          name: 'read',
                          launch: {
                            scope: question.subject,
                            initialUid: question.uid,
                            title: `Read ${question.subject} QID ${question.qid}`,
                          },
                        })
                      }
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0F294A] dark:hover:border-blue-400 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Read Mode</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReportingQuestion(question)}
                      aria-label="Report Question Error"
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Report</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onToggleBookmark({
                          uid: question.uid,
                          subject: question.subject,
                          qid: question.qid,
                        })
                      }
                      aria-label={bookmarkedUids.has(question.uid) ? 'Remove Bookmark' : 'Bookmark Question'}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                        bookmarkedUids.has(question.uid)
                          ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-500 text-orange-700 dark:text-orange-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-orange-400'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${bookmarkedUids.has(question.uid) ? 'fill-current' : ''}`} />
                      <span>{bookmarkedUids.has(question.uid) ? 'Bookmarked' : 'Bookmark'}</span>
                    </button>

                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Correct</span>
                      </span>
                    ) : isAttempted ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                        <XCircle className="w-4 h-4" />
                        <span>Wrong</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
                        <MinusCircle className="w-4 h-4" />
                        <span>Unattempted</span>
                      </span>
                    )}
                  </div>
                </div>

                <BilingualBlock
                  textEn={question.questionEn}
                  textGu={question.questionGu}
                  languageMode={languageMode}
                  gujaratiSize={settings.gujaratiFontSize}
                  englishSize={settings.englishFontSize}
                  variant="question"
                />

                {(() => {
                  const figKeys = getQuestionFigureKeys(question);
                  if (figKeys.length === 0) return null;
                  return (
                    <div className="flex flex-wrap gap-3">
                      {figKeys.map((figKey, figIdx) => (
                        <FigureImage
                          key={`${question.uid}_rev_fig_${figIdx}_${figKey}`}
                          figureKey={figKey}
                          alt={`Figure ${figKeys.length > 1 ? `${figIdx + 1} ` : ''}for ${question.subject} QID ${question.qid}`}
                          onZoom={(src, alt) => setZoomedImage({ src, alt })}
                        />
                      ))}
                    </div>
                  );
                })()}

                <div className="space-y-2.5 pt-1">
                  {item.optionOrder.map((origIdx, dispIdx) => {
                    const opt = question.options[origIdx];
                    if (!opt) return null;
                    const isSelected = item.selectedOriginalIndex === origIdx;
                    const isCorrectOpt = origIdx === question.correctOptionIndex;

                    let cls =
                      'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800';
                    if (isCorrectOpt) {
                      cls =
                        'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 dark:border-emerald-700';
                    } else if (isSelected && !isCorrectOpt) {
                      cls =
                        'bg-red-50 dark:bg-red-950/35 border-red-500 dark:border-red-700';
                    }

                    return (
                      <div
                        key={`${item.uid}_rev_${dispIdx}`}
                        className={`p-3.5 rounded-xl border flex items-start gap-3 ${cls}`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 font-mono-nums text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 text-slate-800 dark:text-slate-200">
                          {OPTION_LETTERS[dispIdx]}
                        </span>
                        <div className="flex-1 min-w-0 space-y-2">
                          {!(
                            opt.imageKey &&
                            /^[A-D]$/.test(opt.textEn.trim()) &&
                            /^[A-D]$/.test(opt.textGu.trim())
                          ) && (
                            <BilingualBlock
                              textEn={opt.textEn}
                              textGu={opt.textGu}
                              languageMode={languageMode}
                              gujaratiSize={settings.gujaratiFontSize}
                              englishSize={settings.englishFontSize}
                              variant="option"
                            />
                          )}
                          {opt.imageKey && (
                            <FigureImage
                              figureKey={opt.imageKey}
                              alt={`Option ${OPTION_LETTERS[dispIdx]} figure`}
                              compact
                              onZoom={(src, alt) => setZoomedImage({ src, alt })}
                            />
                          )}
                        </div>
                        <div className="shrink-0 text-xs font-semibold">
                          {isCorrectOpt && (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Correct Key
                            </span>
                          )}
                          {isSelected && !isCorrectOpt && (
                            <span className="text-red-700 dark:text-red-400">
                              Your Answer
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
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
    </div>
  );
};
