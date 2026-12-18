import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useReducedMotion, useAnimate } from 'framer-motion';
import { FINGERPRINT_RIDGES, FINGERPRINT_FRAGMENTS } from './fingerprintPaths';
import './intro_animation.css';

const BRAND_LETTERS = [
  { char: 'B', group: 'breach' },
  { char: 'R', group: 'breach' },
  { char: 'E', group: 'breach' },
  { char: 'A', group: 'breach' },
  { char: 'C', group: 'breach' },
  { char: 'H', group: 'breach' },
  { char: 'S', group: 'shield' },
  { char: 'H', group: 'shield' },
  { char: 'I', group: 'shield' },
  { char: 'E', group: 'shield' },
  { char: 'L', group: 'shield' },
  { char: 'D', group: 'shield' },
];

const PHASE_TELEMETRY = {
  initial: '00 // INITIALIZING VECTOR ENGINE',
  fingerprint: '01 // SYNTHESIZING IDENTITY MATRIX',
  fragment: '02 // K-ANONYMITY SHIELD LOCK',
  wordmark: '03 // ZERO-TRUST TERMINAL READY',
  docking: '04 // ENGAGING INTERFACE'
};

const getSlowMoFactor = () => {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') {
    return 1;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const slowVal = parseInt(params.get('introSlow'), 10);
    if (!isNaN(slowVal) && slowVal >= 1 && slowVal <= 10) {
      return slowVal;
    }
  } catch (_) {}
  return 1;
};

