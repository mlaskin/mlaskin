import { useEffect, useMemo, useRef, useState } from 'react';
import { useHiDPICanvas } from '../components/useHiDPICanvas';
import { parseEquation } from '../math/graph';
import '../styles/canvas.css';

type Pt = { x: number; y: number };

function worldFromClient(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  scale: number
): Pt {
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  return {
    x: (sx - rect.width / 2) / scale,
    y: -(sy - rect.height / 2) / scale
  };
}

function screenFromWorld(
  p: Pt,
  width: number,
  height: number,
  scale: number
): Pt {
  return {
    x: width / 2 + p.x * scale,
    y: height / 2 - p.y * scale
  };
}

export function AlgebraMode() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = useHiDPICanvas(canvasRef.current);

  const [equation, setEquation] = useState('y=2x+1');
  const [scale, setScale] = useState(48);
  const [points, setPoints] = useState<Pt[]>([]);
  const [hover, setHover] = useState<Pt | null>(null);
  const [ignoreTouch, setIgnoreTouch] = useState(true);

  const parsed = useMemo(() => parseEquation(equation), [equation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw in CSS pixels even though backing store is DPR-scaled.
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);

    const w = size.width;
    const h = size.height;

    // Background
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, 0, w, h);

    // Grid
    const gridAlpha = 0.08;
    ctx.strokeStyle = `rgba(255,255,255,${gridAlpha})`;
    ctx.lineWidth = 1;

    const unitsX = Math.ceil(w / scale);
    const unitsY = Math.ceil(h / scale);

    ctx.beginPath();
    for (let i = -unitsX; i <= unitsX; i++) {
      const x = w / 2 + i * scale;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let j = -unitsY; j <= unitsY; j++) {
      const y = h / 2 + j * scale;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Equation
    if (parsed) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();

      if (parsed.kind === 'vertical') {
        const x = screenFromWorld({ x: parsed.x, y: 0 }, w, h, scale).x;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      } else if (parsed.kind === 'hline') {
        const y = screenFromWorld({ x: 0, y: parsed.y }, w, h, scale).y;
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      } else {
        // Sample across viewport
        const xMin = -(w / 2) / scale;
        const xMax = (w / 2) / scale;
        const steps = Math.max(80, Math.floor(w / 8));
        for (let i = 0; i <= steps; i++) {
          const x = xMin + (i / steps) * (xMax - xMin);
          const y = parsed.m * x + parsed.b;
          const p = screenFromWorld({ x, y }, w, h, scale);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
      }

      ctx.stroke();
    }

    // Points
    ctx.fillStyle = 'rgba(167, 139, 250, 0.95)';
    for (const p of points) {
      const sp = screenFromWorld(p, w, h, scale);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hover
    if (hover) {
      const sp = screenFromWorld(hover, w, h, scale);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [size, parsed, scale, points, hover]);

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (ignoreTouch && e.pointerType === 'touch') return;
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    setHover(worldFromClient(e.clientX, e.clientY, rect, scale));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (ignoreTouch && e.pointerType === 'touch') return;
    const canvas = e.currentTarget;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const p = worldFromClient(e.clientX, e.clientY, rect, scale);
    setPoints((prev) => [...prev, { x: roundTo(p.x, 0.01), y: roundTo(p.y, 0.01) }]);
  };

  return (
    <div className="stage">
      <div className="panel">
        <div className="panelHeader">
          <div className="panelTitle">Algebra: graph & points</div>
          <div className="row">
            <label className="toggle">
              <input
                type="checkbox"
                checked={ignoreTouch}
                onChange={(e) => setIgnoreTouch(e.target.checked)}
              />
              Ignore touch (palm)
            </label>
            <button className="btn" type="button" onClick={() => setPoints([])}>
              Clear points
            </button>
          </div>
        </div>

        <div className="panelBody" style={{ display: 'grid', gap: 12 }}>
          <div className="row">
            <div className="field">
              <div className="label">Equation (examples: y=2x+1, y=-x, y=3, x=-2)</div>
              <input
                className="input"
                value={equation}
                onChange={(e) => setEquation(e.target.value)}
                placeholder="y=2x+1"
              />
              {!parsed ? (
                <div className="muted">Couldn’t parse equation. Try y=mx+b, y=b, or x=c.</div>
              ) : (
                <div className="muted">Parsed OK.</div>
              )}
            </div>

            <div className="field" style={{ minWidth: 220 }}>
              <div className="label">Zoom (px per unit)</div>
              <input
                type="range"
                min={18}
                max={110}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
              />
              <div className="muted">{scale}px / 1 unit</div>
            </div>
          </div>

          <div className="canvasWrap">
            <canvas
              ref={canvasRef}
              className="canvas"
              onPointerMove={onPointerMove}
              onPointerLeave={() => setHover(null)}
              onPointerDown={onPointerDown}
            />
            <div className="badge">
              {hover
                ? `x=${roundTo(hover.x, 0.01)}, y=${roundTo(hover.y, 0.01)}`
                : 'Hover to see coordinates. Tap to add a point.'}
            </div>
          </div>

          <div className="panel" style={{ borderRadius: 14 }}>
            <div className="panelHeader">
              <div className="panelTitle">Captured points</div>
              <div className="muted">({points.length})</div>
            </div>
            <div className="panelBody" style={{ display: 'grid', gap: 8 }}>
              {points.length === 0 ? (
                <div className="muted">No points yet.</div>
              ) : (
                <div style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                  {points.slice(-16).map((p, idx) => (
                    <div key={`${p.x},${p.y},${idx}`}>
                      ({p.x}, {p.y})
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step;
}
