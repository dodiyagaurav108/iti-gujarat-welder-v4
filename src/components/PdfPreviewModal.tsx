import React, { useEffect, useState } from 'react';
import { Download, Loader2, Printer, Share2, User, X } from 'lucide-react';
import { ExamReportDocument } from '@/src/components/ExamReportDocument';
import {
  downloadPdfReport,
  getPreloadedLogoDataUrl,
  sharePdfReport,
} from '@/src/services/pdfGenerator';
import { resolveEffectiveProfile } from '@/src/services/pdfReportData';
import type { ExamResult, StudentProfile } from '@/src/types/cbt';

interface PdfPreviewModalProps {
  result: ExamResult;
  settingsProfile?: StudentProfile;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  result,
  settingsProfile,
  onClose,
  onNotify,
}) => {
  const hasSavedSnapshot = Boolean(result.traineeProfile);
  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [busyAction, setBusyAction] = useState<'share' | 'download' | null>(null);
  const [showExportProfileEditor, setShowExportProfileEditor] = useState(false);
  const [exportProfile, setExportProfile] = useState<StudentProfile>(() =>
    resolveEffectiveProfile(result, result.traineeProfile || settingsProfile)
  );

  useEffect(() => {
    getPreloadedLogoDataUrl().then(setLogoDataUrl).catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const effectiveProfileForPdf: StudentProfile | undefined = hasSavedSnapshot
    ? result.traineeProfile
    : exportProfile;

  const handleSharePdf = async () => {
    setBusyAction('share');
    try {
      const outcome = await sharePdfReport(result, effectiveProfileForPdf);
      onNotify?.(outcome.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to generate PDF for sharing.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    setBusyAction('download');
    try {
      const outcome = await downloadPdfReport(result, effectiveProfileForPdf);
      onNotify?.(outcome.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to generate PDF.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const [previewWidth, setPreviewWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 900
  );

  useEffect(() => {
    const onResize = () => setPreviewWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const previewScale = Math.min(1, Math.max(0.35, (previewWidth - 32) / 794));

  return (
    <>
      <div className="print-only hidden">
        <ExamReportDocument
          result={result}
          profileOverride={effectiveProfileForPdf}
          logoSrc={logoDataUrl || undefined}
        />
      </div>

      <div
        className="no-print fixed inset-0 z-50 bg-slate-950/80 flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label="PDF Exam Report Preview"
      >
        {/* Top Toolbar */}
        <div className="shrink-0 bg-[#0F294A] text-white border-b border-blue-900/60 px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 pt-safe">
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">A4 PDF Report Preview</div>
            <div className="text-[11px] text-blue-200 truncate">{result.title}</div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {!hasSavedSnapshot && (
              <button
                type="button"
                onClick={() => setShowExportProfileEditor((v) => !v)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                  showExportProfileEditor
                    ? 'bg-orange-600 text-white'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Optional Trainee Details</span>
                <span className="sm:hidden">Profile</span>
              </button>
            )}

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleSharePdf}
              className="min-h-[38px] px-3 sm:px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              {busyAction === 'share' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>{busyAction === 'share' ? 'Preparing...' : 'Share PDF'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadPdf}
              className="min-h-[38px] px-3 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              {busyAction === 'download' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Download PDF</span>
              <span className="sm:hidden">Save</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF Preview"
              className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Profile Override Panel for Historical Results Without Snapshot */}
        {!hasSavedSnapshot && showExportProfileEditor && (
          <div className="shrink-0 bg-white dark:bg-[#101B2D] border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2.5">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              This earlier result has no saved trainee snapshot. Optional details entered below will appear in this PDF export only without modifying the saved exam record.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              <input
                type="text"
                value={exportProfile.studentName}
                onChange={(e) =>
                  setExportProfile((p) => ({ ...p, studentName: e.target.value }))
                }
                placeholder="Trainee Full Name"
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={exportProfile.instituteName}
                onChange={(e) =>
                  setExportProfile((p) => ({ ...p, instituteName: e.target.value }))
                }
                placeholder="ITI / Institute Name"
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={exportProfile.enrollmentNumber || ''}
                onChange={(e) =>
                  setExportProfile((p) => ({ ...p, enrollmentNumber: e.target.value }))
                }
                placeholder="Enrollment Number"
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={exportProfile.batch}
                onChange={(e) =>
                  setExportProfile((p) => ({ ...p, batch: e.target.value }))
                }
                placeholder="Batch"
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={exportProfile.trade ?? 'Welder'}
                onChange={(e) =>
                  setExportProfile((p) => ({ ...p, trade: e.target.value }))
                }
                placeholder="Trade (Welder)"
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}

        {/* Scrollable A4 Preview Viewport */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto p-3 sm:p-6">
          <div
            className="mx-auto shadow-2xl border border-slate-300 bg-white overflow-hidden"
            style={{
              width: `${Math.round(794 * previewScale)}px`,
              minHeight: `${Math.round(1123 * previewScale)}px`,
            }}
          >
            <div
              style={{
                width: '794px',
                transform: `scale(${previewScale})`,
                transformOrigin: 'top left',
              }}
            >
              <ExamReportDocument
                result={result}
                profileOverride={effectiveProfileForPdf}
                logoSrc={logoDataUrl || undefined}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
