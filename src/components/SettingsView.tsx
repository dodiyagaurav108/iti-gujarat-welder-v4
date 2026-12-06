import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDriveDownload,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { APP_INFO } from '@/src/config/appInfo';
import { usePWAInstall } from '@/src/hooks/usePWAInstall';
import {
  createStudentBackupPayload,
  restoreStudentBackupFile,
  restoreStudentBackupFromText,
} from '@/src/services/studentBackup';
import type {
  AppSettings,
  LanguageMode,
  MockPatternConfig,
  StudentBackupRestoreSummary,
  StudentProfile,
  SubjectCode,
} from '@/src/types/cbt';
import {
  DEFAULT_MOCK_PATTERN,
  DEFAULT_STUDENT_PROFILE,
  SUBJECT_CODES,
  SUBJECT_META,
} from '@/src/types/cbt';

interface SettingsViewProps {
  settings: AppSettings;
  counts: Record<SubjectCode | 'total', number>;
  figuresCount: number;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onRefreshData: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  counts,
  figuresCount,
  onUpdateSettings,
  onRefreshData,
}) => {
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSummary, setRestoreSummary] = useState<StudentBackupRestoreSummary | null>(null);
  const [showPasteRestore, setShowPasteRestore] = useState(false);
  const [pasteJsonText, setPasteJsonText] = useState('');
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [patternDraft, setPatternDraft] = useState<MockPatternConfig>(settings.mockPattern);
  const [patternSavedMsg, setPatternSavedMsg] = useState(false);
  const [profileDraft, setProfileDraft] = useState<StudentProfile>(
    settings.studentProfile || DEFAULT_STUDENT_PROFILE
  );
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  const handleBackupDownload = async () => {
    setBackingUp(true);
    setBackupMessage(null);
    setRestoreError(null);
    try {
      const payload = await createStudentBackupPayload();
      const jsonStr = JSON.stringify(payload, null, 2);
      const fileName = `iti_welder_student_backup_${new Date().toISOString().slice(0, 10)}.json`;
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupMessage(
        `Backup saved (${payload.data.results.length} results, ${payload.data.bookmarks.length} bookmarks, ${payload.data.wrongBank.length} wrong items).`
      );
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Failed to create student data backup.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleCopyBackupJson = async () => {
    setBackingUp(true);
    setBackupMessage(null);
    setRestoreError(null);
    try {
      const payload = await createStudentBackupPayload();
      const jsonStr = JSON.stringify(payload);
      await navigator.clipboard.writeText(jsonStr);
      setBackupMessage(
        `Backup JSON copied to clipboard (${payload.data.results.length} results, ${payload.data.bookmarks.length} bookmarks).`
      );
    } catch {
      setRestoreError('Clipboard access unavailable. Use "Backup Student Data (.json)" instead.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRestoring(true);
    setRestoreError(null);
    setBackupMessage(null);
    setRestoreSummary(null);

    try {
      const summary = await restoreStudentBackupFile(file);
      await onRefreshData();
      setRestoreSummary(summary);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'Failed to restore student backup file.'
      );
    } finally {
      setRestoring(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const handleRestorePastedJson = async () => {
    if (!pasteJsonText.trim()) return;
    setRestoring(true);
    setRestoreError(null);
    setBackupMessage(null);
    setRestoreSummary(null);
    try {
      const summary = await restoreStudentBackupFromText('pasted-backup.json', pasteJsonText);
      await onRefreshData();
      setRestoreSummary(summary);
      setPasteJsonText('');
      setShowPasteRestore(false);
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'Failed to restore pasted backup JSON.'
      );
    } finally {
      setRestoring(false);
    }
  };

  const handleSavePattern = async () => {
    await onUpdateSettings({
      ...settings,
      mockPattern: patternDraft,
    });
    setPatternSavedMsg(true);
    window.setTimeout(() => setPatternSavedMsg(false), 2500);
  };

  const handleResetPattern = async () => {
    setPatternDraft(DEFAULT_MOCK_PATTERN);
    await onUpdateSettings({
      ...settings,
      mockPattern: DEFAULT_MOCK_PATTERN,
    });
  };

  const handleSaveProfile = async () => {
    await onUpdateSettings({
      ...settings,
      studentProfile: {
        studentName: profileDraft.studentName.trim(),
        instituteName: profileDraft.instituteName.trim(),
        enrollmentNumber: (profileDraft.enrollmentNumber || '').trim(),
        batch: profileDraft.batch.trim(),
        trade: (profileDraft.trade || 'Welder').trim() || 'Welder',
      },
    });
    setProfileSavedMsg(true);
    window.setTimeout(() => setProfileSavedMsg(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 pt-6 pb-24 md:pb-12 space-y-6">
      <div className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          Offline Configuration & Version Details
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
          Settings
        </h1>
        <p className="text-sm font-gujarati text-slate-600 dark:text-slate-300 mt-1">
          એપ્લિકેશન સેટિંગ્સ, થીમ, મોક ટેસ્ટ પેટર્ન, વર્ઝન અને વિદ્યાર્થી ડેટા બેકઅપ
        </p>
      </div>

      {/* 1. App Version & Permanently Bundled Question Bank */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Application & Bundled Question Bank
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Offline read-only question bank bundled inside this application
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Read-Only Verified Bank</span>
          </span>
        </div>

        {/* Version Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Application Version</div>
            <div className="text-base font-bold font-mono-nums text-[#0F294A] dark:text-blue-300 mt-0.5">
              v{APP_INFO.versionName}
            </div>
            <div className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400 mt-0.5">
              APK versionCode: {APP_INFO.versionCode}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Question Bank Version</div>
            <div className="text-base font-bold font-mono-nums text-orange-600 dark:text-orange-400 mt-0.5 truncate">
              {settings.bankVersion}
            </div>
            <div className="text-[11px] font-mono-nums text-slate-500 dark:text-slate-400 mt-0.5">
              {figuresCount} Bundled Figures
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3.5">
            <div className="text-xs text-slate-500 dark:text-slate-400">Android Package ID</div>
            <div className="text-sm font-bold font-mono-nums text-slate-900 dark:text-white mt-1 break-all">
              {APP_INFO.appId}
            </div>
          </div>
        </div>

        {/* Bundled Subject Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {SUBJECT_CODES.map((code) => (
            <div
              key={code}
              className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3"
            >
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {code}
              </div>
              <div className="text-xl font-bold font-mono-nums text-slate-900 dark:text-white mt-0.5">
                {counts[code]}
              </div>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#0F294A] text-white p-3">
            <div className="text-xs text-blue-200">Total</div>
            <div className="text-xl font-bold font-mono-nums mt-0.5">{counts.total}</div>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          All questions, options, answer keys, and figures are permanently bundled inside the application. Future question bank additions or updates are delivered through new APK versions while keeping all your exam history, bookmarks, and settings intact.
        </p>
      </section>

      {/* 2. Local Student Data Backup & Restore */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Local Student Data Backup & Restore
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Save or restore your personal exam results, bookmarks, wrong-answer list, and settings locally
            </p>
          </div>
          <span className="text-xs font-semibold text-[#0F294A] dark:text-blue-300 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>100% Offline Device File</span>
          </span>
        </div>

        <input
          ref={restoreInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleRestoreSelected}
          className="hidden"
        />

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={backingUp}
            onClick={handleBackupDownload}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F294A] hover:bg-blue-900 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <HardDriveDownload className="w-4 h-4" />
            <span>{backingUp ? 'Creating Backup...' : 'Backup Student Data (.json)'}</span>
          </button>

          <button
            type="button"
            disabled={restoring}
            onClick={() => restoreInputRef.current?.click()}
            className="flex-1 min-h-[48px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>{restoring ? 'Restoring Backup...' : 'Restore Student Backup (.json)'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={backingUp}
            onClick={handleCopyBackupJson}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Copy Backup JSON
          </button>
          <button
            type="button"
            onClick={() => setShowPasteRestore((v) => !v)}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {showPasteRestore ? 'Hide Paste Restore' : 'Restore from Pasted JSON'}
          </button>
        </div>

        {showPasteRestore && (
          <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
            <textarea
              rows={4}
              value={pasteJsonText}
              onChange={(e) => setPasteJsonText(e.target.value)}
              placeholder="Paste previously copied student backup JSON here..."
              className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono-nums text-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={restoring || !pasteJsonText.trim()}
              onClick={handleRestorePastedJson}
              className="min-h-[40px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-xs font-bold"
            >
              Restore Pasted Data
            </button>
          </div>
        )}

        {backupMessage && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{backupMessage}</span>
          </div>
        )}

        {restoreSummary && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-2 text-xs">
            <div className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Restored Backup: {restoreSummary.fileName}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono-nums text-emerald-900 dark:text-emerald-100">
              <div>Results: <strong>{restoreSummary.resultsRestored}</strong></div>
              <div>Bookmarks: <strong>{restoreSummary.bookmarksRestored}</strong></div>
              <div>Wrong List: <strong>{restoreSummary.wrongRestored}</strong></div>
              <div>Active Sessions: <strong>{restoreSummary.sessionsRestored}</strong></div>
            </div>
          </div>
        )}

        {restoreError && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{restoreError}</span>
          </div>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Restoring merges your saved results, bookmarks, wrong-answer revision history, and display settings. Bundled questions and answer keys remain locked and unmodified.
        </p>
      </section>

      {/* 3. Display & Language Preferences */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Display & Language Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Theme */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Color Theme
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  settings.theme === 'light'
                    ? 'bg-[#0F294A] text-white border-[#0F294A]'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  settings.theme === 'dark'
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Default Language */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Default Exam Language
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { v: 'both', l: 'GU+EN' },
                  { v: 'gu', l: 'ગુજરાતી' },
                  { v: 'en', l: 'English' },
                ] as Array<{ v: LanguageMode; l: string }>
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, defaultLanguage: opt.v })}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold ${
                    settings.defaultLanguage === opt.v
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>
          </div>

          {/* Gujarati Text Size */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Gujarati Text Size
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { v: 'normal', l: 'Normal' },
                  { v: 'large', l: 'Large' },
                  { v: 'xlarge', l: 'XL' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, gujaratiFontSize: opt.v })}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold ${
                    settings.gujaratiFontSize === opt.v
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>
          </div>

          {/* English Text Size */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              English Text Size
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { v: 'normal', l: 'Normal' },
                  { v: 'large', l: 'Large' },
                  { v: 'xlarge', l: 'XL' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, englishFontSize: opt.v })}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold ${
                    settings.englishFontSize === opt.v
                      ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-orange-600 dark:border-orange-600'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3B. Optional Trainee Profile for PDF Reports & Result Sharing */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#0F294A] dark:text-blue-300" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Trainee Profile (Optional)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports Gujarati &amp; English names · Saved locally and included in PDF examination reports
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Trainee Full Name
            </label>
            <input
              type="text"
              value={profileDraft.studentName}
              onChange={(e) =>
                setProfileDraft((p) => ({ ...p, studentName: e.target.value }))
              }
              placeholder="e.g., પટેલ રાહુલ / Patel Rahul"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              ITI / Institute Name
            </label>
            <input
              type="text"
              value={profileDraft.instituteName}
              onChange={(e) =>
                setProfileDraft((p) => ({ ...p, instituteName: e.target.value }))
              }
              placeholder="e.g., ITI Porbandar"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Enrollment Number
            </label>
            <input
              type="text"
              value={profileDraft.enrollmentNumber || ''}
              onChange={(e) =>
                setProfileDraft((p) => ({ ...p, enrollmentNumber: e.target.value }))
              }
              placeholder="e.g., GR250123456"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono-nums text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Batch
            </label>
            <input
              type="text"
              value={profileDraft.batch}
              onChange={(e) =>
                setProfileDraft((p) => ({ ...p, batch: e.target.value }))
              }
              placeholder="e.g., 2025-26"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Trade
            </label>
            <input
              type="text"
              value={profileDraft.trade ?? 'Welder'}
              onChange={(e) =>
                setProfileDraft((p) => ({ ...p, trade: e.target.value }))
              }
              placeholder="Welder"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSaveProfile}
            className="min-h-[42px] px-5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            {profileSavedMsg && <CheckCircle2 className="w-4 h-4" />}
            <span>{profileSavedMsg ? 'Profile Saved' : 'Save Trainee Profile'}</span>
          </button>
        </div>
      </section>

      {/* 4. Configurable Full CBT Mock Test Pattern */}
      <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Full CBT Mock Test Pattern
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Default: TT 38 · WCS 6 · ED 6 · ES 25 (75 Qs · 150 Marks · 120 Min · No Negative)
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetPattern}
            className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {(['TT', 'WCS', 'ED', 'ES'] as SubjectCode[]).map((code) => (
            <div key={code} className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                {SUBJECT_META[code].code} Qs
              </label>
              <input
                type="number"
                min={0}
                max={300}
                value={patternDraft.counts[code]}
                onChange={(e) =>
                  setPatternDraft((p) => ({
                    ...p,
                    counts: {
                      ...p.counts,
                      [code]: Math.max(0, parseInt(e.target.value, 10) || 0),
                    },
                  }))
                }
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-nums text-sm text-slate-900 dark:text-white"
              />
            </div>
          ))}

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Duration (Min)
            </label>
            <input
              type="number"
              min={5}
              max={600}
              value={patternDraft.durationMinutes}
              onChange={(e) =>
                setPatternDraft((p) => ({
                  ...p,
                  durationMinutes: Math.max(5, parseInt(e.target.value, 10) || 120),
                }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-nums text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Marks / Correct
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={patternDraft.marksPerCorrect}
              onChange={(e) =>
                setPatternDraft((p) => ({
                  ...p,
                  marksPerCorrect: Math.max(1, parseInt(e.target.value, 10) || 2),
                }))
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-nums text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="text-xs font-mono-nums text-slate-600 dark:text-slate-300">
            Total:{' '}
            {patternDraft.counts.TT +
              patternDraft.counts.WCS +
              patternDraft.counts.ED +
              patternDraft.counts.ES}{' '}
            Qs ·{' '}
            {(patternDraft.counts.TT +
              patternDraft.counts.WCS +
              patternDraft.counts.ED +
              patternDraft.counts.ES) *
              patternDraft.marksPerCorrect}{' '}
            Marks
          </span>
          <button
            type="button"
            onClick={handleSavePattern}
            className="min-h-[42px] px-5 rounded-xl bg-[#0F294A] hover:bg-blue-900 dark:bg-orange-600 dark:hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            {patternSavedMsg && <CheckCircle2 className="w-4 h-4" />}
            <span>{patternSavedMsg ? 'Saved' : 'Save Pattern'}</span>
          </button>
        </div>
      </section>

      {/* 5. Install Offline PWA */}
      {!isInstalled && (isInstallable || isIOS) && (
        <section className="rounded-2xl bg-white dark:bg-[#101B2D] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Install Offline App on Device
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Install on your Android phone, iOS device, or desktop for instant offline launch without a browser bar.
            </p>
          </div>
          {isInstallable ? (
            <button
              type="button"
              onClick={install}
              className="min-h-[44px] px-5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Install App</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="min-h-[44px] px-5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>How to Install on iOS</span>
            </button>
          )}
        </section>
      )}

      {/* Developer Info */}
      <section className="rounded-2xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-1">
        <p className="text-xs font-bold text-[#0F294A] dark:text-blue-300">
          100% FREE | 100% OFFLINE | NO ADS
        </p>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          App Developer: Gaurav Dodiya, ITI Porbandar
        </p>
        <p className="text-xs font-mono-nums text-slate-500 dark:text-slate-400">
          App v{APP_INFO.versionName} (Code {APP_INFO.versionCode}) · Bank v{settings.bankVersion}
        </p>
      </section>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Install on iPhone / iPad
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Tap the <strong>Share</strong> icon in Safari and choose <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#0F294A] text-white text-sm font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
