import manifest from './manifest.json';
import ttQuestions from './tt.json';
import esQuestions from './es.json';
import wcsQuestions from './wcs.json';
import edQuestions from './ed.json';
import previousPapers from './previousPapers.json';
import bundledFigures from './figures.json';
import ttFiguresMap from './ttFiguresMap.json';
import wcsEdFiguresMap from './wcsEdFiguresMap.json';
import type {
  FigureAsset,
  PreviousPaperMeta,
  Question,
  QuestionBankManifest,
  SubjectCode,
} from '@/src/types/cbt';
import { ORIGINAL_OPTION_IDS } from '@/src/types/cbt';

export const BUNDLED_BANK_MANIFEST: QuestionBankManifest = manifest as QuestionBankManifest;

interface TTFiguresMapData {
  subject: SubjectCode;
  basePath: string;
  totalImageFiles: number;
  matchedQidCount: number;
  unmatchedQidCount: number;
  matchedByQid: Record<string, string[]>;
  unmatchedByQid: Record<string, string[]>;
}

interface WcsEdFiguresMapData {
  subjects: SubjectCode[];
  basePath: string;
  totalImageFiles: number;
  matchedQidCount: number;
  expectedFigureQids: string[];
  missingFigureQids: string[];
  matchedByQid: Record<string, string[]>;
  optionMatchedByQid: Record<string, Partial<Record<'0' | '1' | '2' | '3', string>>>;
  unresolvedFiles: string[];
  invalidFiles: string[];
}

const typedTTFiguresMap = ttFiguresMap as TTFiguresMapData;
const typedWcsEdFiguresMap = wcsEdFiguresMap as WcsEdFiguresMapData;

export const WCS_ED_FIGURE_REQUIRED_SET: ReadonlySet<string> = new Set(
  typedWcsEdFiguresMap.expectedFigureQids || []
);

// Automatically discover locally bundled image files inside src/data/questionBank/figures/
const bundledFigureUrls =
  typeof import.meta.glob === 'function'
    ? (import.meta.glob('./figures/*.{png,jpg,jpeg,webp,gif,svg,PNG,JPG,JPEG,WEBP,SVG}', {
        eager: true,
        query: '?url',
        import: 'default',
      }) as Record<string, string>)
    : {};

// Automatically discover locally bundled raw source files (CSV, XLSX, ZIP, JSON) inside src/data/questionBank/sources/
const bundledSourceUrls =
  typeof import.meta.glob === 'function'
    ? (import.meta.glob('./sources/*.{csv,xlsx,xls,zip,json,CSV,XLSX,ZIP,JSON}', {
        eager: true,
        query: '?url',
        import: 'default',
      }) as Record<string, string>)
    : {};

export interface BundledSourceFile {
  filename: string;
  url: string;
}

export function getBundledSourceFiles(): BundledSourceFile[] {
  return Object.entries(bundledSourceUrls).map(([pathKey, url]) => ({
    filename: pathKey.split('/').pop() || pathKey,
    url,
  }));
}

export function getTTFiguresForQid(subject: SubjectCode, qid: string): string[] {
  if (subject !== 'TT') return [];
  const list = typedTTFiguresMap.matchedByQid[String(qid)];
  return Array.isArray(list) ? list : [];
}

export function getWcsEdFiguresForQid(subject: SubjectCode, qid: string): string[] {
  if (subject !== 'WCS' && subject !== 'ED') return [];
  const list = typedWcsEdFiguresMap.matchedByQid[String(qid)];
  return Array.isArray(list) ? list : [];
}

export function getWcsEdOptionFiguresForQid(
  subject: SubjectCode,
  qid: string
): Partial<Record<'0' | '1' | '2' | '3', string>> {
  if (subject !== 'WCS' && subject !== 'ED') return {};
  return typedWcsEdFiguresMap.optionMatchedByQid[String(qid)] || {};
}

export function getFiguresForQid(subject: SubjectCode, qid: string): string[] {
  if (subject === 'TT') return getTTFiguresForQid(subject, qid);
  if (subject === 'WCS' || subject === 'ED') return getWcsEdFiguresForQid(subject, qid);
  return [];
}

export function getQuestionFigureKeys(
  question: Pick<Question, 'subject' | 'qid' | 'questionImageKey' | 'questionImageKeys'>
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const add = (key?: string) => {
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(key);
  };

  if (Array.isArray(question.questionImageKeys)) {
    for (const k of question.questionImageKeys) add(k);
  }
  add(question.questionImageKey);

  // Always include bundled QID-mapped local figures (TT and WCS/ED)
  for (const k of getFiguresForQid(question.subject, question.qid)) {
    add(k);
  }

  return result;
}

function normalizeQuestionOptionIdentities(q: Question): Question {
  const normalizedOptions = q.options.map((opt, idx) => {
    const safeIdx = idx as 0 | 1 | 2 | 3;
    return {
      ...opt,
      id: opt.id ?? ORIGINAL_OPTION_IDS[safeIdx],
      originalIndex: opt.originalIndex ?? safeIdx,
      isCorrect: safeIdx === q.correctOptionIndex,
    };
  }) as Question['options'];

  return {
    ...q,
    options: normalizedOptions,
  };
}

