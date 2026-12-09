import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { CameraOff, Loader2, X } from "lucide-react";

/** Reads a QR code from the camera. Frames are decoded on the device and never uploaded. */
export function QrScanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const tick = () => {
      if (stopped) return;
      const v = videoRef.current;
      if (v && ctx && v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        canvas.width = Math.round(v.videoWidth * scale);
        canvas.height = Math.round(v.videoHeight * scale);
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (code?.data) {
          stopped = true;
          navigator.vibrate?.(40);
          onResult(code.data);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This device or browser can't open the camera here. Upload a photo of the QR code instead.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        setReady(true);
        raf = requestAnimationFrame(tick);
      } catch (e) {
        const name = e instanceof DOMException ? e.name : "";
        setError(name === "NotAllowedError"
          ? "Camera permission was not given. You can allow it in your phone's settings, or upload a photo of the QR code instead."
          : "The camera could not be opened. Upload a photo of the QR code instead.");
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onResult]);

  return (
    <div className="relative overflow-hidden rounded-lg bg-black">
      {error ? (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center text-white">
          <CameraOff className="size-8 opacity-80" />
          <p className="text-body">{error}</p>
        </div>
      ) : (
        <>
          <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
          <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-[28px] border-[3px] border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
          {!ready && <Loader2 className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 animate-spin text-white" />}
          <p className="absolute inset-x-0 bottom-3 text-center text-label-lg text-white drop-shadow">Point at the QR code. It's read on your phone.</p>
        </>
      )}
      <button onClick={onClose} aria-label="Close camera"
        className="glass-dark pressable absolute right-3 top-3 flex size-10 items-center justify-center rounded-full text-white" data-liquid="dark">
        <X className="size-5" />
      </button>
    </div>
  );
}

/** Reads a QR code from an image file, on the device. */
export async function decodeQrFromFile(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    for (const max of [1600, 900, 2400]) {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
      if (code?.data) return code.data;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
