// After the registration is submitted: the page fades into the house at night, the windows light up one after the
// other, the door glows, then the scene fades out and `onDone` moves the app on (to My trip). A click or a key
// skips it. With prefers-reduced-motion the house is shown still, for a shorter time.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DoorSigns } from './Crossroads';
import { HOUSE, HouseArt, MainDoorArt, SideDoorArt, houseBox } from './House';

export interface OutroSceneProps {
  /** Called once when the scene ends (or is skipped). */
  onDone: () => void;
  /** Total time in ms, fade-out included (default 3600). */
  duration?: number;
  /** Text on the plaque, e.g. "See you in Scuol!". Also announced to screen readers. */
  title?: ReactNode;
  sub?: ReactNode;
  /** Door signs, as on the crossroads (e.g. "Attendees", "Organisers"). */
  mainSign?: string;
  sideSign?: string;
}

const FADE_OUT = 500;

export function OutroScene({ onDone, duration = 3600, title, sub, mainSign, sideSign }: OutroSceneProps) {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);
  const finish = useRef(onDone);
  finish.current = onDone;

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? Math.min(duration, 1800) : duration;
    const end = () => { if (!done.current) { done.current = true; finish.current(); } };
    const timers = [window.setTimeout(end, total)];
    if (!reduced) timers.push(window.setTimeout(() => setLeaving(true), Math.max(0, total - FADE_OUT)));
    const onKey = (e: KeyboardEvent) => { if (['Escape', 'Enter', ' '].includes(e.key)) end(); };
    window.addEventListener('keydown', onKey);
    return () => { timers.forEach(clearTimeout); window.removeEventListener('keydown', onKey); };
  }, [duration]);

  const skip = () => { if (!done.current) { done.current = true; finish.current(); } };

  return (
    <div className={`sg-scene sg-outro${leaving ? ' sg-outro-leaving' : ''}`} role="status" aria-live="polite" onClick={skip}
      style={{ ['--sg-outro-out' as string]: `${FADE_OUT}ms` }}>
      <div className="sg-scene-house">
        <HouseArt signs={Boolean(mainSign || sideSign)} />
        <DoorSigns main={mainSign} side={sideSign} />
        {(title || sub) && (
          <div className="sg-scene-plaque" style={houseBox(HOUSE.plaque)}>
            {title && <span className="sg-scene-plaque-main">{title}</span>}
            {sub && <span className="sg-scene-plaque-sub">{sub}</span>}
          </div>
        )}
        <div className="sg-door-still sg-door-main" style={houseBox(HOUSE.mainDoor)}><MainDoorArt /></div>
        <div className="sg-door-still sg-door-side" style={houseBox(HOUSE.sideDoor)}><SideDoorArt /></div>
      </div>
    </div>
  );
}
