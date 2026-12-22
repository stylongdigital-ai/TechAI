import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  Image as ImageIcon,
  Mic,
  MoreVertical,
  RefreshCcw,
} from 'lucide-react';
import type { LanguageOption, PendingAttachment } from '../types/techai';

interface CameraSheetProps {
  open: boolean;
  language: LanguageOption;
  onClose: () => void;
  onCapture: (attachment: PendingAttachment) => void;
  onFallbackGallery: () => void;
  onMicClick: () => void;
}

export function CameraSheet({
  open,
  language,
  onClose,
  onCapture,
  onFallbackGallery,
  onMicClick,
}: CameraSheetProps) {
  const isEn = language === 'English';
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [errorMsg, setErrorMsg] = useState('');
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [flash, setFlash] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setReady(false);
  }, []);

  const startStream = useCallback(
    async (facing: 'environment' | 'user') => {
      stopStream();
      setErrorMsg('');

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg(
          isEn
            ? 'Camera is not supported in this browser.'
            : 'A câmara não é suportada neste navegador.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setReady(true);
      } catch {
        // Retry with any available camera if ideal facingMode fails
        try {
          const fallbackStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
          streamRef.current = fallbackStream;
          if (videoRef.current) {
            videoRef.current.srcObject = fallbackStream;
            await videoRef.current.play().catch(() => {});
          }
          setReady(true);
        } catch {
          setErrorMsg(
            isEn
              ? 'Could not access the camera. Allow camera permission or pick a photo.'
              : 'Não foi possível aceder à câmara. Permite o acesso ou escolhe uma foto.'
          );
        }
      }
    },
    [isEn, stopStream]
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setMenuOpen(false);
      setErrorMsg('');
      return;
    }
    void startStream(facingMode);
    return () => {
      stopStream();
    };
  }, [open, facingMode, startStream, stopStream]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleShutter = () => {
    const video = videoRef.current;
    if (!video || !ready || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    const maxDim = 1600;
    let w = video.videoWidth;
    let h = video.videoHeight;
    if (w > maxDim || h > maxDim) {
      const ratio = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, w, h);

    setFlash(true);
    window.setTimeout(() => setFlash(false), 160);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const base64 = dataUrl.split(',')[1] || '';
    const byteSize = Math.round((base64.length * 3) / 4);
    const fileName = `foto_${Date.now()}.jpg`;

    stopStream();
    onCapture({
      name: fileName,
      mimeType: 'image/jpeg',
      data: base64,
      kind: 'image',
      previewUrl: dataUrl,
      size: byteSize,
    });
  };

  const handleSwitchCamera = () => {
    setMenuOpen(false);
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Camera' : 'Câmara'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Floating Rounded Camera Sheet matching user's reference */}
      <div className="relative w-full sm:max-w-lg sm:mx-auto sm:mb-4 h-[74dvh] max-h-[720px] min-h-[420px] rounded-t-[28px] sm:rounded-[28px] overflow-hidden bg-neutral-950 border border-white/12 shadow-2xl flex flex-col">
        {/* Live Camera Video */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 w-full h-full object-cover ${
            facingMode === 'user' ? '-scale-x-100' : ''
          }`}
        />

        {/* Shutter Flash Feedback */}
        {flash && (
          <div className="absolute inset-0 bg-white/80 pointer-events-none z-20" />
        )}

        {/* Fallback when camera permission unavailable */}
        {errorMsg && (
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-8 text-center text-white bg-neutral-950/95">
            <div className="w-14 h-14 rounded-full border border-white/20 flex items-center justify-center mb-4">
              <Camera className="w-6 h-6 text-white/80" />
            </div>
            <p className="text-sm text-neutral-300 max-w-xs mb-6 leading-relaxed">
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onFallbackGallery();
              }}
              className="min-h-[44px] px-5 rounded-full bg-white text-black text-sm font-medium inline-flex items-center gap-2 hover:bg-neutral-200 transition-colors"
            >
              <ImageIcon className="w-4 h-4" />
              {isEn ? 'Choose photo' : 'Escolher foto'}
            </button>
          </div>
        )}

        {/* Subtle bottom scrim so floating controls stay crisp over bright scenes */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/70 via-black/30 to-transparent z-10" />

        {/* More options popover */}
        {menuOpen && (
          <div className="absolute right-6 bottom-32 z-30 min-w-[180px] rounded-2xl border border-white/15 bg-black/90 backdrop-blur-md p-1.5 text-white shadow-xl">
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium hover:bg-white/10 transition-colors"
            >
              <RefreshCcw className="w-4 h-4 shrink-0" />
              {isEn ? 'Switch camera' : 'Trocar câmara'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onClose();
                onFallbackGallery();
              }}
              className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium hover:bg-white/10 transition-colors"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              {isEn ? 'Choose from gallery' : 'Escolher da galeria'}
            </button>
          </div>
        )}

        {/* Floating Bottom Controls Bar */}
        <div className="relative z-20 mt-auto px-6 pb-5 pt-4">
          {/* Primary Shutter Row: Back — Shutter — More */}
          <div className="flex items-center justify-center gap-8 sm:gap-11 mb-4">
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Back' : 'Voltar'}
              className="w-12 h-12 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleShutter}
              disabled={!ready}
              aria-label={isEn ? 'Take photo' : 'Tirar foto'}
              className="w-[78px] h-[78px] rounded-full p-[5px] bg-white/30 backdrop-blur-xs border border-white/40 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-45"
            >
              <span className="w-full h-full rounded-full bg-white block shadow-sm" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={isEn ? 'More options' : 'Mais opções'}
              className="w-12 h-12 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center transition-colors"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>

          {/* Lower Corner Row: Mic (left) — Minimize Chevron (right) */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onMicClick();
              }}
              aria-label={isEn ? 'Dictate message' : 'Ditar mensagem'}
              className="w-10 h-10 rounded-full text-white/90 hover:bg-white/15 flex items-center justify-center transition-colors"
            >
              <Mic className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close camera' : 'Fechar câmara'}
              className="w-10 h-10 rounded-full text-white/90 hover:bg-white/15 flex items-center justify-center transition-colors"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
