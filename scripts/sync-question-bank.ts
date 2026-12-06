import fs from 'fs';
import path from 'path';

type SubjectCode = 'TT' | 'ES' | 'WCS' | 'ED';

interface SourceWcsEdItem {
  qid: number | string;
  subject: 'WCS' | 'ED';
  question: string;
  options: [string, string, string, string];
  correctOption: 1 | 2 | 3 | 4;
  timeLimitSeconds?: number;
}

interface QuestionOption {
  id?: 'A' | 'B' | 'C' | 'D';
  originalIndex?: 0 | 1 | 2 | 3;
  textEn: string;
  textGu: string;
  imageKey?: string;
}

interface QuestionRecord {
  uid: string;
  subject: SubjectCode;
  qid: string;
  questionEn: string;
  questionGu: string;
  options: [QuestionOption, QuestionOption, QuestionOption, QuestionOption];
  correctOptionIndex: 0 | 1 | 2 | 3;
  questionImageKey?: string;
  questionImageKeys?: string[];
  sourceFile?: string;
  importedAt: number;
}

const ROOT = process.cwd();
const QB_DIR = path.join(ROOT, 'src', 'data', 'questionBank');
const TT_FIG_DIR = path.join(ROOT, 'public', 'figures', 'tt');
const WCS_ED_FIG_DIR = path.join(ROOT, 'public', 'figures', 'wcs-ed');

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg)$/i;

// Verified QIDs from wcs-ed-source.json whose question/options depend on visual figures
const WCS_ED_FIGURE_REQUIRED_QIDS: ReadonlyArray<string> = [
  '520',
  '521',
  '522',
  '523',
  '524',
  '526',
  '527',
  '528',
  '529',
  '531',
  '532',
  '533',
  '534',
  '535',
  '536',
  '537',
  '538',
  '539',
  '540',
  '541',
  '542',
  '543',
  '544',
];

function isValidImageFile(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return false;
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size < 16) return false;
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.gif') {
    const head = buf.subarray(0, 6).toString('ascii');
    return head === 'GIF87a' || head === 'GIF89a';
  }
  return true;
}

function splitQuestionVerbatim(raw: string): { en: string; gu: string } {
  const s = raw.trim();
  const m = s.match(/^(.+?[?.])\s+([\s\S]+)$/);
  if (m) {
    return { en: m[1].trim(), gu: m[2].trim() };
  }
  const guIdx = s.search(/[\u0A80-\u0AFF]/);
  if (guIdx > 0) {
    return { en: s.slice(0, guIdx).trim(), gu: s.slice(guIdx).trim() };
  }
  return { en: s, gu: s };
}

