import { useLayoutEffect, useState } from 'react';

export type CanvasSize = { width: number; height: number; dpr: number };

export function useHiDPICanvas(
  canvas: HTMLCanvasElement | null
): CanvasSize | null {
  const [size, setSize] = useState<CanvasSize | null>(null);

  useLayoutEffect(() => {
    if (!canvas) return;

    const update = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));

      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;

      setSize({ width: rect.width, height: rect.height, dpr });
    };

    update();

    const ro = new ResizeObserver(() => update());
    ro.observe(canvas);

    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      ro.disconnect();
    };
  }, [canvas]);

  return size;
}
