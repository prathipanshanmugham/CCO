// Scroll reveals for elements marked data-fx="rise|fade|scale|mask|left|right" (stagger with style --i).
// Hidden start states only apply once this runs, and never for people who prefer reduced motion.
import { useEffect } from 'react';

export const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function useScrollFx(deps = []) {
  useEffect(() => {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) return undefined;
    document.documentElement.classList.add('fx');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.1 });
    document.querySelectorAll('[data-fx]:not(.is-in)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Turns page scrolling into spin on a live jewel (scrolling down turns it one way, up the other). */
export function useScrollSpin(canvasRef, factor = 0.0045) {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let last = window.scrollY;
    const on = () => { const y = window.scrollY; const d = y - last; last = y; if (d) canvasRef.current?.nudge?.(d * factor); };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [canvasRef, factor]);
}

/** Animates a number towards `value` when it changes or first comes into view. */
export function countTo(el, from, to, ms = 900) {
  if (!el) return;
  const fmt = (v) => '₹' + Math.round(v).toLocaleString('en-IN');
  if (prefersReducedMotion() || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
