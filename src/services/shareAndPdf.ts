import { APP_INFO } from '@/src/config/appInfo';
import { formatDegreeSymbols } from '@/src/services/displayFormat';
import { formatTimeHMS } from '@/src/services/examEngine';
import type {
  ExamResult,
  Question,
  QuestionErrorCategory,
  StudentProfile,
} from '@/src/types/cbt';
import { SUBJECT_META } from '@/src/types/cbt';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatProfileBlock(profile?: StudentProfile): string[] {
  if (!profile) return [];
  const lines: string[] = [];
  if (profile.studentName?.trim()) lines.push(`Trainee: ${profile.studentName.trim()}`);
  if (profile.instituteName?.trim()) lines.push(`Institute: ${profile.instituteName.trim()}`);
  if (profile.enrollmentNumber?.trim()) lines.push(`Enrollment No: ${profile.enrollmentNumber.trim()}`);
  if (profile.batch?.trim()) lines.push(`Batch: ${profile.batch.trim()}`);
  if (profile.trade?.trim()) lines.push(`Trade: ${profile.trade.trim()}`);
  return lines;
}

export function formatSingleResultShareText(
  result: ExamResult,
  profile?: StudentProfile
): string {
  const subjectsList = result.subjectPerformance.map((s) => s.subject).join(', ') || 'Mixed';
  const lines: string[] = [
    `*${APP_INFO.appName} - Exam Result*`,
    `App: GUJARAT ITI WELDER CBT (v${APP_INFO.versionName})`,
    ...formatProfileBlock(profile),
    `Exam: ${result.title}`,
    `Date: ${new Date(result.completedAt).toLocaleString()}`,
    `Subject(s): ${subjectsList} | Mode: ${result.examMode === 'practice' ? 'Practice' : 'Exam'}`,
  ];

  if (result.qidRange) {
    lines.push(`QID Range: ${result.qidRange.from} - ${result.qidRange.to}`);
  }

  lines.push(
    `Total Questions: ${result.totalQuestions}`,
    `Correct: ${result.correct} | Wrong: ${result.wrong} | Unanswered: ${result.unattempted}`,
    `Marks: ${result.obtainedMarks}/${result.totalMarks} (${result.percentage}%)`,
    `Duration: ${formatTimeHMS(result.timeTakenSeconds)}`
  );

  if (result.subjectPerformance.length > 1) {
    lines.push('Subject Breakdown:');
    for (const sp of result.subjectPerformance) {
      lines.push(
        `- ${sp.subject}: ${sp.correct}/${sp.total} (${sp.obtainedMarks}/${sp.totalMarks} marks, ${sp.percentage}%)`
      );
    }
  }

  lines.push('Developer: Gaurav Dodiya, ITI Porbandar');
  return lines.join('\n');
}

export function formatAllResultsShareText(
  results: ExamResult[],
  profile?: StudentProfile,
  filterLabel?: string
): string {
  const totalExams = results.length;
  const avgPct =
    totalExams > 0
      ? Math.round((results.reduce((s, r) => s + r.percentage, 0) / totalExams) * 10) / 10
      : 0;
  const bestPct =
    totalExams > 0 ? Math.max(...results.map((r) => r.percentage)) : 0;

  const lines: string[] = [
    `*${APP_INFO.appName} - Performance Summary*`,
    `App: GUJARAT ITI WELDER CBT (v${APP_INFO.versionName})`,
    ...formatProfileBlock(profile),
    ...(filterLabel ? [`Filter: ${filterLabel}`] : []),
    `Total Exams: ${totalExams} | Average: ${avgPct}% | Best Score: ${bestPct}%`,
    '',
    'Recent Exam History:',
  ];

  const maxRows = 15;
  for (const r of results.slice(0, maxRows)) {
    const dt = new Date(r.completedAt).toLocaleDateString();
    const rangeTag = r.qidRange ? ` [QID ${r.qidRange.from}-${r.qidRange.to}]` : '';
    lines.push(
      `• ${dt} | ${r.title}${rangeTag}: ${r.obtainedMarks}/${r.totalMarks} (${r.percentage}%) [${r.correct}C/${r.wrong}W/${r.unattempted}U]`
    );
  }
  if (results.length > maxRows) {
    lines.push(`...and ${results.length - maxRows} more saved exam(s).`);
  }

  lines.push('', 'Developer: Gaurav Dodiya, ITI Porbandar');
  return lines.join('\n');
}

