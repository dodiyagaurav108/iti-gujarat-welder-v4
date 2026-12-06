import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Home,
  Loader2,
  Play,
  Printer,
  RotateCcw,
  Share2,
  XCircle,
} from 'lucide-react';
import { ExamReportDocument } from '@/src/components/ExamReportDocument';
import { PdfPreviewModal } from '@/src/components/PdfPreviewModal';
import { APP_INFO } from '@/src/config/appInfo';
import { formatTimeHMS } from '@/src/services/examEngine';
import { downloadPdfReport, sharePdfReport } from '@/src/services/pdfGenerator';
import { resolveEffectiveProfile } from '@/src/services/pdfReportData';
import {
  copyTextToClipboard,
  formatSingleResultShareText,
  shareResultOrReport,
} from '@/src/services/shareAndPdf';
import type { AppScreen, AppSettings, ExamResult } from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

interface ResultScreenProps {
  result: ExamResult;
  settings: AppSettings;
  onNavigate: (screen: AppScreen) => void;
  onRetryWrong: (result: ExamResult) => void;
  onStartNewExam: (result: ExamResult) => void;
  onNotify?: (msg: string) => void;
}

export const ResultScreen: React.FC<ResultScreenProps> = ({
  result,
  settings,
  onNavigate,
  onRetryWrong,
  onStartNewExam,
  onNotify,
}) => {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<'share' | 'download' | null>(null);

  const passed = result.percentage >= 33;
  const profile = resolveEffectiveProfile(
    result,
    result.traineeProfile || settings.studentProfile
  );
  const hasProfile = Boolean(
    profile.studentName ||
      profile.instituteName ||
      profile.enrollmentNumber ||
      profile.batch
  );

  const handleSharePdf = async () => {
    setPdfBusy('share');
    try {
      const outcome = await sharePdfReport(result, profile);
      onNotify?.(outcome.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to generate PDF for sharing.');
    } finally {
      setPdfBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfBusy('download');
    try {
      const outcome = await downloadPdfReport(result, profile);
      onNotify?.(outcome.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to download PDF.');
    } finally {
      setPdfBusy(null);
    }
  };

  const handleShareText = async () => {
    const text = formatSingleResultShareText(result, profile);
    const outcome = await shareResultOrReport({
      title: `${APP_INFO.appName} - ${result.title}`,
      text,
    });
    onNotify?.(outcome.message);
  };

  const handleCopyResult = async () => {
    const text = formatSingleResultShareText(result, profile);
    const ok = await copyTextToClipboard(text);
    onNotify?.(ok ? 'Result summary copied to clipboard.' : 'Clipboard access unavailable.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <>
      {/* Print-Only Government-Institute Style A4 Report */}
      {!previewOpen && (
        <div className="print-only hidden">
          <ExamReportDocument result={result} profileOverride={profile} />
        </div>
      )}

      <div className="no-print max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      {/* Score Overview */}
      <section className="rounded-2xl bg-[#0F294A] dark:bg-[#101F36] text-white p-5 sm:p-7 border border-blue-900/50 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-orange-300">
              Examination Completed · {new Date(result.completedAt).toLocaleString()}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold">{result.title}</h1>
            <p className="text-sm text-blue-100/85 font-mono-nums">
              Time Taken: {formatTimeHMS(result.timeTakenSeconds)} ·{' '}
              {result.examMode === 'practice' ? 'Practice Mode' : 'Exam Mode'}
              {result.qidRange ? ` · QID Range: ${result.qidRange.from}–${result.qidRange.to}` : ''}
            </p>
            {hasProfile && (
              <p className="text-xs text-blue-200 pt-0.5">
                {[
                  profile.studentName,
                  profile.instituteName,
                  profile.enrollmentNumber ? `Enroll: ${profile.enrollmentNumber}` : '',
                  profile.batch ? `Batch: ${profile.batch}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-blue-950/70 border border-blue-800/70 px-6 py-4 text-center shrink-0">
            <div className="text-xs text-blue-200 font-medium">Percentage</div>
            <div
              className={`text-3xl font-bold font-mono-nums mt-0.5 ${
                passed ? 'text-emerald-400' : 'text-orange-400'
              }`}
            >
              {result.percentage}%
            </div>
            <div className="text-xs font-mono-nums text-blue-100 mt-1">
              {result.obtainedMarks} / {result.totalMarks} Marks
            </div>
          </div>
        </div>
      </section>

      {/* Share & PDF Export Bar */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={pdfBusy !== null}
          onClick={handleSharePdf}
          className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
        >
          {pdfBusy === 'share' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Share2 className="w-4 h-4" />
          )}
          <span>{pdfBusy === 'share' ? 'Preparing PDF...' : 'Share PDF'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#0F294A] hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <FileText className="w-4 h-4" />
          <span>Preview PDF</span>
        </button>

        <button
          type="button"
          disabled={pdfBusy !== null}
          onClick={handleDownloadPdf}
          className="min-h-[42px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
        >
          {pdfBusy === 'download' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          <span>{pdfBusy === 'download' ? 'Generating...' : 'Download PDF'}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Printer className="w-4 h-4" />
          <span>Print Result</span>
        </button>

        <button
          type="button"
          onClick={handleShareText}
          className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Share2 className="w-4 h-4" />
          <span>Share Text</span>
        </button>

        <button
          type="button"
          onClick={handleCopyResult}
          className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Copy className="w-4 h-4" />
          <span>Copy Summary</span>
        </button>
      </section>

      {/* Metrics Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Questions</div>
          <div className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white mt-1">
            {result.totalQuestions}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Attempted / Unattempted</div>
          <div className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white mt-1">
            {result.attempted} <span className="text-sm font-normal text-slate-400">/ {result.unattempted}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Correct Answers</span>
          </div>
          <div className="text-2xl font-bold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {result.correct}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5" />
            <span>Wrong Answers</span>
          </div>
          <div className="text-2xl font-bold font-mono-nums text-red-600 dark:text-red-400 mt-1">
            {result.wrong}
          </div>
        </div>
      </section>

      {/* Subject-Wise Performance */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Subject-Wise Performance
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Subject</th>
                <th className="px-3 py-3 font-semibold text-right">Qs</th>
                <th className="px-3 py-3 font-semibold text-right">Correct</th>
                <th className="px-3 py-3 font-semibold text-right">Wrong</th>
                <th className="px-3 py-3 font-semibold text-right">Marks</th>
                <th className="px-5 py-3 font-semibold text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {result.subjectPerformance.map((sp) => (
                <tr key={sp.subject} className="text-slate-800 dark:text-slate-200">
                  <td className="px-5 py-3.5 font-semibold">
                    {SUBJECT_META[sp.subject].nameEn} ({sp.subject})
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono-nums">{sp.total}</td>
                  <td className="px-3 py-3.5 text-right font-mono-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                    {sp.correct}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono-nums text-red-600 dark:text-red-400 font-semibold">
                    {sp.wrong}
                  </td>
                  <td className="px-3 py-3.5 text-right font-mono-nums">
                    {sp.obtainedMarks}/{sp.totalMarks}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono-nums font-bold">
                    {sp.percentage}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Required Result Actions */}
      <section className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() =>
            onNavigate({ name: 'review', resultId: result.id, filter: 'all' })
          }
          className="min-h-[48px] px-4 rounded-xl bg-[#0F294A] hover:bg-blue-900 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Eye className="w-4 h-4" />
          <span>Review All Questions</span>
        </button>

        <button
          type="button"
          disabled={result.wrong === 0}
          onClick={() =>
            onNavigate({ name: 'review', resultId: result.id, filter: 'wrong' })
          }
          className="min-h-[48px] px-4 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 disabled:opacity-40 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <XCircle className="w-4 h-4" />
          <span>Review Wrong Answers ({result.wrong})</span>
        </button>

        <button
          type="button"
          disabled={result.wrong === 0}
          onClick={() => onRetryWrong(result)}
          className="min-h-[48px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retry Wrong Questions</span>
        </button>

        <button
          type="button"
          onClick={() => onStartNewExam(result)}
          className="min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101B2D] text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Play className="w-4 h-4" />
          <span>Start New Exam</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'home' })}
          className="sm:col-span-2 lg:col-span-2 min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101B2D] text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <Home className="w-4 h-4" />
          <span>Return to Home</span>
        </button>
      </section>
      </div>

      {previewOpen && (
        <PdfPreviewModal
          result={result}
          settingsProfile={settings.studentProfile}
          onClose={() => setPreviewOpen(false)}
          onNotify={onNotify}
        />
      )}
    </>
  );
};
