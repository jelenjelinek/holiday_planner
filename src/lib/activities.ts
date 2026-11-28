import type { TFunction } from 'i18next';

/** "Skiing, Wellness" or "—": the activities someone plans. */
export function activitiesText(t: TFunction, p: { activities: string[] }) {
  return p.activities.map((a) => t(`activities.${a}`)).join(', ') || '—';
}
