import manifest from './manifest.json';
import ttQuestions from './tt.json';
import esQuestions from './es.json';
import wcsQuestions from './wcs.json';
import edQuestions from './ed.json';
import previousPapers from './previousPapers.json';
import bundledFigures from './figures.json';
import ttFiguresMap from './ttFiguresMap.json';
import type {
  FigureAsset,
  PreviousPaperMeta,
  Question,
  QuestionBankManifest,
  SubjectCode,
} from '@/src/types/cbt';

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

const typedTTFiguresMap = ttFiguresMap as TTFiguresMapData;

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

  // Always include bundled QID-mapped local figures for TT (non-destructive fallback)
  for (const k of getTTFiguresForQid(question.subject, question.qid)) {
    add(k);
  }

  return result;
}

export function getBundledQuestions(): Question[] {
  const enrichedTT = (ttQuestions as Question[]).map((q) => {
    const mapped = getTTFiguresForQid('TT', q.qid);
    if (mapped.length === 0) return q;
    const mergedKeys = Array.from(
      new Set([
        ...(Array.isArray(q.questionImageKeys) ? q.questionImageKeys : []),
        ...(q.questionImageKey ? [q.questionImageKey] : []),
        ...mapped,
      ])
    );
    return {
      ...q,
      questionImageKey: mergedKeys[0],
      questionImageKeys: mergedKeys,
    };
  });

  return [
    ...enrichedTT,
    ...(esQuestions as Question[]),
    ...(wcsQuestions as Question[]),
    ...(edQuestions as Question[]),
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
  const fromTTPublicMap: FigureAsset[] = [];
  const allPublicGroups = [
    ...Object.values(typedTTFiguresMap.matchedByQid || {}),
    ...Object.values(typedTTFiguresMap.unmatchedByQid || {}),
  ];
  for (const paths of allPublicGroups) {
    for (const localPath of paths) {
      const filename = localPath.split('/').pop() || localPath;
      fromTTPublicMap.push({
        key: localPath,
        subject: 'TT',
        filename,
        mimeType: getMimeFromName(filename),
        dataUrl: localPath,
        updatedAt: now,
      });
    }
  }

  return [...fromJson, ...fromFolder, ...fromTTPublicMap];
}

export function getBundledFingerprint(): string {
  const sources = getBundledSourceFiles()
    .map((s) => s.filename)
    .sort()
    .join(',');
  const figs =
    Object.keys(bundledFigureUrls).length +
    Object.keys(bundledFigures).length +
    (typedTTFiguresMap.totalImageFiles || 0);
  const qCount =
    (ttQuestions as unknown[]).length +
    (esQuestions as unknown[]).length +
    (wcsQuestions as unknown[]).length +
    (edQuestions as unknown[]).length;
  return `${BUNDLED_BANK_MANIFEST.version}|q:${qCount}|f:${figs}|m:${typedTTFiguresMap.matchedQidCount}|s:${sources}`;
}
