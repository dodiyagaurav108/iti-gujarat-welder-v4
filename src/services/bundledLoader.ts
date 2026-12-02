import { APP_INFO } from '@/src/config/appInfo';
import {
  BUNDLED_BANK_MANIFEST,
  getBundledFigures,
  getBundledFingerprint,
  getBundledPreviousPapers,
  getBundledQuestions,
} from '@/src/data/questionBank';
import {
  getMetaValue,
  getSettings,
  getSubjectCounts,
  replaceBundledQuestionBank,
  saveSettings,
  setMetaValue,
} from '@/src/services/db';

const FINGERPRINT_KEY = 'bundledSyncedFingerprint';

/**
 * Automatically syncs the permanently bundled read-only question bank, figures,
 * and previous papers on first launch or after an APK upgrade, while strictly
 * preserving student exam history, wrong-answer bank, bookmarks, active session,
 * and display/language preferences.
 */
export async function syncBuiltInQuestionBank(): Promise<void> {
  const currentFingerprint = `${APP_INFO.versionName}|${APP_INFO.versionCode}|${getBundledFingerprint()}`;
  const [savedFingerprint, existingCounts] = await Promise.all([
    getMetaValue<string>(FINGERPRINT_KEY),
    getSubjectCounts(),
  ]);

  const bundledQuestions = getBundledQuestions();
  const bundledPapers = getBundledPreviousPapers();
  const bundledFigures = getBundledFigures();

  const validQuestions = bundledQuestions.filter((q) => {
    const en = (q.questionEn || '').trim().toLowerCase();
    const gu = (q.questionGu || '').trim().toLowerCase();
    const hasContent = Boolean(en || gu || q.questionImageKey || q.questionImageKeys?.length);
    const isMissing =
      /^\[?\s*missing\s*question\b/.test(en) ||
      /^\[?\s*missing\s*question\b/.test(gu);
    return hasContent && !isMissing;
  });

  const needsEmptyDbHydration = existingCounts.total === 0 && validQuestions.length > 0;
  const fingerprintChanged = savedFingerprint !== currentFingerprint;

  if (fingerprintChanged || needsEmptyDbHydration) {
    await replaceBundledQuestionBank({
      questions: validQuestions,
      figures: bundledFigures,
      papers: bundledPapers,
    });
    await setMetaValue(FINGERPRINT_KEY, currentFingerprint);
  }

  const settings = await getSettings();
  if (settings.bankVersion !== BUNDLED_BANK_MANIFEST.version) {
    await saveSettings({
      ...settings,
      bankVersion: BUNDLED_BANK_MANIFEST.version,
    });
  }
}
