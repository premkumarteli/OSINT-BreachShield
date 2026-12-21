import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const VIDEOS = { bg1: '/bg1.mp4', bg2: '/bg2.mp4', bg3: '/bg3.mp4' };

// One persistent video layer for the whole app so the background crossfades
// between screens instead of restarting on every route change.
export function videoForPath(pathname) {
  if (pathname.startsWith('/scanning')) return 'bg3';
  if (pathname.startsWith('/results')) return 'bg2';
  return 'bg1';
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function Backdrop() {
  const { pathname } = useLocation();
  const active = videoForPath(pathname);
  const refs = useRef({});

  useEffect(() => {
    const reduce = prefersReducedMotion();
    Object.entries(refs.current).forEach(([key, el]) => {
      if (!el) return;
      if (key === active && !reduce) {
        el.play?.()?.catch?.(() => {});
      } else {
        el.pause?.();
      }
    });
  }, [active]);

  return (
    <>
      <div className="bg" aria-hidden="true">
        {Object.entries(VIDEOS).map(([key, src]) => (
          <video
            key={key}
            ref={(el) => { refs.current[key] = el; }}
            className={`bg-video ${key === active ? 'on' : ''}`}
            src={src}
            muted
            loop
            playsInline
            autoPlay={key === active}
            preload={key === active ? 'auto' : 'metadata'}
          />
        ))}
      </div>
      <div className="bg-scrim" aria-hidden="true" />
    </>
  );
}
