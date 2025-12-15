import { parseNumberLoose } from './num';

export type GraphEquation =
  | { kind: 'line'; m: number; b: number }
  | { kind: 'vertical'; x: number }
  | { kind: 'hline'; y: number };

export function parseEquation(raw: string): GraphEquation | null {
  const s = raw.trim();
  if (!s) return null;

  // x = c
  {
    const m = s.match(/^\s*x\s*=\s*([^]+)\s*$/i);
    if (m) {
      const x = parseNumberLoose(m[1]);
      if (x === null) return null;
      return { kind: 'vertical', x };
    }
  }

  // y = c
  {
    const m = s.match(/^\s*y\s*=\s*([+-]?(?:\d+(?:\.\d+)?|\d+(?:\.\d+)?\/\d+(?:\.\d+)?))\s*$/i);
    if (m) {
      const y = parseNumberLoose(m[1]);
      if (y === null) return null;
      return { kind: 'hline', y };
    }
  }

  // y = mx + b  (b optional, m optional but x must appear)
  {
    const m = s
      .replace(/\s+/g, '')
      .match(
        /^y=([+-]?(?:(?:\d+(?:\.\d+)?)|(?:\d+(?:\.\d+)?\/\d+(?:\.\d+)?))?)x(?:([+-](?:(?:\d+(?:\.\d+)?)|(?:\d+(?:\.\d+)?\/\d+(?:\.\d+)?))))?$/i
      );
    if (m) {
      const rawM = m[1];
      const rawB = m[2];

      let slope: number;
      if (rawM === '' || rawM === '+') slope = 1;
      else if (rawM === '-') slope = -1;
      else {
        const pn = parseNumberLoose(rawM);
        if (pn === null) return null;
        slope = pn;
      }

      let intercept = 0;
      if (rawB) {
        const pn = parseNumberLoose(rawB.replace(/\s+/g, ''));
        if (pn === null) return null;
        intercept = pn;
      }

      return { kind: 'line', m: slope, b: intercept };
    }
  }

  return null;
}
