import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Maximize2, X, RotateCcw } from 'lucide-react';

const VIDEO_SRC = '/video/ricoz-preview.mp4';
const POSTER_SRC = '/video/ricoz-poster.jpg';

/**
 * Glowing "Watch video" CTA pill button (inspired by babyjet.cv navbar trigger).
 */
export function WatchVideoButton({ onClick, className = '', label = 'Watch video' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`rz-watch rz-colors text-xs xl:text-sm font-semibold text-slate-800 dark:text-slate-100 shrink-0 ${className}`}
    >
      <span className="rz-watch-icon text-white shrink-0">
        <Play size={12} className="fill-white" />
      </span>
      <span>{label}</span>
    </button>
  );
}

/**
 * Floating bottom-right interactive video preview widget + full Theater Video Modal.
 */
export default function FloatingVideoWidget({
  isModalOpen = false,
  onOpenModal,
  onCloseModal,
  showMini = true,
  title = 'How it works',
  modalTitle = 'How Ricoz Analytics works'
}) {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMiniLoading, setIsMiniLoading] = useState(true);
  const [miniError, setMiniError] = useState(false);
  const [modalError, setModalError] = useState(false);

  const miniVideoRef = useRef(null);
  const modalVideoRef = useRef(null);

  // Sync play/pause state on the mini looping preview
  useEffect(() => {
    const vid = miniVideoRef.current;
    if (!vid) return;

    if (isModalOpen || isPaused) {
      vid.pause();
    } else if (showMini && !isDismissed) {
      const p = vid.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Autoplay may be blocked in strict environments; show play overlay
          setIsPaused(true);
        });
      }
    }
  }, [isPaused, isModalOpen, showMini, isDismissed]);

  // Escape key closes theater modal
  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onCloseModal) {
        onCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, onCloseModal]);

  const handleToggleMiniPlay = (e) => {
    e.stopPropagation();
    setIsPaused((prev) => !prev);
  };

  const handleReloadMini = (e) => {
    e.stopPropagation();
    setMiniError(false);
    setIsMiniLoading(true);
    if (miniVideoRef.current) {
      miniVideoRef.current.load();
    }
  };

  return (
    <>
      {/* 1. Floating Bottom-Right Preview Screen */}
      {showMini && !isDismissed && !isModalOpen && (
        <aside className="rz-mini" aria-label={title}>
          <div className="rz-float rz-colors">
            <div className="rz-bar">
              <span>{title}</span>
              <button
                type="button"
                onClick={handleToggleMiniPlay}
                aria-label={isPaused ? 'Play preview video' : 'Pause preview video'}
                title={isPaused ? 'Play' : 'Pause'}
              >
                {isPaused ? <Play size={16} className="fill-white" /> : <Pause size={16} />}
              </button>
              <button
                type="button"
                onClick={() => onOpenModal && onOpenModal()}
                aria-label="Maximize video"
                title="Maximize"
              >
                <Maximize2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                aria-label="Close floating video"
                title="Close"
              >
                <X size={17} />
              </button>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenModal && onOpenModal()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && onOpenModal) {
                  e.preventDefault();
                  onOpenModal();
                }
              }}
              aria-label="Open full Ricoz Analytics walkthrough video"
              className="rz-screen group"
            >
              <video
                ref={miniVideoRef}
                src={VIDEO_SRC}
                poster={POSTER_SRC}
                muted
                loop
                autoPlay
                playsInline
                preload="auto"
                onCanPlay={() => setIsMiniLoading(false)}
                onLoadedData={() => setIsMiniLoading(false)}
                onError={() => {
                  setIsMiniLoading(false);
                  setMiniError(true);
                }}
              />

              {isMiniLoading && !miniError && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#23060D]/45 pointer-events-none">
                  <div className="w-8 h-8 rounded-full border-2 border-white/25 border-t-rose-400 animate-spin" />
                </div>
              )}

              {miniError && (
                <div
                  onClick={handleReloadMini}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#23060D] text-white text-xs font-medium p-3 text-center"
                >
                  <span>Preview paused</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#3B0A14] font-semibold">
                    <RotateCcw size={12} /> Reload
                  </span>
                </div>
              )}

              <span className={`rz-play ${isPaused ? 'opacity-100' : 'opacity-0'}`}>
                <Play size={20} className="fill-[#7C0B1E] text-[#7C0B1E]" />
              </span>
            </div>
          </div>
        </aside>
      )}

      {/* 2. Large Theater Video Modal (with full controls & audio) */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#120408]/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
          onClick={() => onCloseModal && onCloseModal()}
        >
          <div
            className="rz-large-dialog rz-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rz-bar">
              <span>{modalTitle}</span>
              <button
                type="button"
                onClick={() => onCloseModal && onCloseModal()}
                aria-label="Close video modal"
                title="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="relative bg-black">
              <video
                ref={modalVideoRef}
                src={VIDEO_SRC}
                poster={POSTER_SRC}
                controls
                autoPlay
                playsInline
                onError={() => setModalError(true)}
              />
              {modalError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#2B0710] text-white p-6 text-center">
                  <p className="text-sm font-medium">Unable to load walkthrough video.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(false);
                      if (modalVideoRef.current) modalVideoRef.current.load();
                    }}
                    className="px-4 py-2 rounded-full bg-white text-[#3B0A14] text-xs font-bold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
