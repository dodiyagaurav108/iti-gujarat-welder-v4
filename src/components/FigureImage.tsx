import React, { useEffect, useState } from 'react';
import { ImageOff, Maximize2 } from 'lucide-react';
import { resolveAssetUrl } from '@/src/services/assetUrl';
import { getFigure } from '@/src/services/db';

const memoryFigureCache = new Map<string, string>();

export function clearFigureMemoryCache(): void {
  memoryFigureCache.clear();
}

interface FigureImageProps {
  figureKey?: string;
  alt: string;
  compact?: boolean;
  onZoom?: (src: string, alt: string) => void;
}

export const FigureImage: React.FC<FigureImageProps> = ({
  figureKey,
  alt,
  compact = false,
  onZoom,
}) => {
  const [src, setSrc] = useState<string | null>(() => {
    if (!figureKey) return null;
    if (figureKey.startsWith('data:')) return figureKey;
    if (figureKey.startsWith('/')) return resolveAssetUrl(figureKey);
    return memoryFigureCache.get(figureKey) || null;
  });
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    setMissing(false);

    if (!figureKey) {
      setSrc(null);
      return;
    }

    if (figureKey.startsWith('data:')) {
      setSrc(figureKey);
      return;
    }

    if (figureKey.startsWith('/')) {
      setSrc(resolveAssetUrl(figureKey));
      return;
    }

    const cached = memoryFigureCache.get(figureKey);
    if (cached) {
      setSrc(cached);
      return;
    }

    getFigure(figureKey)
      .then((asset) => {
        if (!active) return;
        if (asset?.dataUrl) {
          memoryFigureCache.set(figureKey, asset.dataUrl);
          setSrc(asset.dataUrl);
        } else {
          setMissing(true);
        }
      })
      .catch(() => {
        if (active) setMissing(true);
      });

    return () => {
      active = false;
    };
  }, [figureKey]);

  if (!figureKey) return null;

  if (missing) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400">
        <ImageOff className="w-4 h-4 shrink-0" />
        <span>Figure not loaded: {figureKey}</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div className="h-24 w-40 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
    );
  }

  return (
    <div className={`relative inline-block group ${compact ? 'max-w-[200px]' : 'max-w-full'}`}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onZoom?.(src, alt);
        }}
        className="block text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2 shadow-sm hover:border-orange-500 transition-colors focus-visible:outline-2 focus-visible:outline-orange-500"
        title="Tap to zoom figure"
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setMissing(true)}
          className={`w-auto h-auto max-w-full object-contain rounded-lg mx-auto ${
            compact ? 'max-h-28' : 'max-h-64 sm:max-h-72'
          }`}
        />
        <span className="mt-1.5 flex items-center justify-end gap-1 text-[11px] font-medium text-slate-500">
          <Maximize2 className="w-3 h-3" />
          <span>Tap to zoom</span>
        </span>
      </button>
    </div>
  );
};
