import React from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { ExamReportDocument } from '@/src/components/ExamReportDocument';
import { APP_INFO } from '@/src/config/appInfo';
import { resolveAssetUrl } from '@/src/services/assetUrl';
import { buildPdfFileName } from '@/src/services/pdfReportData';
import type { ExamResult, StudentProfile } from '@/src/types/cbt';

let cachedLogoDataUrl: string | null = null;

export async function getPreloadedLogoDataUrl(): Promise<string> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  const url = resolveAssetUrl('/branding/icon.png');
  try {
    const resp = await fetch(url);
    if (!resp.ok) return url;
    const blob = await resp.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || url));
      reader.onerror = () => reject(new Error('Failed to read logo'));
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return url;
  }
}

async function ensureLocalFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 12px "Noto Sans Gujarati"'),
      document.fonts.load('700 12px "Noto Sans Gujarati"'),
      document.fonts.load('400 12px "Plus Jakarta Sans"'),
      document.fonts.load('700 12px "Plus Jakarta Sans"'),
      document.fonts.load('600 12px "JetBrains Mono"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Proceed cleanly even if FontFaceSet throws on older WebViews
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

export interface GeneratedPdfResult {
  fileName: string;
  bytes: Uint8Array;
  blob: Blob;
  base64: string;
}

export async function generateExamResultPdf(
  result: ExamResult,
  profileOverride?: StudentProfile
): Promise<GeneratedPdfResult> {
  const [logoDataUrl] = await Promise.all([
    getPreloadedLogoDataUrl(),
    ensureLocalFontsLoaded(),
  ]);

  const fileName = buildPdfFileName(result, profileOverride);

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = '794px';
  host.style.backgroundColor = '#FFFFFF';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const root = createRoot(host);
  try {
    root.render(
      React.createElement(ExamReportDocument, {
        result,
        profileOverride,
        logoSrc: logoDataUrl,
      })
    );

    // Allow React commit + image decode + browser text layout
    await new Promise<void>((resolve) =>
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => window.setTimeout(resolve, 60))
      )
    );

    const target = (host.firstElementChild as HTMLElement | null) || host;
    const canvas = await html2canvas(target, {
      scale: 2.5,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#FFFFFF',
      logging: false,
      windowWidth: 794,
      onclone: (clonedDoc) => {
        clonedDoc.documentElement.classList.remove('dark');
      },
    });

    const imgData = canvas.toDataURL('image/png');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidthMm = 210;
    const pageHeightMm = 297;
    const renderedHeightMm = (canvas.height * pageWidthMm) / canvas.width;

    // Fit cleanly on single A4 portrait page
    if (renderedHeightMm <= pageHeightMm + 1) {
      doc.addImage(imgData, 'PNG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
    } else {
      // Scale proportionally to fit inside 297mm height centered horizontally if slightly tall
      const scaleFactor = pageHeightMm / renderedHeightMm;
      const fittedWidth = pageWidthMm * scaleFactor;
      const xOffset = (pageWidthMm - fittedWidth) / 2;
      doc.addImage(imgData, 'PNG', xOffset, 0, fittedWidth, pageHeightMm, undefined, 'FAST');
    }

    const arrayBuf = doc.output('arraybuffer');
    const bytes = new Uint8Array(arrayBuf);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const base64 = uint8ArrayToBase64(bytes);

    return {
      fileName,
      bytes,
      blob,
      base64,
    };
  } finally {
    root.unmount();
    host.remove();
  }
}

export async function downloadPdfReport(
  result: ExamResult,
  profileOverride?: StudentProfile
): Promise<{ fileName: string; message: string }> {
  const generated = await generateExamResultPdf(result, profileOverride);

  // Optional desktop File System Access API (Windows/Chrome/Edge) when user triggers save
  const win = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName: string;
      types: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<{
      createWritable: () => Promise<{
        write: (data: Blob) => Promise<void>;
        close: () => Promise<void>;
      }>;
    }>;
  };

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: generated.fileName,
        types: [
          {
            description: 'PDF Document',
            accept: { 'application/pdf': ['.pdf'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(generated.blob);
      await writable.close();
      return {
        fileName: generated.fileName,
        message: `Saved PDF: ${generated.fileName}`,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          fileName: generated.fileName,
          message: 'PDF save cancelled.',
        };
      }
      // Fall back cleanly to standard anchor blob download
    }
  }

  // On Android native APK, write into Cache or Downloads / trigger download cleanly
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.writeFile({
        path: generated.fileName,
        data: generated.base64,
        directory: Directory.Documents,
        recursive: true,
      });
      return {
        fileName: generated.fileName,
        message: `Saved PDF to Documents/${generated.fileName}`,
      };
    } catch {
      // Fallback to Blob download or Cache share
    }
  }

  const url = URL.createObjectURL(generated.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = generated.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);

  return {
    fileName: generated.fileName,
    message: `Downloaded ${generated.fileName}`,
  };
}

export async function sharePdfReport(
  result: ExamResult,
  profileOverride?: StudentProfile
): Promise<{
  method: 'capacitor' | 'web-share' | 'download-fallback' | 'cancelled';
  fileName: string;
  message: string;
}> {
  const generated = await generateExamResultPdf(result, profileOverride);
  const shareTitle = `${APP_INFO.appName} - Exam Performance Report`;
  const shareText = `${result.title} (${result.obtainedMarks}/${result.totalMarks} Marks)`;

  // 1. Native Android (Capacitor Filesystem + Share plugins using Cache + FileProvider)
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.writeFile({
        path: generated.fileName,
        data: generated.base64,
        directory: Directory.Cache,
        recursive: true,
      });
      const uriResult = await Filesystem.getUri({
        directory: Directory.Cache,
        path: generated.fileName,
      });

      await Share.share({
        title: shareTitle,
        text: shareText,
        files: [uriResult.uri],
        dialogTitle: 'Share PDF Exam Report',
      });

      return {
        method: 'capacitor',
        fileName: generated.fileName,
        message: 'Opened Android share sheet with PDF attachment.',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('cancel') || msg.includes('abort')) {
        return {
          method: 'cancelled',
          fileName: generated.fileName,
          message: 'PDF sharing cancelled.',
        };
      }
      // Fall through to Web Share / download fallback if plugin fails
    }
  }

  // 2. Web / PWA File Share via navigator.canShare({ files })
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const pdfFile = new File([generated.blob], generated.fileName, {
        type: 'application/pdf',
      });
      if (
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          files: [pdfFile],
        });
        return {
          method: 'web-share',
          fileName: generated.fileName,
          message: 'PDF report shared.',
        };
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          method: 'cancelled',
          fileName: generated.fileName,
          message: 'PDF sharing cancelled.',
        };
      }
      // Fall through to download fallback
    }
  }

  // 3. Unsupported File Sharing Fallback: Download PDF + Clear Instructions
  const url = URL.createObjectURL(generated.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = generated.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);

  return {
    method: 'download-fallback',
    fileName: generated.fileName,
    message: `Direct PDF file sharing is not supported in this browser. Downloaded "${generated.fileName}" — open WhatsApp, Gmail, or Telegram and attach this downloaded PDF manually.`,
  };
}
