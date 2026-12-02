import React from 'react';
import type { LanguageMode } from '@/src/types/cbt';

interface BilingualBlockProps {
  textEn: string;
  textGu: string;
  languageMode: LanguageMode;
  gujaratiSize?: 'normal' | 'large' | 'xlarge';
  englishSize?: 'normal' | 'large' | 'xlarge';
  variant?: 'question' | 'option';
}

export const BilingualBlock: React.FC<BilingualBlockProps> = ({
  textEn,
  textGu,
  languageMode,
  gujaratiSize = 'large',
  englishSize = 'normal',
  variant = 'question',
}) => {
  const hasEn = textEn.length > 0;
  const hasGu = textGu.length > 0;

  if (!hasEn && !hasGu) return null;

  const guSizeClass =
    variant === 'question'
      ? gujaratiSize === 'xlarge'
        ? 'text-xl sm:text-2xl'
        : gujaratiSize === 'large'
        ? 'text-lg sm:text-xl'
        : 'text-base sm:text-lg'
      : gujaratiSize === 'xlarge'
      ? 'text-lg sm:text-xl'
      : gujaratiSize === 'large'
      ? 'text-base sm:text-lg'
      : 'text-sm sm:text-base';

  const enSizeClass =
    variant === 'question'
      ? englishSize === 'xlarge'
        ? 'text-xl sm:text-2xl font-medium'
        : englishSize === 'large'
        ? 'text-lg sm:text-xl font-medium'
        : 'text-base sm:text-lg font-medium'
      : englishSize === 'xlarge'
      ? 'text-lg sm:text-xl'
      : englishSize === 'large'
      ? 'text-base sm:text-lg'
      : 'text-sm sm:text-base';

  const isSameText = hasEn && hasGu && textEn.trim() === textGu.trim();
  const showGu = (languageMode === 'both' || languageMode === 'gu') && hasGu;
  const showEn =
    (languageMode === 'both' && hasEn && !isSameText) ||
    (languageMode === 'en' && hasEn);

  // Fallback if selected language field is absent in original data
  const fallbackToEn = languageMode === 'gu' && !hasGu && hasEn;
  const fallbackToGu = languageMode === 'en' && !hasEn && hasGu;

  return (
    <div className={variant === 'question' ? 'space-y-2.5' : 'space-y-1'}>
      {(showGu || fallbackToGu) && (
        <div
          className={`font-gujarati whitespace-pre-wrap break-words text-slate-900 dark:text-slate-100 ${
            variant === 'question' ? 'font-semibold' : 'font-medium'
          } ${guSizeClass}`}
        >
          {textGu}
        </div>
      )}
      {(showEn || fallbackToEn) && (
        <div
          className={`whitespace-pre-wrap break-words ${enSizeClass} ${
            showGu || fallbackToGu
              ? 'text-slate-700 dark:text-slate-300'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {textEn}
        </div>
      )}
    </div>
  );
};
