// Glass degrades in three tiers so nothing ever depends on one browser:
//   refract: Chromium + mouse. backdrop-filter: url(#svg) works and is gated to one small object.
//   blur:    anywhere backdrop-filter works (Safari, Firefox, touch devices).
//   flat:    no backdrop-filter, or the user asked for reduced transparency: opaque surfaces.
export function detectGlassTier() {
  if (typeof window === 'undefined') return 'flat';
  const w = window;
  const css = w.CSS && typeof w.CSS.supports === 'function' ? w.CSS : null;
  const hasBlur = !!css && (css.supports('backdrop-filter', 'blur(1px)') || css.supports('-webkit-backdrop-filter', 'blur(1px)'));
  if (!hasBlur) return 'flat';

  const mq = (q) => (typeof w.matchMedia === 'function' ? w.matchMedia(q).matches : false);
  if (mq('(prefers-reduced-transparency: reduce)')) return 'flat';

  const ua = (w.navigator && w.navigator.userAgent) || '';
  const chromium = /Chrome\/|Chromium\//.test(ua) && !/Firefox|FxiOS|CriOS|EdgiOS|OPiOS/.test(ua);
  return chromium && mq('(pointer: fine)') ? 'refract' : 'blur';
}

export function applyGlassTier() {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.glass = detectGlassTier();
}
