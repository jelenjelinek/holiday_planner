/**
 * Where the crossroads house leads. The main door (Registration): always the questionnaire, to fill in or review the
 * answers. The ground-floor window: My trip, once the registration is submitted (before that it is a closed window,
 * nothing to click). The side door: the manager pages, for managers only (for everyone else it is locked and leads
 * nowhere). The doors are only pictures: the server decides manager access.
 */
export function doorTargets(me: { isManager: boolean }, participant: { submittedAt: string | null } | undefined) {
  return {
    main: '/questionnaire',
    window: participant?.submittedAt ? '/my-trip' : null,
    side: me.isManager ? '/manager' : null,
  } as const;
}

/**
 * What follows a successful submit: the house (the crossroads, its plaque saying "See you in Scuol!") for people
 * coming; people not coming stay on the questionnaire with its "Thank you" banner.
 */
export const afterSubmit = (p: { going: string | null }) => (p.going === 'yes' ? 'house' : 'banner');
