// A gentle transition after the registration is submitted: the page fades into the winter night (optionally the
// MapTiler mark appears for a moment, `mark`), and the night fades away again onto the crossroads. Navigate at
// `onMidpoint` (the darkest point) so the house is already there when the night lifts; `onDone` runs when the overlay
// is gone. With `phases="out"` there is only the first half: the page fades into the night, then the overlay is simply
// removed and the house (whose sky is the same night) is there. A click or Escape skips it. With prefers-reduced-motion
// it is a quick fade (or, with phases="out", an instant switch), without the mark.
import { useEffect, useRef } from 'react';
import { MapTilerSgraffito } from './Logo';

export interface SubmitTransitionProps {
  /** Called once at the darkest point (navigate here, e.g. to "/"), or straight away when skipped. */
  onMidpoint?: () => void;
  /** Called once when the overlay has faded away (unmount it here). */
  onDone: () => void;
  /** Total time in ms (default 2000; 1500–2500 feels calm). */
  duration?: number;
  /** Show the MapTiler mark in the middle (default false: a plain fade). */
  mark?: boolean;
  /** Announced to screen readers, e.g. "Registration saved". */
  label?: string;
  /**
   * 'both' (default): fade into the night and out again onto the new page. 'out': one fade only: the page fades into
   * the night over 80% of `duration`, `onMidpoint` fires when it is fully dark, and after a short hold (the rest of
   * `duration`) the overlay is removed in one step, no second fade.
   */
  phases?: 'both' | 'out';
}

/** Fractions of the duration: the night is fully in at 0.3 and starts to lift at 0.55; navigate at 0.4. */
const MIDPOINT = 0.4;
const REDUCED_TOTAL = 450;
/** phases="out": share of the duration spent fading into the night; the rest is the dark hold before removal. */
const OUT_FADE = 0.8;

export function SubmitTransition({ onMidpoint, onDone, duration = 2000, mark = false, label, phases = 'both' }: SubmitTransitionProps) {
  const outOnly = phases === 'out';
  const mid = useRef(onMidpoint);
  const done = useRef(onDone);
  mid.current = onMidpoint;
  done.current = onDone;
  const state = useRef({ mid: false, done: false });

  const fireMid = () => { if (!state.current.mid) { state.current.mid = true; mid.current?.(); } };
  const fireDone = () => { fireMid(); if (!state.current.done) { state.current.done = true; done.current(); } };

  // The midpoint and the end follow the fade animation itself (its start and end events), so navigation happens
  // while the night is fully in and the overlay only goes once it has faded out; timers are a fallback.
  const midTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? REDUCED_TOTAL : duration;
    if (reduced) fireMid();
    // Fade-out only, reduced motion: an instant switch (navigate now, remove the overlay right after).
    const instant = reduced && outOnly ? window.setTimeout(fireDone, 0) : undefined;
    const fallback = window.setTimeout(fireDone, total + 1000);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') fireDone(); };
    window.addEventListener('keydown', onKey);
    return () => { clearTimeout(fallback); clearTimeout(instant); clearTimeout(midTimer.current); window.removeEventListener('keydown', onKey); };
  }, [duration, outOnly]);

  const onStart = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget || state.current.mid || outOnly) return;
    midTimer.current = window.setTimeout(fireMid, duration * MIDPOINT);
  };
  const onEnd = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget) return;
    if (!outOnly) { fireDone(); return; }
    // Fully dark: navigate, hold a moment in the night while the new page renders, then remove the overlay.
    fireMid();
    midTimer.current = window.setTimeout(fireDone, duration * (1 - OUT_FADE));
  };

  return (
    <div className={`sg-transition${outOnly ? ' sg-transition-out' : ''}`} role="status" aria-live="polite" onClick={fireDone}
      onAnimationStart={onStart} onAnimationEnd={onEnd}
      style={{ ['--sg-transition-time' as string]: `${outOnly ? duration * OUT_FADE : duration}ms` }}>
      {label && <span className="visually-hidden">{label}</span>}
      {mark && !outOnly && (
        <svg viewBox="-40 -40 80 80" className="sg-transition-mark" aria-hidden fill="none" stroke="currentColor">
          <MapTilerSgraffito scale={1.1} />
        </svg>
      )}
    </div>
  );
}