export default function IntroLogoAnimation({ onComplete, onDockStart }) {
  const shouldReduceMotion = useReducedMotion();
  const [step, setStep] = useState('initial'); // 'initial' | 'fingerprint' | 'fragment' | 'wordmark' | 'docking' | 'done'
  const [showSheen] = useState(true);
  const [isReady] = useState(true);
  const isSkippedRef = useRef(false);
  const initialWidthRef = useRef(typeof window !== 'undefined' ? window.innerWidth : 0);
  const [scope, animate] = useAnimate();

  const slowFactor = getSlowMoFactor();

  const restoreScroll = useCallback(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
  }, []);

  const handleSkip = useCallback(() => {
    if (isSkippedRef.current) return;
    isSkippedRef.current = true;
    try {
      sessionStorage.setItem('breachshield_intro_seen', 'true');
    } catch (_) {}
    restoreScroll();
    setStep('done');
    onComplete();
  }, [onComplete, restoreScroll]);

  // Scroll lock: applied while timeline can run and released on any exit path
  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (shouldReduceMotion) {
      handleSkip();
      return;
    }
    try {
      const isReplayRequested = typeof window !== 'undefined' && (
        new URLSearchParams(window.location.search).has('replay') ||
        new URLSearchParams(window.location.search).has('intro')
      );
      if (sessionStorage.getItem('breachshield_intro_seen') && !isReplayRequested) {
        handleSkip();
        return;
      }
    } catch (_) {}

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      restoreScroll();
    };
  }, [shouldReduceMotion, handleSkip, restoreScroll]);

  // Window resize: only cancel if width changes (height-only changes from mobile URL bar are ignored)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    initialWidthRef.current = window.innerWidth;

    const handleWindowResize = () => {
      if (isSkippedRef.current) return;
      if (window.innerWidth !== initialWidthRef.current) {
        handleSkip();
      }
    };
    window.addEventListener('resize', handleWindowResize);
    return () => {
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [handleSkip]);

  // Preload logo image and Orbitron fonts in background without blocking animation start
  useEffect(() => {
    try {
      const img = new Image();
      img.src = '/logo-icon-mark.png';
      if (typeof document !== 'undefined' && document.fonts && typeof document.fonts.load === 'function') {
        document.fonts.load('900 2rem Orbitron').catch(() => {});
        document.fonts.load('900 1.03rem Orbitron').catch(() => {});
      }
    } catch (_) {}
  }, []);

  const isDockingRef = useRef(false);

  const dockIntoNavbar = useCallback(async () => {
    if (isDockingRef.current || isSkippedRef.current) return;
    isDockingRef.current = true;
    setStep('docking');
    if (onDockStart) onDockStart();

    const navIconEl = document.getElementById('navbar-brand-icon') || document.querySelector('.navbar-brand-icon-slot');
    const navWordEl = document.getElementById('navbar-brand-text') || document.querySelector('.concept-navbar .brand-text-wrap');
    const introIconEl = scope.current?.querySelector('.intro-dock-icon');
    const introWordEl = scope.current?.querySelector('.intro-dock-wordmark');

    const navIconRect = navIconEl?.getBoundingClientRect();
    const navWordRect = navWordEl?.getBoundingClientRect();
    const introIconRect = introIconEl?.getBoundingClientRect();
    const introWordRect = introWordEl?.getBoundingClientRect();

    let deltaIconX = -window.innerWidth * 0.38;
    let deltaIconY = -window.innerHeight * 0.42;
    let scaleIcon = 0.34;

    let deltaWordX = -window.innerWidth * 0.28;
    let deltaWordY = -window.innerHeight * 0.42;
    let scaleWord = 0.52;

    if (navIconRect && introIconRect && introIconRect.width > 0 && navIconRect.width > 0) {
      deltaIconX = navIconRect.left - introIconRect.left;
      deltaIconY = navIconRect.top - introIconRect.top;
      scaleIcon = navIconRect.width / introIconRect.width;
    }

    if (navWordRect && introWordRect && introWordRect.width > 0 && navWordRect.width > 0) {
      deltaWordX = navWordRect.left - introWordRect.left;
      deltaWordY = navWordRect.top - introWordRect.top;
      scaleWord = navWordRect.width / introWordRect.width;
    }

    const durationSec = 0.85 * slowFactor;
    const smoothEase = [0.16, 1, 0.3, 1];

    const animations = [
      animate(
        '.intro-overlay-bg',
        { opacity: [1, 0] },
        { duration: durationSec, ease: [0.22, 1, 0.36, 1] }
      ),
      animate(
        '.intro-hud-reticle, .intro-phase-telemetry',
        { opacity: 0, scale: 0.92 },
        { duration: 0.3 * slowFactor, ease: 'easeOut' }
      )
    ];

    if (introIconEl && scope.current) {
      animations.push(
        animate(
          '.intro-dock-icon',
          {
            x: [0, deltaIconX],
            y: [0, deltaIconY],
            scale: [1, scaleIcon],
            originX: 0,
            originY: 0
          },
          { duration: durationSec, ease: smoothEase }
        ),
        animate(
          '.intro-dock-wordmark',
          {
            x: [0, deltaWordX],
            y: [0, deltaWordY],
            scale: [1, scaleWord],
            originX: 0,
            originY: 0
          },
          { duration: durationSec, ease: smoothEase }
        )
      );
    }

    try {
      await Promise.all(animations);
    } catch (_) {}

    if (isSkippedRef.current) return;
    try {
      sessionStorage.setItem('breachshield_intro_seen', 'true');
    } catch (_) {}
    restoreScroll();
    setStep('done');
    onComplete();
  }, [animate, onComplete, onDockStart, restoreScroll, scope, slowFactor]);

  // Single Timeline Sequence driven by Framer Motion useAnimate (No Video)
  useEffect(() => {
    if (!isReady || shouldReduceMotion) return;

    try {
      const isReplayRequested = typeof window !== 'undefined' && (
        new URLSearchParams(window.location.search).has('replay') ||
        new URLSearchParams(window.location.search).has('intro')
      );
      if (sessionStorage.getItem('breachshield_intro_seen') && !isReplayRequested) return;
    } catch (_) {}

    let isCancelled = false;

    const runTimeline = async () => {
      try {
        if (isSkippedRef.current || isCancelled) return;
        setStep('fingerprint');

        // Phase A: Vector Ridge Synthesis + Laser Scanner Sweep
        if (scope.current) {
          animate(
            '.intro-hud-reticle',
            { opacity: [0, 0.85], scale: [0.82, 1] },
            { duration: 0.55 * slowFactor, ease: [0.16, 1, 0.3, 1] }
          );

          animate(
            '.intro-scan-beam',
            { opacity: [0, 0.9, 0.9, 0], y: [-58, 58] },
            { duration: 1.45 * slowFactor, ease: 'easeInOut' }
          );

          const drawDurationMs = Math.round(
            (process.env.NODE_ENV === 'test' ? 150 : 1450) * slowFactor
          );
          await new Promise((resolve) => setTimeout(resolve, drawDurationMs));
        }

        // Phase B: Controlled Quantum Fragmentation & Reticle Lock
        if (isSkippedRef.current || isCancelled) return;
        setStep('fragment');

        if (scope.current) {
          await Promise.all([
            animate(
              '.intro-ridge-wave-0, .intro-ridge-wave-1',
              { opacity: [1, 0.95] },
              { duration: 0.35 * slowFactor, ease: 'easeOut' }
            ),
            animate(
              '.intro-ridge-wave-3',
              { opacity: [1, 0.45] },
              { duration: 0.3 * slowFactor, ease: 'easeOut' }
            ),
            animate(
              '.intro-fragment-path',
              { opacity: [0, 0.95], scale: [0.75, 1] },
              { duration: 0.38 * slowFactor, ease: [0.16, 1, 0.3, 1] }
            ),
            animate(
              '.intro-hud-reticle',
              { scale: [1, 0.92], opacity: [0.85, 0.55] },
              { duration: 0.38 * slowFactor, ease: 'easeOut' }
            )
          ]);
        }

        // Phase C: Fragments Converge & Solid Brand Mark with Specular Sheen
        if (isSkippedRef.current || isCancelled) return;
        if (scope.current) {
          await Promise.all([
            animate(
              '.intro-fragment-path',
              { y: [0, -34], scale: [1, 0.3], opacity: [0.95, 0] },
              { duration: 0.42 * slowFactor, ease: [0.25, 1, 0.5, 1] }
            ),
            animate(
              '.intro-fingerprint-svg',
              { opacity: [1, 0] },
              { duration: 0.42 * slowFactor, ease: 'easeInOut' }
            ),
            animate(
              '.intro-logo-clip',
              { opacity: [0, 1], scale: [0.92, 1] },
              { duration: 0.45 * slowFactor, ease: [0.16, 1, 0.3, 1] }
            ),
            animate(
              '.intro-bloom',
              { opacity: [0, 0.65, 0.32], scale: [0.82, 1.15, 1] },
              { duration: 0.55 * slowFactor, ease: 'easeOut' }
            )
          ]);

          animate(
            '.intro-sheen-sweep',
            { x: [-220, 220], y: [-220, 220], opacity: [0, 0.95, 0] },
            { duration: 0.62 * slowFactor, ease: [0.22, 1, 0.36, 1] }
          );
        }

        // Phase D: Wordmark Laser Reveal
        if (isSkippedRef.current || isCancelled) return;
        setStep('wordmark');

        if (scope.current) {
          const wordmarkEl = scope.current.querySelector('.intro-dock-wordmark');
          if (wordmarkEl) wordmarkEl.style.visibility = 'visible';

          await animate(
            '.intro-word-white',
            { clipPath: ['inset(-24px 100% -24px -24px)', 'inset(-24px -24px -24px -24px)'] },
            { duration: 0.28 * slowFactor, ease: [0.16, 1, 0.3, 1] }
          );

          if (!isSkippedRef.current && !isCancelled) {
            await animate(
              '.intro-word-blue',
              { clipPath: ['inset(-24px 100% -24px -24px)', 'inset(-24px -24px -24px -24px)'] },
              { duration: 0.28 * slowFactor, ease: [0.16, 1, 0.3, 1] }
            );
          }

          if (process.env.NODE_ENV !== 'test' && !isSkippedRef.current && !isCancelled) {
            await new Promise((resolve) => setTimeout(resolve, Math.round(450 * slowFactor)));
          }
        }

        // Phase E: Dock smoothly into top-left Navbar slot
        if (!isSkippedRef.current && !isCancelled) {
          await dockIntoNavbar();
        }
      } catch (err) {
        restoreScroll();
        if (!isCancelled && !isSkippedRef.current) {
          handleSkip();
        }
      }
    };

    runTimeline();

    return () => {
      isCancelled = true;
    };
  }, [isReady, shouldReduceMotion, animate, dockIntoNavbar, handleSkip, restoreScroll, scope, slowFactor]);

  if (step === 'done') return null;

  return (
    <div ref={scope} className="intro-container" data-testid="intro-container">
      {/* Decorative overlay root with aria-hidden="true" (no role="dialog", no aria-modal) */}
      <div className="intro-overlay" aria-hidden="true">
        {/* Layer 1: Seamless Obsidian Void Background (no decorative grid) */}
        <div className="intro-overlay-bg" />

        {/* Layer 2: Fixed Brand layer holding orbital reticle, icon, wordmark, and telemetry */}
        <div className="intro-brand-layer">
          {/* Logo Mark Container (140px square) */}
          <div className="intro-dock-icon" style={{ transformOrigin: 'top left' }}>
            {/* Ambient Radial Bloom behind the mark */}
            <div className="intro-bloom" />

            {/* Orbital Precision HUD Reticle (SVG, pure composite rotation) */}
            <svg
              className="intro-hud-reticle"
              viewBox="0 0 220 220"
              width="210"
              height="210"
              aria-hidden="true"
            >
              <circle
                cx="110"
                cy="110"
                r="100"
                fill="none"
                stroke="rgba(0, 240, 255, 0.28)"
                strokeWidth="1.2"
                strokeDasharray="12 10 4 10"
                className="intro-reticle-ring-outer"
              />
              <circle
                cx="110"
                cy="110"
                r="86"
                fill="none"
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth="1"
                strokeDasharray="40 16 6 16"
                className="intro-reticle-ring-inner"
              />
              {/* 4 Corner Calibration Brackets */}
              <path
                d="M 24 44 L 24 24 L 44 24 M 176 24 L 196 24 L 196 44 M 24 176 L 24 196 L 44 196 M 176 196 L 196 196 L 196 176"
                fill="none"
                stroke="#00F0FF"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.65"
              />
            </svg>

            {/* Unclipped glow wrapper */}
            <div className="intro-logo-glow-wrapper">
              {/* Laser Scanner Sweep Line */}
              <div className="intro-scan-beam" />

              {/* Sequential Vector Fingerprint Construction & Fragments */}
              <svg
                className="intro-fingerprint-svg"
                viewBox="0 0 409 409"
                width="140"
                height="140"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="introRidgeGrad" x1="10%" y1="0%" x2="90%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="18%" stopColor="#00F0FF" />
                    <stop offset="65%" stopColor="#0099FF" />
                    <stop offset="100%" stopColor="#0055FF" />
                  </linearGradient>
                  <filter id="introRidgeGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Phase A: Sequential Curved Fingerprint Ridges */}
                <g className="intro-ridges-group">
                  {FINGERPRINT_RIDGES.map((ridge, idx) => (
                    <path
                      key={ridge.id}
                      id={ridge.id}
                      d={ridge.d}
                      fill="none"
                      stroke="url(#introRidgeGrad)"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`intro-ridge-path intro-ridge-wave-${ridge.wave}`}
                      style={{
                        strokeDasharray: ridge.length,
                        strokeDashoffset: ridge.length,
                        '--ridge-len': ridge.length,
                        '--ridge-delay': `${idx * 0.045 * slowFactor}s`,
                        '--ridge-dur': `${0.42 * slowFactor}s`,
                        opacity: 0
                      }}
                    />
                  ))}
                </g>

                {/* Phase B: Controlled Geometric Fragments */}
                <g className="intro-fragments-group">
                  {FINGERPRINT_FRAGMENTS.map((frag) => (
                    <path
                      key={frag.id}
                      id={frag.id}
                      d={frag.d}
                      fill="#00F0FF"
                      className="intro-fragment-path"
                      style={{
                        opacity: 0,
                        transformOrigin: `${frag.cx}px ${frag.cy}px`
                      }}
                    />
                  ))}
                </g>
              </svg>

              {/* Solid brand mark asset: preserved for navbar parity & test query */}
              <div
                className="intro-logo-clip"
                style={{
                  opacity: 0
                }}
              >
                <img
                  src="/logo-icon-mark.png"
                  alt="BreachShield Shield"
                  className="intro-logo-img"
                />
              </div>
            </div>

            {/* Sheen container masked strictly to logo alpha for specular sweep */}
            {showSheen && (
              <div
                className="intro-sheen-container"
                style={{
                  WebkitMaskImage: 'url(/logo-icon-mark.png)',
                  maskImage: 'url(/logo-icon-mark.png)'
                }}
              >
                <div
                  className="intro-sheen-sweep"
                  style={{ opacity: 0 }}
                />
              </div>
            )}
          </div>

          {/* Wordmark Container (hidden initially, revealed at wordmark step) */}
          <div
            className="intro-dock-wordmark"
            aria-label="BreachShield"
            style={{ transformOrigin: 'top left', visibility: 'hidden' }}
          >
            <span className="brand-name intro-brand-name">
              <span
                className="brand-text-white intro-letter-group intro-word-white"
                style={{
                  clipPath: 'inset(-24px 100% -24px -24px)',
                  WebkitClipPath: 'inset(-24px 100% -24px -24px)',
                  display: 'inline-flex'
                }}
              >
                {BRAND_LETTERS.filter((l) => l.group === 'breach').map((letter, idx) => (
                  <span
                    key={`b-${idx}`}
                    className="intro-letter"
                    aria-hidden="true"
                    style={{ display: 'inline-block' }}
                  >
                    {letter.char}
                  </span>
                ))}
              </span>
              <span
                className="brand-text-blue intro-letter-group intro-word-blue"
                style={{
                  clipPath: 'inset(-24px 100% -24px -24px)',
                  WebkitClipPath: 'inset(-24px 100% -24px -24px)',
                  display: 'inline-flex'
                }}
              >
                {BRAND_LETTERS.filter((l) => l.group === 'shield').map((letter, idx) => (
                  <span
                    key={`s-${idx}`}
                    className="intro-letter"
                    aria-hidden="true"
                    style={{ display: 'inline-block' }}
                  >
                    {letter.char}
                  </span>
                ))}
              </span>
            </span>
          </div>

          {/* Subtle Cyber Phase Telemetry Pill */}
          <div className="intro-phase-telemetry">
            <span className="intro-telemetry-dot" />
            <span>{PHASE_TELEMETRY[step] || PHASE_TELEMETRY.initial}</span>
          </div>
        </div>
      </div>

      {/* Skip Intro Button: outside aria-hidden container; removed from DOM as soon as dock starts */}
      {step !== 'docking' && step !== 'done' && (
        <button
          type="button"
          className="intro-skip-btn"
          onClick={handleSkip}
          aria-label="Skip Intro Animation"
        >
          Skip Intro ✕
        </button>
      )}
    </div>
  );
}
