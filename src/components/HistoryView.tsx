import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Check,
  Download,
  Eye,
  FileText,
  Filter,
  Loader2,
  Printer,
  RotateCcw,
  Share2,
  Trash2,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import { PdfPreviewModal } from '@/src/components/PdfPreviewModal';
import { APP_INFO } from '@/src/config/appInfo';
import { formatTimeHMS } from '@/src/services/examEngine';
import { downloadPdfReport, sharePdfReport } from '@/src/services/pdfGenerator';
import { resolveEffectiveProfile } from '@/src/services/pdfReportData';
import {
  downloadPerformancePdf,
  formatAllResultsShareText,
  formatSingleResultShareText,
  shareResultOrReport,
} from '@/src/services/shareAndPdf';
import type {
  AppScreen,
  AppSettings,
  ExamResult,
  StudentProfile,
  SubjectCode,
} from '@/src/types/cbt';
import { DEFAULT_STUDENT_PROFILE, SUBJECT_CODES, SUBJECT_META } from '@/src/types/cbt';

interface HistoryViewProps {
  results: ExamResult[];
  settings: AppSettings;
  onUpdateProfile: (profile: StudentProfile) => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
  onRetryWrong: (result: ExamResult) => void;
  onDeleteResult: (id: string) => void;
  onClearAllResults: () => void;
  onNotify?: (msg: string) => void;
}

type DateFilterPreset = 'all' | 'today' | '7d' | '30d' | 'custom';