function splitOptionVerbatim(raw: string): { en: string; gu: string } {
  const s = raw.trim();
  if (/^[A-D]$/.test(s)) {
    return { en: s, gu: s };
  }

  const words = s.split(/\s+/);
  if (words.length >= 2 && words.length % 2 === 0) {
    const half = words.slice(0, words.length / 2).join(' ');
    const second = words.slice(words.length / 2).join(' ');
    if (half === second) {
      return { en: half, gu: second };
    }
  }

  const guIdx = s.search(/[\u0A80-\u0AFF]/);
  if (guIdx > 0) {
    const beforeGu = s.slice(0, guIdx);
    const fromGu = s.slice(guIdx);

    const degMatch = beforeGu.match(/^(\d+o\s+)(.+?)\s+\1$/);
    if (degMatch) {
      return {
        en: (degMatch[1] + degMatch[2]).trim(),
        gu: (degMatch[1] + fromGu).trim(),
      };
    }

    const qIdx = beforeGu.lastIndexOf(" '");
    if (qIdx > 0 && beforeGu.slice(qIdx).trim() === "'") {
      return {
        en: beforeGu.slice(0, qIdx).trim(),
        gu: (beforeGu.slice(qIdx).trim() + fromGu).trim(),
      };
    }

    return { en: beforeGu.trim(), gu: fromGu.trim() };
  }

  return { en: s, gu: s };
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function syncTTFigures(ttQids: Set<string>) {
  const files = fs.existsSync(TT_FIG_DIR)
    ? fs
        .readdirSync(TT_FIG_DIR)
        .filter((f) => IMAGE_EXT_RE.test(f))
        .sort(naturalCompare)
    : [];

  const matchedByQid: Record<string, string[]> = {};
  const unmatchedByQid: Record<string, string[]> = {};
  const invalidFiles: string[] = [];

  for (const file of files) {
    const full = path.join(TT_FIG_DIR, file);
    if (!isValidImageFile(full)) {
      invalidFiles.push(file);
      continue;
    }

    const stem = path.parse(file).name;
    const match = stem.match(/^(\d+)(?:_[a-z0-9]+)?$/i);
    if (!match) {
      unmatchedByQid[stem] = [...(unmatchedByQid[stem] || []), `/figures/tt/${file}`];
      continue;
    }

    const qid = match[1];
    const publicPath = `/figures/tt/${file}`;
    if (ttQids.has(qid)) {
      matchedByQid[qid] = [...(matchedByQid[qid] || []), publicPath];
    } else {
      unmatchedByQid[qid] = [...(unmatchedByQid[qid] || []), publicPath];
    }
  }

  const orderedMatched: Record<string, string[]> = {};
  for (const qid of Object.keys(matchedByQid).sort(naturalCompare)) {
    orderedMatched[qid] = matchedByQid[qid];
  }

  const ttMap = {
    subject: 'TT',
    basePath: '/figures/tt/',
    totalImageFiles: files.length - invalidFiles.length,
    matchedQidCount: Object.keys(orderedMatched).length,
    unmatchedQidCount: Object.keys(unmatchedByQid).length,
    matchedByQid: orderedMatched,
    unmatchedByQid,
    invalidFiles,
  };

  fs.writeFileSync(
    path.join(QB_DIR, 'ttFiguresMap.json'),
    JSON.stringify(ttMap, null, 2) + '\n',
    'utf8'
  );

  return ttMap;
}

function syncWcsEdFigures(wcsEdQidSet: Set<string>) {
  const files = fs.existsSync(WCS_ED_FIG_DIR)
    ? fs
        .readdirSync(WCS_ED_FIG_DIR)
        .filter((f) => IMAGE_EXT_RE.test(f))
        .sort(naturalCompare)
    : [];

  const matchedByQid: Record<string, string[]> = {};
  const optionMatchedByQid: Record<string, Partial<Record<'0' | '1' | '2' | '3', string>>> = {};
  const compositeByQid: Record<string, string> = {};
  const unresolvedFiles: string[] = [];
  const invalidFiles: string[] = [];

  const optionLetterMap: Record<string, '0' | '1' | '2' | '3'> = {
    a: '0',
    b: '1',
    c: '2',
    d: '3',
    opt1: '0',
    opt2: '1',
    opt3: '2',
    opt4: '3',
    opta: '0',
    optb: '1',
    optc: '2',
    optd: '3',
  };

  // Resolve verified WCS/ED QID: either explicit 501..544 or 1..44 source index (+500)
  const resolveVerifiedQid = (numStr: string): string | null => {
    const n = Number(numStr);
    if (!Number.isInteger(n)) return null;
    if (wcsEdQidSet.has(String(n))) return String(n);
    if (n >= 1 && n <= 44) {
      const shifted = String(500 + n);
      if (wcsEdQidSet.has(shifted)) return shifted;
    }
    return null;
  };

  for (const file of files) {
    const full = path.join(WCS_ED_FIG_DIR, file);
    if (!isValidImageFile(full)) {
      invalidFiles.push(file);
      continue;
    }

    const stem = path.parse(file).name;
    const publicPath = `/figures/wcs-ed/${file}`;

    // 1. Combined 4-panel option sheet `<num>_ABCD.ext`
    const abcdMatch = stem.match(/^(\d+)_ABCD$/i);
    if (abcdMatch) {
      const qid = resolveVerifiedQid(abcdMatch[1]);
      if (qid) {
        compositeByQid[qid] = publicPath;
        continue;
      }
    }

    // 2. Single question figure `<num>.ext` or `<num>_q.ext`
    const qMatch = stem.match(/^(\d+)(?:_q\d*)?$/i);
    if (qMatch) {
      const qid = resolveVerifiedQid(qMatch[1]);
      if (qid) {
        matchedByQid[qid] = [...(matchedByQid[qid] || []), publicPath];
        continue;
      }
    }

    // 3. Option image: `<num>_A.ext` .. `<num>_D.ext` or `<num>_opt1..4.ext`
    const optMatch = stem.match(/^(\d+)[_-](a|b|c|d|opt[1-4a-d])$/i);
    if (optMatch) {
      const qid = resolveVerifiedQid(optMatch[1]);
      const idxKey = optionLetterMap[optMatch[2].toLowerCase()];
      if (qid && idxKey) {
        optionMatchedByQid[qid] = {
          ...(optionMatchedByQid[qid] || {}),
          [idxKey]: publicPath,
        };
        continue;
      }
    }

    // Do NOT guess ambiguous filenames
    unresolvedFiles.push(file);
  }

  const orderedMatched: Record<string, string[]> = {};
  for (const qid of Object.keys(matchedByQid).sort(naturalCompare)) {
    orderedMatched[qid] = matchedByQid[qid];
  }

  const orderedOptMatched: Record<string, Partial<Record<'0' | '1' | '2' | '3', string>>> = {};
  for (const qid of Object.keys(optionMatchedByQid).sort(naturalCompare)) {
    orderedOptMatched[qid] = optionMatchedByQid[qid];
  }

  const orderedComposites: Record<string, string> = {};
  for (const qid of Object.keys(compositeByQid).sort(naturalCompare)) {
    orderedComposites[qid] = compositeByQid[qid];
  }

  const coveredQids = new Set([
    ...Object.keys(orderedMatched),
    ...Object.keys(orderedOptMatched),
  ]);
  const missingFigureQids = WCS_ED_FIGURE_REQUIRED_QIDS.filter((qid) => !coveredQids.has(qid));

  const wcsEdMap = {
    subjects: ['WCS', 'ED'],
    basePath: '/figures/wcs-ed/',
    totalImageFiles: files.length - invalidFiles.length,
    matchedQidCount: coveredQids.size,
    expectedFigureQids: [...WCS_ED_FIGURE_REQUIRED_QIDS],
    missingFigureQids,
    matchedByQid: orderedMatched,
    optionMatchedByQid: orderedOptMatched,
    compositeByQid: orderedComposites,
    unresolvedFiles,
    invalidFiles,
  };

  fs.writeFileSync(
    path.join(QB_DIR, 'wcsEdFiguresMap.json'),
    JSON.stringify(wcsEdMap, null, 2) + '\n',
    'utf8'
  );

  return wcsEdMap;
}

function main() {
  const ttRaw = JSON.parse(fs.readFileSync(path.join(QB_DIR, 'tt.json'), 'utf8')) as QuestionRecord[];
  const esRaw = JSON.parse(fs.readFileSync(path.join(QB_DIR, 'es.json'), 'utf8')) as QuestionRecord[];
  const sourceRaw = JSON.parse(
    fs.readFileSync(path.join(QB_DIR, 'wcs-ed-source.json'), 'utf8')
  ) as SourceWcsEdItem[];

  const ttQids = new Set(ttRaw.map((q) => String(q.qid)));
  const wcsEdQids = new Set(sourceRaw.map((q) => String(q.qid)));

  const ttMap = syncTTFigures(ttQids);
  const wcsEdMap = syncWcsEdFigures(wcsEdQids);

  const importedAt = 1764710400000;
  const wcsOut: QuestionRecord[] = [];
  const edOut: QuestionRecord[] = [];

  for (const src of sourceRaw) {
    const qid = String(src.qid);
    const { en: questionEn, gu: questionGu } = splitQuestionVerbatim(src.question);
    const optFigs = wcsEdMap.optionMatchedByQid[qid] || {};
    const qFigs = wcsEdMap.matchedByQid[qid] || [];

    const optIds: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
    const options = src.options.map((rawOpt, idx) => {
      const { en, gu } = splitOptionVerbatim(rawOpt);
      const fig = optFigs[String(idx) as '0' | '1' | '2' | '3'];
      const base = {
        id: optIds[idx],
        originalIndex: idx as 0 | 1 | 2 | 3,
        textEn: en,
        textGu: gu,
      };
      return fig ? { ...base, imageKey: fig } : base;
    }) as [QuestionOption, QuestionOption, QuestionOption, QuestionOption];

    if (src.correctOption < 1 || src.correctOption > 4) {
      throw new Error(`Invalid correctOption (${src.correctOption}) for QID ${qid}`);
    }

    const record: QuestionRecord = {
      uid: `${src.subject}::${qid}`,
      subject: src.subject,
      qid,
      questionEn,
      questionGu,
      options,
      correctOptionIndex: (src.correctOption - 1) as 0 | 1 | 2 | 3,
      ...(qFigs.length > 0
        ? {
            questionImageKey: qFigs[0],
            questionImageKeys: qFigs,
          }
        : {}),
      sourceFile: 'wcs-ed-source.json',
      importedAt,
    };

    if (src.subject === 'WCS') wcsOut.push(record);
    else if (src.subject === 'ED') edOut.push(record);
    else throw new Error(`Unexpected subject ${src.subject} in wcs-ed-source.json`);
  }

  fs.writeFileSync(path.join(QB_DIR, 'wcs.json'), JSON.stringify(wcsOut, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(QB_DIR, 'ed.json'), JSON.stringify(edOut, null, 2) + '\n', 'utf8');

  const manifest = {
    version: '2026.4.1',
    updatedAt: '2026-12-06',
    notes: `Gujarat ITI Welder 2026 local question bank: ${ttRaw.length} Trade Theory (TT) + ${wcsOut.length} WCS + ${edOut.length} ED + ${esRaw.length} Employability Skills (ES) = ${ttRaw.length + wcsOut.length + edOut.length + esRaw.length} questions preserved verbatim + ${ttMap.totalImageFiles} TT figures (including QID 489) + ${wcsEdMap.totalImageFiles} WCS/ED figures.`,
    expectedSourceFiles: [
      'Welder_TT_2026_Blooket_Fixed.csv',
      'Welder_ES_Blooket_2026.csv',
      'Welder_TT_Figures.zip',
      'wcs-ed-source.json',
      'public/figures/tt/*',
      'public/figures/wcs-ed/*',
    ],
  };

  fs.writeFileSync(
    path.join(QB_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8'
  );

  console.log(
    JSON.stringify(
      {
        counts: {
          TT: ttRaw.length,
          WCS: wcsOut.length,
          ED: edOut.length,
          ES: esRaw.length,
          total: ttRaw.length + wcsOut.length + edOut.length + esRaw.length,
        },
        ttFigures: {
          totalImageFiles: ttMap.totalImageFiles,
          matchedQidCount: ttMap.matchedQidCount,
          has489: Boolean(ttMap.matchedByQid['489']),
          invalidFiles: ttMap.invalidFiles,
        },
        wcsEdFigures: {
          totalImageFiles: wcsEdMap.totalImageFiles,
          matchedQidCount: wcsEdMap.matchedQidCount,
          missingFigureQidsCount: wcsEdMap.missingFigureQids.length,
          unresolvedFiles: wcsEdMap.unresolvedFiles,
          invalidFiles: wcsEdMap.invalidFiles,
        },
      },
      null,
      2
    )
  );
}

main();
