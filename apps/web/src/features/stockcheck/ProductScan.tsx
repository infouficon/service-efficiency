import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

function cameraError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'ไม่ได้รับอนุญาตให้ใช้กล้อง: เปิดสิทธิ์กล้องให้เว็บนี้ในการตั้งค่าเบราว์เซอร์ แล้วกดใหม่';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'ไม่พบกล้องในเครื่องนี้';
  if (name === 'NotReadableError') return 'กล้องถูกแอปอื่นใช้อยู่: ปิดแอปนั้นแล้วลองใหม่';
  return 'เปิดกล้องไม่ได้ พิมพ์หรือวางรหัสบาร์โค้ดแทน';
}

/** D221: the phone camera reads one product barcode (EAN/UPC), hands it to `onScan` and closes. */
export function ProductScan({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(true);
  const latest = useRef({ onScan, onClose });
  useEffect(() => {
    latest.current = { onScan, onClose };
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        const video = videoRef.current;
        if (stopped || !video) return;
        video.srcObject = stream;
        await video.play();
        const { makeProductDetector } = await import('../stock/barcode');
        const detector = await makeProductDetector();
        if (stopped) return;
        setStarting(false);
        const tick = async () => {
          if (stopped) return;
          if (video.readyState >= 2) {
            try {
              const read = await detector.detect(video);
              const code = read.map((one) => one.rawValue.trim()).find((value) => value.length >= 6);
              if (code) {
                stopped = true;
                navigator.vibrate?.(60);
                latest.current.onScan(code);
                latest.current.onClose();
                return;
              }
            } catch {
              // a frame that cannot be read: try the next one
            }
          }
          timer = window.setTimeout(tick, 120);
        };
        void tick();
      } catch (err: unknown) {
        if (!stopped) {
          setError(cameraError(err));
          setStarting(false);
        }
      }
    })();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') latest.current.onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="camera-scan" role="dialog" aria-modal="true" aria-label="สแกนบาร์โค้ดสินค้า">
      <video ref={videoRef} className="camera-scan-video" playsInline muted autoPlay />
      <div className="camera-scan-guide" aria-hidden="true" />
      <div className="camera-scan-top">
        <span>
          <strong>สแกนบาร์โค้ดสินค้า</strong>
        </span>
        <button type="button" className="camera-scan-close" onClick={onClose} aria-label="ปิดกล้อง">
          <X size={22} />
        </button>
      </div>
      <div className="camera-scan-bottom">
        {error ? (
          <p className="camera-scan-error">{error}</p>
        ) : (
          <p>{starting ? 'กำลังเปิดกล้อง…' : 'เล็งบาร์โค้ด UPC หรือ Serial/IMEI บนกล่อง ให้อยู่ในกรอบ'}</p>
        )}
      </div>
    </div>
  );
}
