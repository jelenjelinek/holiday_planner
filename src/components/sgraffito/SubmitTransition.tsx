// A gentle transition after the registration is submitted: the page fades into the winter night (optionally the
// MapTiler mark appears for a moment, `mark`), and the night fades away again onto the crossroads. Navigate at `onMidpoint` (the darkest
// point) so the house is already there when the night lifts; `onDone` runs when the overlay is gone. A click or
// Escape skips it. With prefers-reduced-motion it is a quick fade only, without the mark.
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
}

/** Fractions of the duration: the night is fully in at 0.3 and starts to lift at 0.55; navigate at 0.4. */
const MIDPOINT = 0.4;
const REDUCED_TOTAL = 450;

export function SubmitTransition({ onMidpoint, onDone, duration = 2000, mark = false, label }: SubmitTransitionProps) {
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
    const fallback = window.setTimeout(fireDone, total + 1000);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') fireDone(); };
    window.addEventListener('keydown', onKey);
    return () => { clearTimeout(fallback); clearTimeout(midTimer.current); window.removeEventListener('keydown', onKey); };
  }, [duration]);

  const onStart = (e: React.AnimationEvent) => {
    if (e.target !== e.currentTarget || state.current.mid) return;
    midTimer.current = window.setTimeout(fireMid, duration * MIDPOINT);
  };
  const onEnd = (e: React.AnimationEvent) => { if (e.target === e.currentTarget) fireDone(); };

  return (
    <div className="sg-transition" role="status" aria-live="polite" onClick={fireDone} onAnimationStart={onStart} onAnimationEnd={onEnd}
      style={{ ['--sg-transition-time' as string]: `${duration}ms` }}>
      {label && <span className="visually-hidden">{label}</span>}
      {mark && (
        <svg viewBox="-40 -40 80 80" className="sg-transition-mark" aria-hidden fill="none" stroke="currentColor">
          <MapTilerSgraffito scale={1.1} />
        </svg>
      )}
    </div>
  );
}
