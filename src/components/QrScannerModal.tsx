import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Link2,
  Loader2,
  QrCode,
  RefreshCw,
  Upload,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onVerified?: (table: { tableName: string; tableCode: string }) => void;
}

type CameraState = 'initializing' | 'scanning' | 'denied' | 'unavailable' | 'verifying' | 'verified' | 'error';

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

export const QrScannerModal: React.FC<QrScannerModalProps> = ({ open, onClose, onVerified }) => {
  const { verifyQrPayload } = useStore();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handlingScanRef = useRef(false);
  const mountedRef = useRef(true);

  const [state, setState] = useState<CameraState>('initializing');
  const [message, setMessage] = useState('');
  const [verifiedTableName, setVerifiedTableName] = useState('');
  const [manualLink, setManualLink] = useState('');
  const [showFallback, setShowFallback] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedValue = useCallback(
    async (rawQr: string) => {
      if (handlingScanRef.current) return;
      handlingScanRef.current = true;
      stopCamera();
      setState('verifying');
      setMessage('Verifying table QR code with server...');

      const result = await verifyQrPayload(rawQr);
      if (!mountedRef.current) return;

      if (result.ok && result.tableName && result.tableCode) {
        try {
          navigator.vibrate?.(60);
        } catch {
          // ignore vibration unsupported
        }
        setVerifiedTableName(result.tableName);
        setState('verified');
        setMessage(`Your Table: ${result.tableName} has been locked for billing.`);
        window.setTimeout(() => {
          if (mountedRef.current) {
            onVerified?.({ tableName: result.tableName!, tableCode: result.tableCode! });
            onClose();
          }
        }, 900);
      } else {
        setState('error');
        setMessage(
          result.error || 'Invalid QR code. Please scan an official PUNE VIBES table QR code.',
        );
      }
    },
    [verifyQrPayload, stopCamera, onClose, onVerified],
  );

  const startCamera = useCallback(async () => {
    handlingScanRef.current = false;
    setMessage('');
    setVerifiedTableName('');
    setState('initializing');
    stopCamera();

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setState('unavailable');
      setShowFallback(true);
      setMessage('Camera access is not available on this device or browser. Use a QR link or upload a QR photo below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        await video.play().catch(() => undefined);
      }

      setState('scanning');

      // Prefer native BarcodeDetector when available, with jsQR fallback for iOS/Firefox/all browsers
      const maybeDetectorCtor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
        .BarcodeDetector;
      let detector: BarcodeDetectorLike | null = null;
      if (maybeDetectorCtor) {
        try {
          detector = new maybeDetectorCtor({ formats: ['qr_code'] });
        } catch {
          detector = null;
        }
      }

      let lastScanTime = 0;

      const tick = async (timestamp: number) => {
        if (!mountedRef.current || handlingScanRef.current || !streamRef.current) return;

        if (timestamp - lastScanTime >= 110) {
          lastScanTime = timestamp;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            // 1. Try native detector
            if (detector) {
              try {
                const barcodes = await detector.detect(v);
                const hit = barcodes.find((b) => typeof b.rawValue === 'string' && b.rawValue.trim());
                if (hit?.rawValue) {
                  void handleDecodedValue(hit.rawValue);
                  return;
                }
              } catch {
                detector = null;
              }
            }

            // 2. jsQR canvas fallback
            const canvas = canvasRef.current;
            if (canvas) {
              const targetWidth = Math.min(640, v.videoWidth);
              const scale = targetWidth / v.videoWidth;
              const targetHeight = Math.round(v.videoHeight * scale);
              canvas.width = targetWidth;
              canvas.height = targetHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, targetWidth, targetHeight);
                const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: 'dontInvert',
                });
                if (code?.data) {
                  void handleDecodedValue(code.data);
                  return;
                }
              }
            }
          }
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    } catch (err) {
      if (!mountedRef.current) return;
      const errName = err instanceof Error ? err.name : '';
      setShowFallback(true);
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setState('denied');
        setMessage('Camera permission was denied. Please allow camera access or use the QR link / photo option below.');
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setState('unavailable');
        setMessage('No camera was detected on this device. Please paste your table QR link or upload a QR photo below.');
      } else {
        setState('unavailable');
        setMessage('Could not start the camera right now. Please paste your table QR link or upload a QR photo below.');
      }
    }
  }, [stopCamera, handleDecodedValue]);

  useEffect(() => {
    mountedRef.current = true;
    if (open) {
      setShowFallback(false);
      setManualLink('');
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      mountedRef.current = false;
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = manualLink.trim();
    if (!value) {
      setState('error');
      setMessage('Please paste the QR code link from your table.');
      return;
    }
    handlingScanRef.current = false;
    await handleDecodedValue(value);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    stopCamera();
    handlingScanRef.current = false;
    setState('verifying');
    setMessage('Reading QR code from photo...');

    try {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not read image.'));
        img.src = objectUrl;
      });
      URL.revokeObjectURL(objectUrl);

      const canvas = document.createElement('canvas');
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable.');

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (!code?.data) {
        setState('error');
        setShowFallback(true);
        setMessage('No readable QR code found in this photo. Try a clearer image or paste the QR link.');
        return;
      }

      await handleDecodedValue(code.data);
    } catch {
      setState('error');
      setShowFallback(true);
      setMessage('Could not process that image. Please try another QR photo or paste the link.');
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Scan Table QR Code"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#C9A25E]/35 bg-[#191512] text-[#F5EFE6] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#C9A25E]/15 flex items-center justify-between gap-3 bg-[#141210]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg border border-[#C9A25E]/30 bg-[#C9A25E]/10 flex items-center justify-center text-[#DFBF83]">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold leading-tight text-[#F5EFE6]">
                Scan Table QR Code
              </h3>
              <p className="text-[11px] text-[#A99A88]">
                Point your camera at the QR card on your table
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR scanner"
            className="p-2 rounded-full text-[#C8B9A6] hover:text-[#F5EFE6] hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hidden canvas used for jsQR decoding */}
        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto dark-scroll">
          {/* Camera Viewport */}
          <div className="relative aspect-square w-full max-w-[300px] mx-auto rounded-2xl overflow-hidden border border-[#C9A25E]/30 bg-[#0D0B09]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover transition-opacity duration-300 ${
                state === 'scanning' ? 'opacity-100' : 'opacity-20'
              }`}
            />

            {/* Brass corner viewfinder frame while scanning */}
            {state === 'scanning' && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="relative w-[72%] h-[72%]">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-[#DFBF83] rounded-tl-md" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-[#DFBF83] rounded-tr-md" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-[#DFBF83] rounded-bl-md" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-[#DFBF83] rounded-br-md" />
                  <span className="absolute inset-x-1 top-1/2 h-[2px] bg-[#DFBF83]/90 shadow-[0_0_12px_rgba(223,191,131,0.9)] animate-pulse" />
                </div>
              </div>
            )}

            {/* Overlay states */}
            {state === 'initializing' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0D0B09]/80">
                <Loader2 className="w-8 h-8 text-[#C9A25E] animate-spin mb-3" />
                <p className="text-sm font-medium text-[#F5EFE6]">Opening camera...</p>
                <p className="text-xs text-[#A99A88] mt-1">
                  Allow camera permission when prompted.
                </p>
              </div>
            )}

            {state === 'verifying' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0D0B09]/85">
                <Loader2 className="w-8 h-8 text-[#DFBF83] animate-spin mb-3" />
                <p className="text-sm font-medium text-[#F5EFE6]">
                  {message || 'Verifying table...'}
                </p>
              </div>
            )}

            {state === 'verified' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-emerald-950/90">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-3" />
                <p className="text-xs uppercase tracking-widest text-emerald-300 font-semibold">
                  Table Verified
                </p>
                <p className="font-serif text-2xl font-semibold text-[#F5EFE6] mt-1">
                  Your Table: {verifiedTableName}
                </p>
              </div>
            )}

            {state === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#1A0E0E]/92">
                <AlertTriangle className="w-10 h-10 text-red-400 mb-3" />
                <p className="text-sm font-semibold text-red-200">QR Verification Failed</p>
                <p className="text-xs text-red-100/80 mt-1.5 leading-relaxed">{message}</p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Scan Again
                </button>
              </div>
            )}

            {(state === 'denied' || state === 'unavailable') && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#141210]/95">
                <CameraOff className="w-10 h-10 text-[#C9A25E]/80 mb-3" />
                <p className="text-sm font-semibold text-[#F5EFE6]">
                  {state === 'denied' ? 'Camera Permission Needed' : 'Camera Not Available'}
                </p>
                <p className="text-xs text-[#A99A88] mt-1.5 leading-relaxed">{message}</p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/35 bg-[#211C18] px-4 py-2 text-xs font-medium text-[#DFBF83] hover:bg-[#2C251F]"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Retry Camera
                </button>
              </div>
            )}
          </div>

          {/* Toggle / Fallback Options */}
          <div className="space-y-3 pt-1">
            {!showFallback && state === 'scanning' && (
              <button
                type="button"
                onClick={() => setShowFallback(true)}
                className="w-full text-center text-xs text-[#DFBF83] underline underline-offset-4 hover:text-[#F5EFE6]"
              >
                Camera not working? Open QR link or upload QR photo
              </button>
            )}

            {(showFallback || state === 'denied' || state === 'unavailable' || state === 'error') && (
              <div className="rounded-xl border border-[#C9A25E]/20 bg-[#120F0D] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#E8DEC8] inline-flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#C9A25E]" />
                    Alternative Table QR Verification
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md border border-[#C9A25E]/35 bg-[#211C18] px-2.5 py-1.5 text-[11px] font-medium text-[#DFBF83] hover:bg-[#2D2620]"
                  >
                    <Upload className="w-3 h-3" />
                    Upload QR Photo
                  </button>
                </div>

                <form onSubmit={(e) => void handleManualVerify(e)} className="space-y-2">
                  <label className="block text-[11px] text-[#A99A88]">
                    Paste the official table QR code link from your phone scanner
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={manualLink}
                      onChange={(e) => setManualLink(e.target.value)}
                      placeholder="https://.../menu?table=01&t=..."
                      className="flex-1 min-w-0 rounded-lg border border-[#C9A25E]/25 bg-[#1B1714] px-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#6E6154] focus:border-[#C9A25E] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={state === 'verifying' || !manualLink.trim()}
                      className="rounded-lg bg-[#C9A25E] px-3.5 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50 whitespace-nowrap"
                    >
                      Verify
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
