// Values shared by the Worker API and the React app. Labels live in src/i18n.

export const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed'] as const;
export type Day = (typeof DAYS)[number];
export const dayIndex = (d: string) => DAYS.indexOf(d as Day);

export const GOING = ['yes', 'maybe', 'no'] as const;
export const TRAVEL_MODES = ['ride', 'car'] as const;
export const ACTIVITIES = ['ski', 'board', 'tour', 'sledge', 'wellness', 'cosy'] as const;
export const DIETS = ['vegetarian', 'vegan', 'nodairy', 'gluten', 'nopork', 'nofish'] as const;
export const DRINKS = ['beer', 'white', 'red', 'none'] as const;
export const SHIFT_ROLES = ['chef', 'cook', 'clean'] as const;
export type ShiftRole = (typeof SHIFT_ROLES)[number];
export const SHOPS = ['CZ', 'CH', 'Asia shop', 'Turkish shop', 'Lidl'] as const;
export const GEAR_SOURCES = ['brno', 'swiss'] as const;

/** Number of questionnaire questions; drives the progress bar. */
export const QUESTION_COUNT = 15;
