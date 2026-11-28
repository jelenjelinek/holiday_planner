/**
 * Where the crossroads doors lead. The main door: the questionnaire, or My trip once the registration is submitted.
 * The side door: the manager pages, for managers only (for everyone else it is locked and leads nowhere). The door is
 * only a picture: the server decides manager access.
 */
export function doorTargets(me: { isManager: boolean }, participant: { submittedAt: string | null } | undefined) {
  return {
    main: participant?.submittedAt ? '/my-trip' : '/questionnaire',
    side: me.isManager ? '/manager' : null,
  } as const;
}

/**
 * What follows a successful submit: the outro scene (then the house, whose main door leads to My trip) for people coming; people not coming stay on the
 * questionnaire with its "Thank you" banner (the outro says "See you in Scuol!").
 */
export const afterSubmit = (p: { going: string | null }) => (p.going === 'yes' ? 'outro' : 'banner');
