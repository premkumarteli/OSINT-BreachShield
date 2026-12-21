import React, { useEffect, useRef, useState, useCallback } from 'react';
import { LOGO_STROKES } from '../lib/logoStrokes';

const SEEN_KEY = 'bs_intro_seen';
const LEAVE_AT_MS = 3300;
const DONE_AT_MS = 4350;
const FAST_MS = 380;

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

// Moves an element from where it is to where `target` is (position + scale).
function flyTo(el, target) {
  if (!el || !target) return;
  const from = el.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width) return;
  el.style.transformOrigin = '0 0';
  el.style.transition = 'transform 0.95s cubic-bezier(0.76, 0, 0.24, 1)';
  el.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
}

// The fingerprint is drawn stroke by stroke, the name is written beside it,
// then both travel up to the header where they stay as the brand.
export default function Intro({ onDone, onLeave }) {
  const [leaving, setLeaving] = useState(false);
  const [fast, setFast] = useState(false);
  const timers = useRef([]);
  const finished = useRef(false);
  const left = useRef(false);
  const logoRef = useRef(null);
  const wordRef = useRef(null);

  // Hide the real header brand while the intro owns it.
  useEffect(() => {
    document.documentElement.setAttribute('data-intro', 'on');
    return () => document.documentElement.removeAttribute('data-intro');
  }, []);

  // Callbacks live in refs so parent re-renders never restart the timers.
  const cb = useRef({ onDone, onLeave });
  cb.current = { onDone, onLeave };

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (_) { /* ignore */ }
    cb.current.onDone();
  }, []);

  const leave = useCallback((quick) => {
    if (left.current) return;
    left.current = true;
    setLeaving(true);
    setFast(quick);
    if (cb.current.onLeave) cb.current.onLeave();
    if (!quick) {
      flyTo(logoRef.current, document.querySelector('.nav .brand img'));
      flyTo(wordRef.current, document.querySelector('.nav .brand span'));
    }
  }, []);

  const skip = useCallback(() => {
    timers.current.forEach(clearTimeout);
    leave(true);
    timers.current = [setTimeout(finish, FAST_MS + 40)];
  }, [finish, leave]);

  useEffect(() => {
    timers.current = [
      setTimeout(() => leave(false), LEAVE_AT_MS),
      setTimeout(finish, DONE_AT_MS)
    ];
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') skip(); };
    window.addEventListener('keydown', onKey);
    return () => {
      timers.current.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
    };
  }, [finish, skip, leave]);

  return (
    <div className={`intro ${leaving ? 'leave' : ''} ${fast ? 'fast' : ''}`} role="presentation" onClick={skip} data-testid="intro">
      <div className="intro-bg" />
      <div className="intro-stage" aria-hidden="true">
        <div className="intro-logo" ref={logoRef}>
          <svg viewBox="0 0 409 409" width="100%" height="100%">
            <defs>
              <mask id="bs-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="409" height="409">
                <g fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round">
                  {LOGO_STROKES.map((d, i) => (
                    <path key={i} d={d} pathLength="1" className="draw" style={{ '--i': i }} />
                  ))}
                </g>
              </mask>
              <clipPath id="bs-right"><rect x="256" y="0" width="153" height="409" /></clipPath>
            </defs>
            <image href="/logo-icon-mark.png" width="409" height="409" mask="url(#bs-draw)" />
            <image href="/logo-icon-mark.png" width="409" height="409" clipPath="url(#bs-right)" className="pixels" />
          </svg>
        </div>
        <div className="intro-word" ref={wordRef}><span>BreachShield</span></div>
      </div>
      <button type="button" className="btn glass small intro-skip" onClick={(e) => { e.stopPropagation(); skip(); }}>
        Skip intro
      </button>
    </div>
  );
}