function enrichQuestionWithBundledFigures(q: Question): Question {
  const mappedQFigs = getFiguresForQid(q.subject, q.qid);
  const optMap = getWcsEdOptionFiguresForQid(q.subject, q.qid);
  const hasOptMap = Object.keys(optMap).length > 0;

  if (mappedQFigs.length === 0 && !hasOptMap) return q;

  const mergedKeys = Array.from(
    new Set([
      ...(Array.isArray(q.questionImageKeys) ? q.questionImageKeys : []),
      ...(q.questionImageKey ? [q.questionImageKey] : []),
      ...mappedQFigs,
    ])
  );

  const enrichedOptions = hasOptMap
    ? (q.options.map((opt, idx) => {
        const mappedOptKey = optMap[String(idx) as '0' | '1' | '2' | '3'];
        return mappedOptKey && !opt.imageKey ? { ...opt, imageKey: mappedOptKey } : opt;
      }) as Question['options'])
    : q.options;

  return {
    ...q,
    ...(mergedKeys.length > 0
      ? {
          questionImageKey: mergedKeys[0],
          questionImageKeys: mergedKeys,
        }
      : {}),
    options: enrichedOptions,
  };
}

export function getBundledQuestions(): Question[] {
  return [
    ...(ttQuestions as Question[]).map(enrichQuestionWithBundledFigures).map(normalizeQuestionOptionIdentities),
    ...(esQuestions as Question[]).map(normalizeQuestionOptionIdentities),
    ...(wcsQuestions as Question[]).map(enrichQuestionWithBundledFigures).map(normalizeQuestionOptionIdentities),
    ...(edQuestions as Question[]).map(enrichQuestionWithBundledFigures).map(normalizeQuestionOptionIdentities),
  ];
}

export function getBundledPreviousPapers(): PreviousPaperMeta[] {
  return previousPapers as PreviousPaperMeta[];
}

function getMimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/png';
}

export function getBundledFigures(): FigureAsset[] {
  const map = bundledFigures as Record<string, Omit<FigureAsset, 'key'> | string>;
  const fromJson: FigureAsset[] = Object.entries(map).map(([key, val]) => {
    if (typeof val === 'string') {
      return {
        key,
        filename: key,
        mimeType: val.startsWith('data:image/jpeg') ? 'image/jpeg' : getMimeFromName(key),
        dataUrl: val,
        updatedAt: Date.now(),
      };
    }
    return {
      key,
      ...val,
    };
  });

  const fromFolder: FigureAsset[] = Object.entries(bundledFigureUrls).map(([pathKey, url]) => {
    const filename = pathKey.split('/').pop() || pathKey;
    return {
      key: filename,
      filename,
      mimeType: getMimeFromName(filename),
      dataUrl: url,
      updatedAt: Date.now(),
    };
  });

  const now = Date.now();
  const fromPublicMaps: FigureAsset[] = [];

  const ttPublicGroups = [
    ...Object.values(typedTTFiguresMap.matchedByQid || {}),
    ...Object.values(typedTTFiguresMap.unmatchedByQid || {}),
  ];
  for (const paths of ttPublicGroups) {
    for (const localPath of paths) {
      const filename = localPath.split('/').pop() || localPath;
      fromPublicMaps.push({
        key: localPath,
        subject: 'TT',
        filename,
        mimeType: getMimeFromName(filename),
        dataUrl: localPath,
        updatedAt: now,
      });
    }
  }

  for (const paths of Object.values(typedWcsEdFiguresMap.matchedByQid || {})) {
    for (const localPath of paths) {
      const filename = localPath.split('/').pop() || localPath;
      fromPublicMaps.push({
        key: localPath,
        filename,
        mimeType: getMimeFromName(filename),
        dataUrl: localPath,
        updatedAt: now,
      });
    }
  }

  for (const optObj of Object.values(typedWcsEdFiguresMap.optionMatchedByQid || {})) {
    for (const localPath of Object.values(optObj || {})) {
      if (!localPath) continue;
      const filename = localPath.split('/').pop() || localPath;
      fromPublicMaps.push({
        key: localPath,
        filename,
        mimeType: getMimeFromName(filename),
        dataUrl: localPath,
        updatedAt: now,
      });
    }
  }

  return [...fromJson, ...fromFolder, ...fromPublicMaps];
}

function computeBankContentHash(questions: Question[]): string {
  let hash = 0x811c9dc5;
  const feed = (str: string) => {
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  };

  for (const q of questions) {
    feed(q.uid);
    feed(`:${q.correctOptionIndex}:`);
    feed(`${q.questionEn}|${q.questionGu}|`);
    for (const opt of q.options) {
      feed(`${opt.id || ''}|${opt.textEn}|${opt.textGu}|${opt.imageKey || ''};`);
    }
  }
  return (hash >>> 0).toString(16);
}

export function getBundledFingerprint(): string {
  const sources = getBundledSourceFiles()
    .map((s) => s.filename)
    .sort()
    .join(',');
  const figs =
    Object.keys(bundledFigureUrls).length +
    Object.keys(bundledFigures).length +
    (typedTTFiguresMap.totalImageFiles || 0) +
    (typedWcsEdFiguresMap.totalImageFiles || 0);
  const bundled = getBundledQuestions();
  const qCount = bundled.length;
  const matchedCount =
    (typedTTFiguresMap.matchedQidCount || 0) + (typedWcsEdFiguresMap.matchedQidCount || 0);
  const contentHash = computeBankContentHash(bundled);
  return `${BUNDLED_BANK_MANIFEST.version}|q:${qCount}|f:${figs}|m:${matchedCount}|h:${contentHash}|s:${sources}`;
}
