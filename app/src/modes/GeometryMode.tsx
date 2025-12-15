import { useEffect, useMemo, useRef, useState } from 'react';
import { Segmented } from '../components/Segmented';
import { useHiDPICanvas } from '../components/useHiDPICanvas';
import { angleDeg, dist, type Pt } from '../math/geometry';
import '../styles/canvas.css';

type Tool = 'point' | 'segment' | 'angle' | 'erase';

type GPoint = Pt & { id: string };
type Segment = { id: string; aId: string; bId: string };
type Angle = { id: string; aId: string; vId: string; bId: string };

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

function nearestPoint(points: GPoint[], p: Pt, maxPx: number): GPoint | null {
  let best: GPoint | null = null;
  let bestD = maxPx;
  for (const pt of points) {
    const d = dist(pt, p);
    if (d <= bestD) {
      best = pt;
      bestD = d;
    }
  }
  return best;
}

function worldFromClient(
  clientX: number,
  clientY: number,
  rect: DOMRect
): Pt {
  return { x: clientX - rect.left, y: clientY - rect.top };
}

function snap(p: Pt, gridPx: number): Pt {
  return {
    x: Math.round(p.x / gridPx) * gridPx,
    y: Math.round(p.y / gridPx) * gridPx
  };
}

const LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function GeometryMode() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = useHiDPICanvas(canvasRef.current);

  const [tool, setTool] = useState<Tool>('point');
  const [ignoreTouch, setIgnoreTouch] = useState(true);
  const [gridPx, setGridPx] = useState(32);

  const [points, setPoints] = useState<GPoint[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [angles, setAngles] = useState<Angle[]>([]);

  const [pending, setPending] = useState<{ tool: Tool; ids: string[] } | null>(
    null
  );
  const [hover, setHover] = useState<Pt | null>(null);

  const pointById = useMemo(() => {
    const m = new Map<string, GPoint>();
    for (const p of points) m.set(p.id, p);
    return m;
  }, [points]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);

    const w = size.width;
    const h = size.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += gridPx) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y <= h; y += gridPx) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Segments
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const s of segments) {
      const a = pointById.get(s.aId);
      const b = pointById.get(s.bId);
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // length label
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const len = dist(a, b);
      drawTag(ctx, mid.x + 8, mid.y + 8, `${roundTo(len / gridPx, 0.01)}u`);
    }

    // Angles
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
    ctx.lineWidth = 2;
    for (const an of angles) {
      const a = pointById.get(an.aId);
      const v = pointById.get(an.vId);
      const b = pointById.get(an.bId);
      if (!a || !v || !b) continue;

      const deg = angleDeg(a, v, b);
      drawTag(ctx, v.x + 10, v.y - 10, `${roundTo(deg, 0.1)}°`);
    }

    // Points
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const label = LABELS[i] ?? `P${i + 1}`;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.70)';
      ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(label, p.x + 10, p.y - 10);
    }

    // Hover
    if (hover) {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hover.x, hover.y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Pending state
    if (pending) {
      drawTag(
        ctx,
        14,
        14,
        pending.tool === 'segment'
          ? `Segment: pick ${2 - pending.ids.length} more point(s)`
          : pending.tool === 'angle'
            ? `Angle: pick ${3 - pending.ids.length} more point(s)`
            : '...'
      );
    }
  }, [size, gridPx, points, segments, angles, pointById, hover, pending]);

  const clearAll = () => {
    setPoints([]);
    setSegments([]);
    setAngles([]);
    setPending(null);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (ignoreTouch && e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const p = snap(worldFromClient(e.clientX, e.clientY, rect), gridPx);
    setHover(p);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (ignoreTouch && e.pointerType === 'touch') return;
    const canvas = e.currentTarget;
    canvas.setPointerCapture(e.pointerId);

    const rect = canvas.getBoundingClientRect();
    const raw = worldFromClient(e.clientX, e.clientY, rect);
    const p = snap(raw, gridPx);

    setHover(p);

    if (tool === 'erase') {
      eraseAt(p);
      return;
    }

    const hit = nearestPoint(points, p, 14);
    const ensurePoint = (): GPoint => {
      if (hit) return hit;
      const np: GPoint = { id: uid('pt'), x: p.x, y: p.y };
      setPoints((prev) => [...prev, np]);
      return np;
    };

    if (tool === 'point') {
      ensurePoint();
      return;
    }

    if (tool === 'segment') {
      const pt = ensurePoint();
      if (!pending || pending.tool !== 'segment') {
        setPending({ tool: 'segment', ids: [pt.id] });
      } else {
        const aId = pending.ids[0];
        const bId = pt.id;
        if (aId !== bId) {
          setSegments((prev) => [...prev, { id: uid('seg'), aId, bId }]);
        }
        setPending(null);
      }
      return;
    }

    if (tool === 'angle') {
      const pt = ensurePoint();
      if (!pending || pending.tool !== 'angle') {
        setPending({ tool: 'angle', ids: [pt.id] });
      } else {
        const nextIds = [...pending.ids, pt.id];
        if (nextIds.length < 3) {
          setPending({ tool: 'angle', ids: nextIds });
        } else {
          const [aId, vId, bId] = nextIds;
          if (aId !== vId && vId !== bId && aId !== bId) {
            setAngles((prev) => [...prev, { id: uid('ang'), aId, vId, bId }]);
          }
          setPending(null);
        }
      }
      return;
    }
  };

  const eraseAt = (p: Pt) => {
    const hit = nearestPoint(points, p, 16);
    if (hit) {
      setPoints((prev) => prev.filter((x) => x.id !== hit.id));
      setSegments((prev) => prev.filter((s) => s.aId !== hit.id && s.bId !== hit.id));
      setAngles((prev) =>
        prev.filter((a) => a.aId !== hit.id && a.vId !== hit.id && a.bId !== hit.id)
      );
      setPending(null);
      return;
    }

    // Try segment erase
    const segHit = nearestSegment(segments, pointById, p, 10);
    if (segHit) {
      setSegments((prev) => prev.filter((s) => s.id !== segHit.id));
    }
  };

  return (
    <div className="stage">
      <div className="panel">
        <div className="panelHeader">
          <div className="panelTitle">Geometry: points, segments, angles</div>
          <div className="row">
            <label className="toggle">
              <input
                type="checkbox"
                checked={ignoreTouch}
                onChange={(e) => setIgnoreTouch(e.target.checked)}
              />
              Ignore touch (palm)
            </label>
            <button className="btn" type="button" onClick={() => setPending(null)}>
              Cancel
            </button>
            <button className="btn" type="button" onClick={clearAll}>
              Clear
            </button>
          </div>
        </div>

        <div className="panelBody" style={{ display: 'grid', gap: 12 }}>
          <div className="row">
            <Segmented
              value={tool}
              onChange={(v) => {
                setTool(v);
                setPending(null);
              }}
              options={[
                { value: 'point', label: 'Point' },
                { value: 'segment', label: 'Segment' },
                { value: 'angle', label: 'Angle' },
                { value: 'erase', label: 'Erase' }
              ]}
            />

            <div className="field" style={{ minWidth: 220 }}>
              <div className="label">Snap grid (px)</div>
              <input
                type="range"
                min={12}
                max={72}
                value={gridPx}
                onChange={(e) => setGridPx(Number(e.target.value))}
              />
              <div className="muted">{gridPx}px</div>
            </div>

            <div className="muted">
              Points: {points.length} · Segments: {segments.length} · Angles: {angles.length}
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
              {tool === 'erase'
                ? 'Tap near a point/segment to erase.'
                : tool === 'point'
                  ? 'Tap to place a point (snaps to grid).'
                  : tool === 'segment'
                    ? 'Tap two points to create a segment.'
                    : 'Tap three points (A, V, B) to measure ∠AVB.'}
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

function drawTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.save();
  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
  const padX = 8;
  const padY = 6;
  const metrics = ctx.measureText(text);
  const w = metrics.width + padX * 2;
  const h = 12 + padY * 2;

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;

  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.fillText(text, x + padX, y + padY + 12);
  ctx.restore();
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function nearestSegment(
  segments: Segment[],
  pointById: Map<string, GPoint>,
  p: Pt,
  maxPx: number
): Segment | null {
  let best: Segment | null = null;
  let bestD = maxPx;
  for (const s of segments) {
    const a = pointById.get(s.aId);
    const b = pointById.get(s.bId);
    if (!a || !b) continue;
    const d = pointToSegmentDistance(p, a, b);
    if (d <= bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

function pointToSegmentDistance(p: Pt, a: Pt, b: Pt): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const ab2 = abx * abx + aby * aby;
  if (ab2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / ab2));
  const proj = { x: a.x + t * abx, y: a.y + t * aby };
  return dist(p, proj);
}
