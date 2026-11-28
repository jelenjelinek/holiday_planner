// The crossroads after sign-in: the house at night with two doors. The main door leads to the questionnaire (or My
// trip once submitted); the side door to the organisers' pages. The side door is only a picture of access: the
// server decides who is a manager, and the app passes `sideLocked` from that answer.
import type { ReactNode } from 'react';
import { HOUSE, HouseArt, MainDoorArt, SideDoorArt, houseBox } from './House';

export interface CrossroadsSceneProps {
  /** Caption under the main door, e.g. "Questionnaire" or "My trip". */
  mainLabel: string;
  /** Caption under the side door, e.g. "Organisers". */
  sideLabel: string;
  /** Attendees: the side door is greyed out with a padlock and does nothing. */
  sideLocked: boolean;
  onMain: () => void;
  onSide: () => void;
  /** Text on the plaque above the door, e.g. "Allegra!". */
  title?: ReactNode;
  /** Smaller second line on the plaque, e.g. the trip year. */
  sub?: ReactNode;
  /** Sign over the main door saying who it is for, e.g. "Attendees". */
  mainSign?: string;
  /** Sign over the side door, e.g. "Organisers". */
  sideSign?: string;
  /** Said by screen readers and shown on hover when the side door is locked, e.g. "Only for the organisers". */
  sideLockedHint?: string;
  className?: string;
}

export function CrossroadsScene({ mainLabel, sideLabel, sideLocked, onMain, onSide, title, sub, mainSign, sideSign, sideLockedHint, className }: CrossroadsSceneProps) {
  return (
    <section className={`sg-scene sg-crossroads ${className ?? ''}`}>
      <div className="sg-scene-house">
        <HouseArt sideLocked={sideLocked} signs={Boolean(mainSign || sideSign)} />
        <DoorSigns main={mainSign} side={sideSign} sideLocked={sideLocked} />
        {(title || sub) && (
          <div className="sg-scene-plaque" style={houseBox(HOUSE.plaque)}>
            {title && <span className="sg-scene-plaque-main">{title}</span>}
            {sub && <span className="sg-scene-plaque-sub">{sub}</span>}
          </div>
        )}
        <button type="button" className="sg-door-btn sg-door-main" style={houseBox(HOUSE.mainDoor)} onClick={onMain}>
          <MainDoorArt />
          <span className="sg-door-caption">{mainLabel}</span>
        </button>
        <button type="button" className={`sg-door-btn sg-door-side${sideLocked ? ' sg-door-locked' : ''}`} style={houseBox(HOUSE.sideDoor)}
          aria-disabled={sideLocked || undefined} title={sideLocked ? sideLockedHint : undefined}
          onClick={sideLocked ? undefined : onSide}>
          <SideDoorArt locked={sideLocked} />
          <span className="sg-door-caption">
            {sideLocked && <LockGlyph />}
            {sideLabel}
            {sideLocked && sideLockedHint && <span className="visually-hidden">: {sideLockedHint}</span>}
          </span>
        </button>
      </div>
    </section>
  );
}

/** The lettering of the two door signs (the tablets are part of HouseArt). */
export function DoorSigns({ main, side, sideLocked }: { main?: string; side?: string; sideLocked?: boolean }) {
  return (
    <>
      {main && <div className="sg-scene-sign" style={houseBox(HOUSE.mainSign)}>{main}</div>}
      {side && <div className={`sg-scene-sign sg-scene-sign-side${sideLocked ? ' sg-scene-sign-locked' : ''}`} style={houseBox(HOUSE.sideSign)}>{side}</div>}
    </>
  );
}

function LockGlyph() {
  return (
    <svg width="1em" height="1em" viewBox="-8 -10 16 18" aria-hidden fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M-4.5 0V-4A4.5 4.5 0 0 1 4.5 -4V0" />
      <rect x={-6.5} y={0} width={13} height={8} rx={1.5} fill="currentColor" stroke="none" />
    </svg>
  );
}
