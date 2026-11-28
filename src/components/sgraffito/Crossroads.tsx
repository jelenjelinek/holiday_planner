// The crossroads after sign-in: the house at night with two doors. The main door leads to the questionnaire (or My
// trip once submitted); the side door to the organisers' pages. The side door is only a picture of access: the
// server decides who is a manager, and the app passes `sideLocked` from that answer.
import type { ReactNode } from 'react';
import { DoorSign, HOUSE, HouseArt, MainDoorArt, ShutteredWindowArt, SideDoorArt, houseBox } from './House';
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
  /** How `sub` is set: 'caps' (default, spaced small capitals like "SCUOL 2027") or 'sentence' (ordinary text like "You are registered"). */
  subCase?: 'caps' | 'sentence';
  /** Sign over the main door saying who it is for, e.g. "Attendees". */
  mainSign?: string;
  /** Sign over the side door, e.g. "Organisers". */
  sideSign?: string;
  /** A date carved over the main door like the facade's "A◎D◈1✺9✦7◎9", e.g. "AD1979". */
  date?: string;
  /**
   * The ground-floor window. `windowLabel` alone shows its sign (e.g. "My trip") over a shut, inert window;
   * with `onWindow` too, the window becomes a button named by the label: hover or focus opens the shutters and a
   * click calls `onWindow` (e.g. once registered). Without `windowLabel`: a closed window, no sign.
   */
  windowLabel?: string;
  onWindow?: () => void;
  /** Said by screen readers and shown on hover when the side door is locked, e.g. "Only for the organisers". */
  sideLockedHint?: string;
  className?: string;
}

export function CrossroadsScene({ mainLabel, sideLabel, sideLocked, onMain, onSide, title, sub, subCase, mainSign, sideSign, date, windowLabel, onWindow, sideLockedHint, className }: CrossroadsSceneProps) {
  return (
    <section className={`sg-scene sg-crossroads ${className ?? ''}`}>
      <div className="sg-scene-house">
        <HouseArt sideLocked={sideLocked} signs={Boolean(mainSign || sideSign)} />
        <HouseLettering title={title} sub={sub} subCase={subCase} mainSign={mainSign} sideSign={sideSign} date={date} sideLocked={sideLocked} />
        <GroundWindow label={windowLabel} onClick={onWindow} />
        {/* The doors carry no caption on the facade (the signs say who they are for); the labels name the buttons. */}
        <button type="button" className="sg-door-btn sg-door-main" style={houseBox(HOUSE.mainDoor)} onClick={onMain} aria-label={mainLabel} title={mainLabel}>
          <MainDoorArt />
          {/* Only the two leaves take the pointer (not the fanlight, arch or surround). */}
          <span className="sg-door-hit" style={{ top: `${(89 / 296) * 100}%` }} />
        </button>
        <button type="button" className={`sg-door-btn sg-door-side${sideLocked ? ' sg-door-locked' : ''}`} style={houseBox(HOUSE.sideDoor)}
          aria-label={sideLocked && sideLockedHint ? `${sideLabel}: ${sideLockedHint}` : sideLabel}
          aria-disabled={sideLocked || undefined} title={sideLocked ? sideLockedHint : sideLabel}
          onClick={sideLocked ? undefined : onSide}>
          <SideDoorArt locked={sideLocked} />
          {/* Only the leaf takes the pointer, below the shoulders of its low arch. */}
          <span className="sg-door-hit" style={{ top: `${(18 / 214) * 100}%` }} />
        </button>
      </div>
    </section>
  );
}

/** Everything lettered on the facade: the plaque, the carved date and the two door signs (frames are in HouseArt). */
export function HouseLettering({ title, sub, subCase = 'caps', mainSign, sideSign, date, sideLocked }: {
  title?: ReactNode; sub?: ReactNode; subCase?: 'caps' | 'sentence'; mainSign?: string; sideSign?: string; date?: string; sideLocked?: boolean;
}) {
  return (
    <>
      {(title || sub) && (
        <div className="sg-scene-plaque" style={houseBox(HOUSE.plaque)}>
          {title && <span className="sg-scene-plaque-main">{title}</span>}
          {sub && <span className={`sg-scene-plaque-sub${subCase === 'sentence' ? ' is-sentence' : ''}`}>{sub}</span>}
        </div>
      )}
      {date && <div className="sg-scene-date" style={houseBox(HOUSE.date)}><DateLine text={date} /></div>}
      {mainSign && <div className="sg-scene-sign sg-scene-sign-main" style={houseBox(HOUSE.mainSign)}><span>{mainSign}</span></div>}
      {sideSign && <div className={`sg-scene-sign sg-scene-sign-side${sideLocked ? ' sg-scene-sign-locked' : ''}`} style={houseBox(HOUSE.sideSign)}><span>{sideSign}</span></div>}
    </>
  );
}

/**
 * The ground-floor window. With `label` a lettered sign above it carries the label (the side door's tablet and
 * capitals, level with it). With `onClick` as well it leads somewhere: a real `<button>` named by the label covers
 * only the window itself (frame, shutters and sill, HOUSE.windowHit); hovering or focusing it opens the shutters,
 * leaving closes them. Without `onClick` the window stays shut and inert (no hover, no click, no pointer cursor).
 * The sign and the wall round the window are never interactive.
 */
export function GroundWindow({ label, onClick }: { label?: string; onClick?: () => void }) {
  const live = Boolean(label && onClick);
  const box = HOUSE.groundWindow, hit = HOUSE.windowHit;
  return (
    <div className="sg-window" style={houseBox(box)}>
      {live && (
        <button type="button" className="sg-window-hit" onClick={onClick} aria-label={label} style={{
          left: `${((hit.x - box.x) / box.w) * 100}%`, top: `${((hit.y - box.y) / box.h) * 100}%`,
          width: `${(hit.w / box.w) * 100}%`, height: `${(hit.h / box.h) * 100}%`,
        }} />
      )}
      {label && (
        <span className="sg-window-plate" aria-hidden>
          <svg viewBox={`0 0 ${HOUSE.windowSign.w} ${HOUSE.windowSign.h}`} className="sg-window-plate-frame" fill="none" stroke="currentColor" strokeWidth={2}>
            <DoorSign x={0} y={0} w={HOUSE.windowSign.w} h={HOUSE.windowSign.h} />
          </svg>
          <span className="sg-scene-sign sg-scene-sign-side sg-window-plate-text"><span>{label}</span></span>
        </span>
      )}
      <ShutteredWindowArt />
    </div>
  );
}
