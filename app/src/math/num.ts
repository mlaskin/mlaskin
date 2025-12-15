export function parseNumberLoose(raw: string): number | null {
  const s = raw.trim().replace(/\s+/g, '');
  if (!s) return null;

  // Fraction: -3/4
  const frac = s.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
  if (frac) {
    const a = Number(frac[1]);
    const b = Number(frac[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
    return a / b;
  }

  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return n;
}
