import React, { useEffect, useRef, useState, useCallback } from 'react';

const SEEN_KEY = 'bs_intro_seen';
const LEAVE_AT_MS = 2900;
const DONE_AT_MS = 3600;

// The intro plays once per browser session, and never for people who ask
// their system for reduced motion.
export function shouldPlayIntro() {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false;
  } catch (_) { /* storage blocked: just play it */ }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  return true;
}

// A drop falls, ripples spread, the shield forms in a glass bead, then the
// whole layer clears like water to reveal the landing page.
export default function Intro({ onDone }) {
  const [leaving, setLeaving] = useState(false);
  const timers = useRef([]);
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (_) { /* ignore */ }
    onDone();
  }, [onDone]);

  const skip = useCallback(() => {
    timers.current.forEach(clearTimeout);
    setLeaving(true);
    timers.current = [setTimeout(finish, 450)];
  }, [finish]);

  useEffect(() => {
    timers.current = [
      setTimeout(() => setLeaving(true), LEAVE_AT_MS),
      setTimeout(finish, DONE_AT_MS)
    ];
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') skip(); };
    window.addEventListener('keydown', onKey);
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      timers.current.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
    };
  }, [finish, skip]);

  return (
    <div className={`intro ${leaving ? 'leave' : ''}`} role="presentation" onClick={skip} data-testid="intro">
      <div className="intro-stage" aria-hidden="true">
        <span className="intro-drop" />
        <span className="intro-ring" />
        <span className="intro-ring" />
        <span className="intro-ring" />
        <span className="intro-ring" />
        <div className="intro-core">
          <img src="/logo-icon-mark.png" alt="" />
        </div>
        <span className="intro-word">BreachShield</span>
      </div>
      <button type="button" className="btn glass small intro-skip" onClick={(e) => { e.stopPropagation(); skip(); }}>
        Skip intro
      </button>
    </div>
  );
}
