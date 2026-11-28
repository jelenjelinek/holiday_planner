import type { TFunction } from 'i18next';

/** "Skiing, Wellness, Other (curling)" or "—": the activities someone plans, with what they wrote for "Other". */
export function activitiesText(t: TFunction, p: { activities: string[]; activityOther: string | null }) {
  return p.activities.map((a) => (a === 'other' && p.activityOther ? `${t('activities.other')} (${p.activityOther})` : t(`activities.${a}`))).join(', ') || '—';
}
