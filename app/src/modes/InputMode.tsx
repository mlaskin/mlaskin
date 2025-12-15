import { useEffect, useMemo, useRef, useState } from 'react';
import { useHiDPICanvas } from '../components/useHiDPICanvas';
import '../styles/canvas.css';

type PointerSnapshot = {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
  buttons: number;
  button: number;
  pressure: number;
  tangentialPressure?: number;
  tiltX: number;
  tiltY: number;
  twist?: number;
  width?: number;
  height?: number;
  clientX: number;
  clientY: number;
  timeStamp: number;
};

export function InputMode() {
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const size = useHiDPICanvas(padRef.current);
  const [ignoreTouch, setIgnoreTouch] = useState(true);
  const [penOnly, setPenOnly] = useState(false);
  const [last, setLast] = useState<PointerSnapshot | null>(null);
  const lastInkPt = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = padRef.current;
    if (!canvas || !size) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, 0, size.width, size.height);

    // subtle dot grid so you can see “ink”
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    const step = 24;
    for (let y = 0; y < size.height; y += step) {
      for (let x = 0; x < size.width; x += step) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [size]);

  const badge = useMemo(() => {
    if (!last) return 'Start drawing/tapping to see stylus stats.';
    const p = Math.round(last.pressure * 100) / 100;
    const tilt = `${last.tiltX}, ${last.tiltY}`;
    return `${last.pointerType}  pressure=${p}  tilt=${tilt}  buttons=${last.buttons}`;
  }, [last]);

  const accept = (e: React.PointerEvent) => {
    if (ignoreTouch && e.pointerType === 'touch') return false;
    if (penOnly && e.pointerType !== 'pen') return false;
    return true;
  };

  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!accept(e)) return;
    const canvas = padRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx && size) {
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (e.type === 'pointerdown') lastInkPt.current = { x, y };
      if (e.type === 'pointerup' || e.type === 'pointercancel') lastInkPt.current = null;

      if (e.type === 'pointermove' && (e.buttons & 1) === 1) {
        const prev = lastInkPt.current ?? { x, y };
        const width = 1.25 + (e.pressure || 0) * 6.5;
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(x, y);
        ctx.stroke();
        lastInkPt.current = { x, y };
      }
    }

    const snap: PointerSnapshot = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      isPrimary: e.isPrimary,
      buttons: e.buttons,
      button: e.button,
      pressure: e.pressure,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
      clientX: e.clientX,
      clientY: e.clientY,
      timeStamp: e.timeStamp
    };

    // Optional fields exist on PointerEvent but may not be present in all runtimes.
    const any = e.nativeEvent as unknown as Record<string, unknown>;
    if (typeof any.tangentialPressure === 'number') {
      snap.tangentialPressure = any.tangentialPressure as number;
    }
    if (typeof any.twist === 'number') {
      snap.twist = any.twist as number;
    }
    if (typeof any.width === 'number') {
      snap.width = any.width as number;
    }
    if (typeof any.height === 'number') {
      snap.height = any.height as number;
    }

    setLast(snap);
  };

  const clearPad = () => {
    const canvas = padRef.current;
    if (!canvas || !size) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, 0, size.width, size.height);
    lastInkPt.current = null;
  };

  return (
    <div className="stage">
      <div className="panel">
        <div className="panelHeader">
          <div className="panelTitle">Input diagnostics</div>
          <div className="row">
            <label className="toggle">
              <input
                type="checkbox"
                checked={ignoreTouch}
                onChange={(e) => setIgnoreTouch(e.target.checked)}
              />
              Ignore touch (palm)
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={penOnly}
                onChange={(e) => setPenOnly(e.target.checked)}
              />
              Pen only
            </label>
            <button className="btn" type="button" onClick={clearPad}>
              Clear pad
            </button>
          </div>
        </div>
        <div className="panelBody" style={{ display: 'grid', gap: 12 }}>
          <div className="muted">
            This shows what macOS + your tablet driver expose via Pointer Events.
            If pressure/tilt are 0, check your tablet driver settings.
          </div>

          <div className="canvasWrap" style={{ height: 460 }}>
            <canvas
              ref={padRef}
              className="canvas"
              onPointerDown={(e) => {
                (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
                onPointer(e);
              }}
              onPointerMove={onPointer}
              onPointerUp={onPointer}
              onPointerCancel={onPointer}
            />
            <div className="badge">{badge}</div>
          </div>

          <div className="panel" style={{ borderRadius: 14 }}>
            <div className="panelHeader">
              <div className="panelTitle">Last event</div>
            </div>
            <div className="panelBody" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
              {last ? (
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                  {JSON.stringify(last, null, 2)}
                </pre>
              ) : (
                <div className="muted">No events yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
