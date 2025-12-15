export type Pt = { x: number; y: number };

export function dist(a: Pt, b: Pt): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function angleDeg(a: Pt, v: Pt, b: Pt): number {
  const ax = a.x - v.x;
  const ay = a.y - v.y;
  const bx = b.x - v.x;
  const by = b.y - v.y;

  const adotb = ax * bx + ay * by;
  const amag = Math.hypot(ax, ay);
  const bmag = Math.hypot(bx, by);
  if (amag === 0 || bmag === 0) return 0;

  const cos = Math.min(1, Math.max(-1, adotb / (amag * bmag)));
  return (Math.acos(cos) * 180) / Math.PI;
}
