import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface ImageZoomModalProps {
  src: string;
  alt: string;
  onClose: () => void;
}

export const ImageZoomModal: React.FC<ImageZoomModalProps> = ({ src, alt, onClose }) => {
  const [scale, setScale] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const zoomIn = () => setScale((s) => Math.min(4, Math.round((s + 0.5) * 10) / 10));
  const zoomOut = () => setScale((s) => Math.max(0.5, Math.round((s - 0.5) * 10) / 10));
  const reset = () => setScale(1);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [onClose]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback: modal already occupies full viewport (fixed inset-0)
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-slate-950/92 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Zoomed Figure Viewer"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-[#0F294A] text-white border-b border-blue-900/60 shrink-0">
        <span className="text-sm font-semibold truncate pr-3">{alt}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={zoomOut}
            aria-label="Zoom Out"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <ZoomOut className="w-5 h-5" />
          </button>
          <span className="font-mono-nums text-xs px-2 min-w-[48px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            aria-label="Zoom In"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <ZoomIn className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Reset Zoom"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-white/10 hover:bg-white/20"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Image Viewer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-orange-600 hover:bg-orange-500 ml-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div
        className="flex-1 overflow-auto flex items-center justify-center p-4 touch-pan-x touch-pan-y"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white rounded-xl p-2 shadow-2xl max-w-full max-h-full overflow-auto">
          <img
            src={src}
            alt={alt}
            onClick={() => setScale((s) => (s === 1 ? 2 : 1))}
            style={
              scale === 1
                ? undefined
                : {
                    width: `${Math.round(scale * 100)}%`,
                    maxWidth: 'none',
                    maxHeight: 'none',
                  }
            }
            className="w-auto h-auto max-w-full max-h-[80vh] object-contain select-none cursor-zoom-in"
          />
        </div>
      </div>
    </div>
  );
};
