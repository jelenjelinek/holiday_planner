// The crossroads after sign-in: the house at night with two doors. The main door leads to the questionnaire (or My
// trip once submitted); the side door to the organisers' pages. The side door is only a picture of access: the
// server decides who is a manager, and the app passes `sideLocked` from that answer.
import type { ReactNode } from 'react';
import { HOUSE, HouseArt, MainDoorArt, SideDoorArt, houseBox } from './House';
import { DateLine } from './Ornaments';

export interface CrossroadsSceneProps {
  /** Name of the main door button (screen readers, tooltip), e.g. "Questionnaire" or "My trip". */
  mainLabel: string;
  /** Name of the side door button, e.g. "Event manager". */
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
  /** A date carved over the main door like the facade's "A◎D◈1✺9✦7◎9", e.g. "AD1979". */
  date?: string;
  /** Said by screen readers and shown on hover when the side door is locked, e.g. "Only for the organisers". */
  sideLockedHint?: string;
  className?: string;
}

export function CrossroadsScene({ mainLabel, sideLabel, sideLocked, onMain, onSide, title, sub, mainSign, sideSign, date, sideLockedHint, className }: CrossroadsSceneProps) {
  return (
    <section className={`sg-scene sg-crossroads ${className ?? ''}`}>
      <div className="sg-scene-house">
        <HouseArt sideLocked={sideLocked} signs={Boolean(mainSign || sideSign)} />
        <HouseLettering title={title} sub={sub} mainSign={mainSign} sideSign={sideSign} date={date} sideLocked={sideLocked} />
        {/* The doors carry no caption on the facade (the signs say who they are for); the labels name the buttons. */}
        <button type="button" className="sg-door-btn sg-door-main" style={houseBox(HOUSE.mainDoor)} onClick={onMain} aria-label={mainLabel} title={mainLabel}>
          <MainDoorArt />
        </button>
        <button type="button" className={`sg-door-btn sg-door-side${sideLocked ? ' sg-door-locked' : ''}`} style={houseBox(HOUSE.sideDoor)}
          aria-label={sideLocked && sideLockedHint ? `${sideLabel}: ${sideLockedHint}` : sideLabel}
          aria-disabled={sideLocked || undefined} title={sideLocked ? sideLockedHint : sideLabel}
          onClick={sideLocked ? undefined : onSide}>
          <SideDoorArt locked={sideLocked} />
        </button>
      </div>
    </section>
  );
}

/** Everything lettered on the facade: the plaque, the carved date and the two door signs (frames are in HouseArt). */
export function HouseLettering({ title, sub, mainSign, sideSign, date, sideLocked }: {
  title?: ReactNode; sub?: ReactNode; mainSign?: string; sideSign?: string; date?: string; sideLocked?: boolean;
}) {
  return (
    <>
      {(title || sub) && (
        <div className="sg-scene-plaque" style={houseBox(HOUSE.plaque)}>
          {title && <span className="sg-scene-plaque-main">{title}</span>}
          {sub && <span className="sg-scene-plaque-sub">{sub}</span>}
        </div>
      )}
      {date && <div className="sg-scene-date" style={houseBox(HOUSE.date)}><DateLine text={date} /></div>}
      {mainSign && <div className="sg-scene-sign sg-scene-sign-main" style={houseBox(HOUSE.mainSign)}><span>{mainSign}</span></div>}
      {sideSign && <div className={`sg-scene-sign sg-scene-sign-side${sideLocked ? ' sg-scene-sign-locked' : ''}`} style={houseBox(HOUSE.sideSign)}><span>{sideSign}</span></div>}
    </>
  );
}