export const HistoryView: React.FC<HistoryViewProps> = ({
  results,
  settings,
  onUpdateProfile,
  onNavigate,
  onRetryWrong,
  onDeleteResult,
  onClearAllResults,
  onNotify,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState<'ALL' | SubjectCode>('ALL');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [profileDraft, setProfileDraft] = useState<StudentProfile>(
    settings.studentProfile || DEFAULT_STUDENT_PROFILE
  );
  const [profileSaved, setProfileSaved] = useState(false);
  const [previewResult, setPreviewResult] = useState<ExamResult | null>(null);
  const [busyCardPdf, setBusyCardPdf] = useState<string | null>(null);

  const filteredResults = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const thirtyDaysAgo = startOfToday - 29 * 24 * 60 * 60 * 1000;

    const customStart = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const customEnd = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

    return results.filter((r) => {
      if (subjectFilter !== 'ALL') {
        const hasSubj = r.subjectPerformance.some((s) => s.subject === subjectFilter);
        if (!hasSubj) return false;
      }

      if (datePreset === 'today' && r.completedAt < startOfToday) return false;
      if (datePreset === '7d' && r.completedAt < sevenDaysAgo) return false;
      if (datePreset === '30d' && r.completedAt < thirtyDaysAgo) return false;
      if (datePreset === 'custom') {
        if (customStart && r.completedAt < customStart) return false;
        if (customEnd && r.completedAt > customEnd) return false;
      }
      return true;
    });
  }, [results, subjectFilter, datePreset, fromDate, toDate]);

  const filterLabel = useMemo(() => {
    const subjPart = subjectFilter === 'ALL' ? 'All Subjects' : SUBJECT_META[subjectFilter].nameEn;
    let datePart = 'All Dates';
    if (datePreset === 'today') datePart = 'Today';
    else if (datePreset === '7d') datePart = 'Last 7 Days';
    else if (datePreset === '30d') datePart = 'Last 30 Days';
    else if (datePreset === 'custom') {
      datePart = `${fromDate || '...'} to ${toDate || '...'}`;
    }
    return `${subjPart} · ${datePart}`;
  }, [subjectFilter, datePreset, fromDate, toDate]);

  const summary = useMemo(() => {
    if (filteredResults.length === 0) {
      return {
        totalExams: 0,
        avgPct: 0,
        highestPct: 0,
        highestTitle: '',
        totalCorrect: 0,
        totalQuestions: 0,
        subjectAgg: [] as Array<{
          subject: SubjectCode;
          total: number;
          correct: number;
          wrong: number;
          percentage: number;
        }>,
        trend: [] as ExamResult[],
      };
    }

    const sumPct = filteredResults.reduce((s, r) => s + r.percentage, 0);
    const avgPct = Math.round((sumPct / filteredResults.length) * 10) / 10;

    let highest = filteredResults[0];
    for (const r of filteredResults) {
      if (r.percentage > highest.percentage) highest = r;
    }

    const totalCorrect = filteredResults.reduce((s, r) => s + r.correct, 0);
    const totalQuestions = filteredResults.reduce((s, r) => s + r.totalQuestions, 0);

    const subjMap: Record<SubjectCode, { total: number; correct: number; wrong: number }> = {
      TT: { total: 0, correct: 0, wrong: 0 },
      ES: { total: 0, correct: 0, wrong: 0 },
      WCS: { total: 0, correct: 0, wrong: 0 },
      ED: { total: 0, correct: 0, wrong: 0 },
    };

    for (const r of filteredResults) {
      for (const sp of r.subjectPerformance) {
        subjMap[sp.subject].total += sp.total;
        subjMap[sp.subject].correct += sp.correct;
        subjMap[sp.subject].wrong += sp.wrong;
      }
    }

    const subjectAgg = SUBJECT_CODES.filter((s) => subjMap[s].total > 0).map((s) => {
      const b = subjMap[s];
      return {
        subject: s,
        total: b.total,
        correct: b.correct,
        wrong: b.wrong,
        percentage: b.total > 0 ? Math.round((b.correct / b.total) * 1000) / 10 : 0,
      };
    });

    const trend = [...filteredResults].slice(0, 15).reverse();

    return {
      totalExams: filteredResults.length,
      avgPct,
      highestPct: highest.percentage,
      highestTitle: highest.title,
      totalCorrect,
      totalQuestions,
      subjectAgg,
      trend,
    };
  }, [filteredResults]);

  const handleSaveProfile = async () => {
    await onUpdateProfile({
      studentName: profileDraft.studentName.trim(),
      instituteName: profileDraft.instituteName.trim(),
      enrollmentNumber: (profileDraft.enrollmentNumber || '').trim(),
      batch: profileDraft.batch.trim(),
      trade: (profileDraft.trade || 'Welder').trim() || 'Welder',
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2000);
  };

  const handleShareSinglePdf = async (res: ExamResult) => {
    setBusyCardPdf(`${res.id}:share`);
    try {
      const effProfile = resolveEffectiveProfile(res, res.traineeProfile || settings.studentProfile);
      const outcome = await sharePdfReport(res, effProfile);
      onNotify?.(outcome.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to generate PDF.');
    } finally {
      setBusyCardPdf(null);
    }
  };

  const handleDownloadSinglePdf = async (res: ExamResult) => {
    setBusyCardPdf(`${res.id}:download`);
    try {
      const effProfile = resolveEffectiveProfile(res, res.traineeProfile || settings.studentProfile);
      const outcome = await downloadPdfReport(res, effProfile);
      onNotify?.(outcome.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to download PDF.');
    } finally {
      setBusyCardPdf(null);
    }
  };

  const handleShareSingleText = async (res: ExamResult) => {
    const effProfile = resolveEffectiveProfile(res, res.traineeProfile || settings.studentProfile);
    const text = formatSingleResultShareText(res, effProfile);
    const outcome = await shareResultOrReport({
      title: `${APP_INFO.appName} - ${res.title}`,
      text,
    });
    onNotify?.(outcome.message);
  };

  const handleShareAll = async () => {
    const text = formatAllResultsShareText(
      filteredResults,
      settings.studentProfile,
      filterLabel
    );
    const outcome = await shareResultOrReport({
      title: `${APP_INFO.appName} - Exam History Summary`,
      text,
    });
    onNotify?.(outcome.message);
  };

  const handleDownloadPdf = () => {
    const fileName = downloadPerformancePdf(
      filteredResults,
      settings.studentProfile,
      filterLabel
    );
    onNotify?.(`Downloaded ${fileName}`);
  };

  const handlePrintPdf = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const profile = settings.studentProfile;
  const hasProfile = Boolean(
    profile?.studentName?.trim() || profile?.instituteName?.trim() || profile?.batch?.trim()
  );

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      {/* Print-Only Report Header */}
      {!previewResult && (
        <div className="print-only hidden mb-4 pb-3 border-b-2 border-[#0F294A]">
          <h1 className="text-lg font-bold text-[#0F294A]">
            GUJARAT ITI WELDER – PERFORMANCE REPORT (v{APP_INFO.versionName})
          </h1>
          {hasProfile && (
            <p className="text-xs text-slate-700 mt-1">
              {[
                profile?.studentName ? `Trainee: ${profile.studentName}` : '',
                profile?.instituteName ? `Institute: ${profile.instituteName}` : '',
                profile?.enrollmentNumber ? `Enroll: ${profile.enrollmentNumber}` : '',
                profile?.batch ? `Batch: ${profile.batch}` : '',
              ]
                .filter(Boolean)
                .join('  |  ')}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-0.5">
            Scope: {filterLabel} · Generated: {new Date().toLocaleString()} · Developer: Gaurav Dodiya, ITI Porbandar
          </p>
        </div>
      )}

      {/* Header Card */}
      <div className="no-print rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
            Device-Local Performance & History
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            My Exam Results
          </h1>
          <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-1">
            પરીક્ષા પરિણામો, તારીખ/વિષય ફિલ્ટર, WhatsApp શેર અને PDF રિપોર્ટ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowProfileEdit((v) => !v)}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <User className="w-4 h-4" />
            <span>{hasProfile ? 'Student Profile' : 'Add Student Info'}</span>
          </button>

          {results.length > 0 &&
            (!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear All</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClearAllResults();
                  setConfirmClear(false);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-semibold"
              >
                Confirm Delete All
              </button>
            ))}
        </div>
      </div>

      {/* Collapsible Optional Trainee Profile */}
      {showProfileEdit && (
        <section className="no-print rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Optional Trainee Profile (Included in PDF Reports &amp; Result Sharing)
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              value={profileDraft.studentName}
              onChange={(e) => setProfileDraft((p) => ({ ...p, studentName: e.target.value }))}
              placeholder="Trainee Full Name (optional)"
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={profileDraft.instituteName}
              onChange={(e) => setProfileDraft((p) => ({ ...p, instituteName: e.target.value }))}
              placeholder="ITI / Institute Name (optional)"
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={profileDraft.enrollmentNumber || ''}
              onChange={(e) => setProfileDraft((p) => ({ ...p, enrollmentNumber: e.target.value }))}
              placeholder="Enrollment Number (optional)"
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-nums text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={profileDraft.batch}
              onChange={(e) => setProfileDraft((p) => ({ ...p, batch: e.target.value }))}
              placeholder="Batch (optional)"
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={profileDraft.trade ?? 'Welder'}
              onChange={(e) => setProfileDraft((p) => ({ ...p, trade: e.target.value }))}
              placeholder="Trade (Welder)"
              className="min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveProfile}
              className="min-h-[40px] px-4 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {profileSaved && <Check className="w-4 h-4" />}
              <span>{profileSaved ? 'Profile Saved' : 'Save Trainee Details'}</span>
            </button>
          </div>
        </section>
      )}

      {results.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <Award className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No Exam Results Saved Yet
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Complete a Mock Test, Daily Practice, Subject Practice, or Custom Exam to view your performance metrics, subject breakdown, and improvement chart here.
          </p>
        </div>
      ) : (
        <>
          {/* Filter + Share + PDF Bar */}
          <section className="no-print rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Filter className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                <span>Filter & Share Results</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={filteredResults.length === 0}
                  onClick={handleShareAll}
                  className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share All (WhatsApp)</span>
                </button>
                <button
                  type="button"
                  disabled={filteredResults.length === 0}
                  onClick={handleDownloadPdf}
                  className="min-h-[38px] px-3 rounded-xl bg-[#0F294A] hover:bg-blue-900 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  disabled={filteredResults.length === 0}
                  onClick={handlePrintPdf}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Subject Filter */}
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', ...SUBJECT_CODES] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSubjectFilter(code)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      subjectFilter === code
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {code === 'ALL' ? 'All Subjects' : code}
                  </button>
                ))}
              </div>

              {/* Date Range Filter */}
              <div className="flex flex-wrap gap-1.5 md:justify-end">
                {(
                  [
                    { k: 'all', l: 'All Time' },
                    { k: 'today', l: 'Today' },
                    { k: '7d', l: '7 Days' },
                    { k: '30d', l: '30 Days' },
                    { k: 'custom', l: 'Custom Dates' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.k}
                    type="button"
                    onClick={() => setDatePreset(d.k)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors ${
                      datePreset === d.k
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {d.l}
                  </button>
                ))}
              </div>
            </div>

            {datePreset === 'custom' && (
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">From:</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">To:</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </section>

          {filteredResults.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
              No exam records match the selected date and subject filter.
            </div>
          ) : (
            <>
              {/* Summary KPI Cards */}
              <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Exams Completed</div>
                  <div className="text-2xl font-bold font-mono-nums text-slate-900 dark:text-white mt-1">
                    {summary.totalExams}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Average Score</div>
                  <div className="text-2xl font-bold font-mono-nums text-[#0F294A] dark:text-blue-300 mt-1">
                    {summary.avgPct}%
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Best Score</span>
                  </div>
                  <div className="text-2xl font-bold font-mono-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    {summary.highestPct}%
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Total Correct</div>
                  <div className="text-2xl font-bold font-mono-nums text-orange-600 dark:text-orange-400 mt-1">
                    {summary.totalCorrect}
                    <span className="text-sm font-normal text-slate-400">/{summary.totalQuestions}</span>
                  </div>
                </div>
              </section>

              {/* Pure Offline SVG Improvement Chart */}
              {summary.trend.length > 0 && (
                <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Score Improvement Chart
                      </h2>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                      Last {summary.trend.length} {summary.trend.length === 1 ? 'Exam' : 'Exams'} (%)
                    </span>
                  </div>

                  <div className="w-full overflow-hidden">
                    {(() => {
                      const width = 640;
                      const height = 180;
                      const padL = 36;
                      const padR = 16;
                      const padT = 18;
                      const padB = 26;
                      const plotW = width - padL - padR;
                      const plotH = height - padT - padB;
                      const n = summary.trend.length;

                      const getX = (idx: number) =>
                        n === 1 ? padL + plotW / 2 : padL + (idx / (n - 1)) * plotW;
                      const getY = (pct: number) =>
                        padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

                      const points = summary.trend.map((r, i) => ({
                        x: getX(i),
                        y: getY(r.percentage),
                        pct: r.percentage,
                        label: `#${i + 1}`,
                      }));

                      const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');
                      const passY = getY(33);

                      return (
                        <svg
                          viewBox={`0 0 ${width} ${height}`}
                          className="w-full h-auto block"
                          role="img"
                          aria-label="Exam Score Improvement Trend Chart"
                        >
                          {[0, 25, 50, 75, 100].map((v) => {
                            const y = getY(v);
                            return (
                              <g key={v}>
                                <line
                                  x1={padL}
                                  y1={y}
                                  x2={width - padR}
                                  y2={y}
                                  stroke="currentColor"
                                  className="text-slate-200 dark:text-slate-800"
                                  strokeWidth="1"
                                />
                                <text
                                  x={padL - 6}
                                  y={y + 3}
                                  textAnchor="end"
                                  className="fill-slate-400 text-[10px] font-mono-nums"
                                >
                                  {v}%
                                </text>
                              </g>
                            );
                          })}

                          <line
                            x1={padL}
                            y1={passY}
                            x2={width - padR}
                            y2={passY}
                            stroke="#10b981"
                            strokeDasharray="4 4"
                            strokeWidth="1.2"
                          />

                          {points.length > 1 && (
                            <polyline
                              fill="none"
                              stroke="#ea580c"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={polyPoints}
                            />
                          )}

                          {points.map((p, idx) => (
                            <g key={idx}>
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r="4.5"
                                fill="#0F294A"
                                stroke="#ea580c"
                                strokeWidth="2"
                              />
                              <text
                                x={p.x}
                                y={Math.max(12, p.y - 8)}
                                textAnchor="middle"
                                className="fill-slate-700 dark:fill-slate-200 text-[10px] font-bold font-mono-nums"
                              >
                                {p.pct}%
                              </text>
                              <text
                                x={p.x}
                                y={height - 6}
                                textAnchor="middle"
                                className="fill-slate-400 text-[10px] font-mono-nums"
                              >
                                {p.label}
                              </text>
                            </g>
                          ))}
                        </svg>
                      );
                    })()}
                  </div>
                </section>
              )}

              {/* Subject-Wise Performance */}
              {summary.subjectAgg.length > 0 && (
                <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#0F294A] dark:text-blue-300" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Subject-Wise Performance (Filtered)
                    </h2>
                  </div>
                  <div className="space-y-3">
                    {summary.subjectAgg.map((sp) => (
                      <div key={sp.subject} className="space-y-1">
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {SUBJECT_META[sp.subject].nameEn} ({sp.subject})
                          </span>
                          <span className="font-mono-nums text-slate-600 dark:text-slate-300">
                            <strong className="text-emerald-600 dark:text-emerald-400">
                              {sp.correct}
                            </strong>
                            /{sp.total} ({sp.percentage}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-orange-600 transition-all"
                            style={{ width: `${Math.min(100, sp.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Exam History List */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  Completed Examinations ({filteredResults.length}
                  {filteredResults.length !== results.length ? ` of ${results.length}` : ''})
                </h2>
                {filteredResults.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-nums">
                        <span>
                          {new Date(res.completedAt).toLocaleString()} ·{' '}
                          {res.examMode === 'practice' ? 'Practice' : 'Exam'} ·{' '}
                          {formatTimeHMS(res.timeTakenSeconds)}
                        </span>
                        {res.qidRange && (
                          <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-[#0F294A] dark:text-blue-300 font-bold">
                            QID {res.qidRange.from}–{res.qidRange.to}
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                        {res.title}
                      </h2>
                      <div className="text-sm font-mono-nums text-slate-700 dark:text-slate-300">
                        Score:{' '}
                        <strong className="text-[#0F294A] dark:text-orange-400">
                          {res.obtainedMarks}/{res.totalMarks} ({res.percentage}%)
                        </strong>{' '}
                        · C: <span className="text-emerald-600 dark:text-emerald-400">{res.correct}</span>{' '}
                        · W: <span className="text-red-600 dark:text-red-400">{res.wrong}</span>{' '}
                        · U: <span className="text-slate-500">{res.unattempted}</span>
                      </div>
                    </div>

                    <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'result', resultId: res.id })}
                        className="min-h-[40px] px-3 rounded-xl bg-[#0F294A] hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Details</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyCardPdf !== null}
                        onClick={() => handleShareSinglePdf(res)}
                        className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        {busyCardPdf === `${res.id}:share` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Share2 className="w-3.5 h-3.5" />
                        )}
                        <span>Share PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewResult(res)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Preview PDF</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyCardPdf !== null}
                        onClick={() => handleDownloadSinglePdf(res)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        {busyCardPdf === `${res.id}:download` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShareSingleText(res)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Share Text</span>
                      </button>

                      {res.wrong > 0 && (
                        <button
                          type="button"
                          onClick={() => onRetryWrong(res)}
                          className="min-h-[40px] px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry Wrong</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteResult(res.id)}
                        aria-label="Delete result"
                        className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:text-slate-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {previewResult && (
        <PdfPreviewModal
          result={previewResult}
          settingsProfile={settings.studentProfile}
          onClose={() => setPreviewResult(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
