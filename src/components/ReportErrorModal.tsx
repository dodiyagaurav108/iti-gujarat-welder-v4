import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Share2, X } from 'lucide-react';
import { formatDegreeSymbols } from '@/src/services/displayFormat';
import {
  copyTextToClipboard,
  formatQuestionErrorReport,
  shareResultOrReport,
} from '@/src/services/shareAndPdf';
import type { Question, QuestionErrorCategory } from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

interface ReportErrorModalProps {
  question: Question;
  bankVersion: string;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

const ERROR_CATEGORIES: QuestionErrorCategory[] = [
  'Incorrect answer',
  'Incorrect figure',
  'Typing mistake',
  'Translation issue',
  'Other issue',
];

export const ReportErrorModal: React.FC<ReportErrorModalProps> = ({
  question,
  bankVersion,
  onClose,
  onNotify,
}) => {
  const [category, setCategory] = useState<QuestionErrorCategory>('Incorrect answer');
  const [description, setDescription] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const reportText = formatQuestionErrorReport({
    question,
    category,
    description,
    bankVersion,
  });

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(reportText);
    if (ok) {
      setCopied(true);
      setStatusMsg('Question error report copied to clipboard.');
      onNotify?.('Question error report copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      setStatusMsg('Unable to access clipboard.');
    }
  };

  const handleShareWhatsApp = async () => {
    const res = await shareResultOrReport({
      title: `Question Error Report - ${question.subject} QID ${question.qid}`,
      text: reportText,
      preferNativeOnMobile: true,
    });
    setStatusMsg(res.message);
    onNotify?.(res.message);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report Question Error"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Report Question Error</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {SUBJECT_META[question.subject].shortName} ({question.subject}) · QID: {question.qid}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bundled question data will remain unchanged. Generate & share this report offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Report Modal"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Question Preview */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
          {question.questionGu && (
            <p className="font-gujarati font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
              {formatDegreeSymbols(question.questionGu)}
            </p>
          )}
          {question.questionEn && question.questionEn !== question.questionGu && (
            <p className="text-slate-600 dark:text-slate-400 line-clamp-2">
              {formatDegreeSymbols(question.questionEn)}
            </p>
          )}
        </div>

        {/* Category Picker */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Select Issue Type
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ERROR_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors ${
                  category === cat
                    ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Description Input */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Issue Description (Optional)
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what is incorrect (e.g., correct option should be B, typo in Gujarati line, figure mismatch)..."
            className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
          />
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            {statusMsg}
          </div>
        )}

        {/* Share & Copy Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            <span>Share on WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#0F294A] hover:bg-blue-900 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied Report' : 'Copy Report'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
