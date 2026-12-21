import React, { useEffect, useRef, useState } from 'react';
import { makeLensMap } from '../lib/lensMap';

const SIZE = 240;

function reducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// A glass lens over the background video. In Chromium it really refracts what is
// underneath (SVG displacement map); elsewhere it falls back to a blur disc.
// mode "follow": trails the pointer, drifts when idle. mode "orbit": drifts only.
export default function Lens({ mode = 'follow' }) {
  const el = useRef(null);
  const [map, setMap] = useState(null);
  const [settled, setSettled] = useState(false);
  const tier = typeof document !== 'undefined' ? document.documentElement.dataset.glass : 'flat';

  useEffect(() => {
    if (tier === 'refract') setMap(makeLensMap(SIZE));
  }, [tier]);

  useEffect(() => {
    const node = el.current;
    if (!node) return undefined;
    const small = window.innerWidth < 640;
    const anchor = () => ({
      x: window.innerWidth * (window.innerWidth < 640 ? 0.5 : 0.74),
      y: window.innerHeight * (window.innerWidth < 640 ? 0.8 : 0.5)
    });
    const place = (x, y) => {
      node.style.setProperty('--lx', `${x.toFixed(1)}px`);
      node.style.setProperty('--ly', `${y.toFixed(1)}px`);
    };

    const a0 = anchor();
    let cur = { x: a0.x, y: a0.y };
    place(cur.x, cur.y);
    if (reducedMotion()) return undefined;

    let target = { ...a0 };
    let lastMove = 0;
    let raf = 0;
    const onMove = (e) => {
      if (mode !== 'follow' || small) return;
      target = { x: e.clientX, y: e.clientY };
      lastMove = performance.now();
    };
    const tick = (now) => {
      const a = anchor();
      const amp = mode === 'orbit' ? 70 : 38;
      if (mode === 'orbit' || now - lastMove > 2600) {
        target = { x: a.x + Math.cos(now * 0.00042) * amp, y: a.y + Math.sin(now * 0.00061) * amp * 0.7 };
      }
      cur = { x: cur.x + (target.x - cur.x) * 0.09, y: cur.y + (target.y - cur.y) * 0.09 };
      place(cur.x, cur.y);
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [mode]);

  return (
    <>
      {map && (
        <svg className="lens-defs" aria-hidden="true" focusable="false">
          <filter id="bs-lens" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage href={map} x="0" y="0" width={SIZE} height={SIZE} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale="64" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <div
        ref={el}
        className={`lens ${settled ? 'on' : ''}`}
        aria-hidden="true"
        data-testid="lens"
        onAnimationEnd={() => setSettled(true)}
      />
    </>
  );
}
