import { useEffect, useMemo, useState } from 'react';
import { InputMode } from './modes/InputMode';
import { AlgebraMode } from './modes/AlgebraMode';
import { GeometryMode } from './modes/GeometryMode';

export type Mode = 'input' | 'algebra' | 'geometry';

export function App() {
  const [mode, setMode] = useState<Mode>('input');
  const [version, setVersion] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    window.tabletMath
      ?.getVersion()
      .then((v) => {
        if (isMounted) setVersion(v);
      })
      .catch(() => {
        // Non-Electron (browser) runs are fine.
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1') setMode('input');
      if (e.key === '2') setMode('algebra');
      if (e.key === '3') setMode('geometry');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const content = useMemo(() => {
    switch (mode) {
      case 'input':
        return <InputMode />;
      case 'algebra':
        return <AlgebraMode />;
      case 'geometry':
        return <GeometryMode />;
      default:
        return null;
    }
  }, [mode]);

  return (
    <div className="appShell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandTitle">Tablet Math</div>
          <div className="brandSub">Algebra 2 + Geometry</div>
        </div>

        <nav className="nav">
          <button
            className={mode === 'input' ? 'navBtn navBtnActive' : 'navBtn'}
            onClick={() => setMode('input')}
            type="button"
          >
            Input (1)
          </button>
          <button
            className={mode === 'algebra' ? 'navBtn navBtnActive' : 'navBtn'}
            onClick={() => setMode('algebra')}
            type="button"
          >
            Algebra (2)
          </button>
          <button
            className={mode === 'geometry' ? 'navBtn navBtnActive' : 'navBtn'}
            onClick={() => setMode('geometry')}
            type="button"
          >
            Geometry (3)
          </button>
        </nav>

        <div className="hint">
          <div className="hintTitle">Tablet tips</div>
          <ul className="hintList">
            <li>Use stylus: pressure is captured when supported.</li>
            <li>Touch is treated as “palm” and can be ignored.</li>
            <li>Hover/tilt varies by tablet + macOS driver.</li>
          </ul>
        </div>

        <div className="footer">
          <div className="muted">Electron: {version || '—'}</div>
          <div className="muted">Mode: {mode}</div>
        </div>
      </aside>

      <main className="main">{content}</main>
    </div>
  );
}
