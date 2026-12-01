import type { TFunction } from 'i18next';
import { DEPARTURES, OWN_PLACE } from '../../shared/startPlaces';

/** A starting place: one of the known DEPARTURES or an own car's departure place. */
export const isStartPlace = (key: string) => (DEPARTURES as readonly string[]).includes(key) || key.startsWith(OWN_PLACE);

/**
 * A place as the app names it. Starting places have one spelling everywhere: their template name (Praha, Zürich,
 * České Budějovice …), as in the questionnaire and the Excel workbook. Other places (route stops, the office) are
 * named in English through `places.*` (Vienna, Munich, Pilsen …).
 */
export const placeName = (t: TFunction, p: { key: string; name: string }) =>
  isStartPlace(p.key) ? p.name : t(`places.${p.key}`, { defaultValue: p.name });