export function formatQuestionErrorReport(params: {
  question: Question;
  category: QuestionErrorCategory;
  description: string;
  bankVersion: string;
}): string {
  const { question, category, description, bankVersion } = params;
  const subjMeta = SUBJECT_META[question.subject];
  const correctLetter = OPTION_LETTERS[question.correctOptionIndex] || 'A';
  const correctOpt = question.options[question.correctOptionIndex];

  const lines: string[] = [
    `*${APP_INFO.appName} - Question Error Report*`,
    `App Version: v${APP_INFO.versionName} (Code ${APP_INFO.versionCode}) | Bank: ${bankVersion}`,
    `Subject: ${subjMeta.nameEn} (${question.subject})`,
    `Original QID: ${question.qid}`,
    `Issue Type: ${category}`,
    `Issue Details: ${description.trim() || 'Not specified'}`,
    '',
    'Question:',
  ];

  if (question.questionGu) lines.push(`GU: ${formatDegreeSymbols(question.questionGu)}`);
  if (question.questionEn) lines.push(`EN: ${formatDegreeSymbols(question.questionEn)}`);

  lines.push('', 'Options:');
  question.options.forEach((opt, idx) => {
    const parts = [opt.textGu, opt.textEn]
      .filter((t) => Boolean(t && t.trim()))
      .map((t) => formatDegreeSymbols(t));
    const uniqueParts = Array.from(new Set(parts));
    const imgTag = opt.imageKey ? ` [Image: ${opt.imageKey}]` : '';
    lines.push(`${OPTION_LETTERS[idx]}. ${uniqueParts.join(' / ')}${imgTag}`);
  });

  const correctText = [correctOpt?.textGu, correctOpt?.textEn]
    .filter((t) => Boolean(t && t.trim()))
    .map((t) => formatDegreeSymbols(t))
    .join(' / ');
  lines.push('', `Existing Correct Answer: ${correctLetter}${correctText ? ` (${correctText})` : ''}`);

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

export function isAndroidOrMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

export function triggerWhatsAppLink(text: string): boolean {
  try {
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}

export async function shareResultOrReport(params: {
  title: string;
  text: string;
  preferNativeOnMobile?: boolean;
}): Promise<{ method: 'native' | 'whatsapp' | 'clipboard'; message: string }> {
  const { title, text, preferNativeOnMobile = true } = params;
  const isMobile = isAndroidOrMobileDevice();

  // 1. Native Share Sheet on Android / Mobile where supported
  if (
    preferNativeOnMobile &&
    isMobile &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({ title, text });
      return { method: 'native', message: 'Share sheet opened.' };
    } catch (err) {
      // User cancelled share sheet -> do not force secondary redirect
      if (err instanceof Error && err.name === 'AbortError') {
        return { method: 'native', message: 'Share cancelled.' };
      }
      // Otherwise fall through to WhatsApp/clipboard
    }
  }

  // 2. WhatsApp link fallback (suitable on Windows & Android fallback when length fits URL limit)
  if (text.length <= 3200) {
    await copyTextToClipboard(text);
    const opened = triggerWhatsAppLink(text);
    if (opened) {
      return {
        method: 'whatsapp',
        message: 'Opened WhatsApp share (also copied text to clipboard as backup).',
      };
    }
  }

  // 3. Clipboard fallback
  const copied = await copyTextToClipboard(text);
  if (copied) {
    return {
      method: 'clipboard',
      message: 'Report copied to clipboard. Paste it into WhatsApp.',
    };
  }

  return {
    method: 'clipboard',
    message: 'Unable to open share automatically. Please copy the text manually.',
  };
}

// --- Pure Offline Client-Side PDF 1.4 Generator (Zero External Dependencies) ---

function toPdfAscii(input: string): string {
  // Type1 standard Helvetica supports printable WinAnsi / ASCII safely
  return String(input || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(input: string): string {
  return toPdfAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function clipText(input: string, maxLen: number): string {
  const clean = toPdfAscii(input);
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 3))}...`;
}

export function buildPerformancePdfBytes(
  results: ExamResult[],
  profile?: StudentProfile,
  filterLabel?: string
): Uint8Array {
  const pageW = 595; // A4 width pt
  const pageH = 842; // A4 height pt
  const marginX = 36;
  const contentW = pageW - marginX * 2;

  const pages: string[][] = [];
  let cmds: string[] = [];
  let y = pageH - 42;

  const pushPage = () => {
    if (cmds.length > 0) pages.push(cmds);
    cmds = [];
    y = pageH - 42;
  };

  const addText = (
    x: number,
    yPos: number,
    text: string,
    size = 10,
    bold = false,
    r = 0.08,
    g = 0.12,
    b = 0.2
  ) => {
    const font = bold ? 'F2' : 'F1';
    cmds.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg 1 0 0 1 ${x.toFixed(1)} ${yPos.toFixed(1)} Tm (${escapePdfString(text)}) Tj ET`
    );
  };

  const addRect = (
    x: number,
    yBottom: number,
    w: number,
    h: number,
    r: number,
    g: number,
    b: number
  ) => {
    cmds.push(
      `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x.toFixed(1)} ${yBottom.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`
    );
  };

  const addLine = (x1: number, y1: number, x2: number, y2: number) => {
    cmds.push(`0.82 0.85 0.90 RG 0.6 w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
  };

  // Header Banner
  addRect(marginX, pageH - 96, contentW, 60, 0.059, 0.161, 0.290); // #0F294A
  addText(marginX + 14, pageH - 58, 'GUJARAT ITI WELDER - PERFORMANCE REPORT', 14, true, 1, 1, 1);
  addText(
    marginX + 14,
    pageH - 76,
    `App v${APP_INFO.versionName} (Code ${APP_INFO.versionCode}) | Generated: ${new Date().toLocaleString()} | Developer: Gaurav Dodiya, ITI Porbandar`,
    8.5,
    false,
    0.92,
    0.95,
    1
  );
  y = pageH - 114;

  // Student Info (if provided)
  const profileLines = formatProfileBlock(profile);
  if (profileLines.length > 0 || filterLabel) {
    if (profileLines.length > 0) {
      addText(marginX, y, profileLines.join('   |   '), 10, true);
      y -= 16;
    }
    if (filterLabel) {
      addText(marginX, y, `Report Scope: ${filterLabel}`, 9, false, 0.35, 0.4, 0.5);
      y -= 16;
    }
  }

  // Summary Metrics
  const totalExams = results.length;
  const avgPct =
    totalExams > 0
      ? Math.round((results.reduce((s, r) => s + r.percentage, 0) / totalExams) * 10) / 10
      : 0;
  const bestPct = totalExams > 0 ? Math.max(...results.map((r) => r.percentage)) : 0;
  const totalQs = results.reduce((s, r) => s + r.totalQuestions, 0);
  const totalCorrect = results.reduce((s, r) => s + r.correct, 0);

  addRect(marginX, y - 34, contentW, 38, 0.95, 0.96, 0.98);
  addText(
    marginX + 12,
    y - 14,
    `Total Exams: ${totalExams}     Average Score: ${avgPct}%     Best Score: ${bestPct}%     Total Correct: ${totalCorrect}/${totalQs}`,
    10,
    true,
    0.059,
    0.161,
    0.290
  );
  addText(
    marginX + 12,
    y - 28,
    '100% Free | 100% Offline | No Ads | ITI Welder Trade (TT / WCS / ED / ES)',
    8,
    false,
    0.4,
    0.45,
    0.55
  );
  y -= 52;

  // Table Header helper
  const drawTableHeader = () => {
    addRect(marginX, y - 16, contentW, 20, 0.918, 0.345, 0.047); // Orange accent header
    addText(marginX + 6, y - 10, 'Date', 8.5, true, 1, 1, 1);
    addText(marginX + 76, y - 10, 'Exam / Subject / Range', 8.5, true, 1, 1, 1);
    addText(marginX + 318, y - 10, 'Qs (C/W/U)', 8.5, true, 1, 1, 1);
    addText(marginX + 402, y - 10, 'Marks', 8.5, true, 1, 1, 1);
    addText(marginX + 462, y - 10, '%', 8.5, true, 1, 1, 1);
    addText(marginX + 492, y - 10, 'Time', 8.5, true, 1, 1, 1);
    y -= 24;
  };

  if (results.length === 0) {
    addText(marginX, y, 'No exam records match the selected filter.', 10, false);
  } else {
    addText(marginX, y, 'Completed Examinations', 11, true, 0.059, 0.161, 0.290);
    y -= 14;
    drawTableHeader();

    for (const r of results) {
      if (y < 60) {
        pushPage();
        addText(marginX, y, 'Completed Examinations (Continued)', 11, true, 0.059, 0.161, 0.290);
        y -= 16;
        drawTableHeader();
      }
      const dateStr = new Date(r.completedAt).toISOString().slice(0, 10);
      const rangeStr = r.qidRange ? ` [QID ${r.qidRange.from}-${r.qidRange.to}]` : '';
      const subjStr = r.subjectPerformance.map((s) => s.subject).join('+');
      const titleLabel = clipText(`${r.title || subjStr}${rangeStr}`, 44);
      const qStats = `${r.totalQuestions} (${r.correct}/${r.wrong}/${r.unattempted})`;
      const marks = `${r.obtainedMarks}/${r.totalMarks}`;
      const timeStr = formatTimeHMS(r.timeTakenSeconds);

      addText(marginX + 6, y - 6, dateStr, 8.5);
      addText(marginX + 76, y - 6, titleLabel, 8.5);
      addText(marginX + 318, y - 6, qStats, 8.5);
      addText(marginX + 402, y - 6, marks, 8.5);
      addText(marginX + 462, y - 6, `${r.percentage}%`, 8.5, true);
      addText(marginX + 492, y - 6, timeStr, 8.5);
      addLine(marginX, y - 11, marginX + contentW, y - 11);
      y -= 18;
    }
  }

  pushPage();

  // Build PDF object tree
  const objects: string[] = [];
  const addObj = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesPlaceholderIdx = objects.length;
  objects.push(''); // placeholder for /Pages
  const pagesObjId = pagesPlaceholderIdx + 1;

  const pageObjIds: number[] = [];
  for (const pageCmds of pages) {
    const streamContent = pageCmds.join('\n');
    const contentId = addObj(
      `<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageObjIds.push(pageId);
  }

  objects[pagesPlaceholderIdx] = `<< /Type /Pages /Kids [${pageObjIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pageObjIds.length} >>`;

  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export function downloadPerformancePdf(
  results: ExamResult[],
  profile?: StudentProfile,
  filterLabel?: string
): string {
  const bytes = buildPerformancePdfBytes(results, profile, filterLabel);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const fileName = `Welder_CBT_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return fileName;
}
