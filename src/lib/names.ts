/** What separates names typed or pasted into one box: commas, semicolons or new lines. */
const SEPARATORS = /[,;\n]/;

/**
 * Splits what someone typed into finished names (followed by a separator) and the unfinished rest. With `all`
 * (Enter or the Add button), the rest counts as finished too.
 */
export function splitNames(value: string, all = false): { names: string[]; rest: string } {
  const parts = value.split(SEPARATORS).map((s) => s.trim());
  const rest = all ? '' : value.split(SEPARATORS).pop()!.trimStart();
  if (!all) parts.pop();
  return { names: parts.filter(Boolean), rest };
}

/** Names as a sentence lists them: "Eva", "Eva and Tom", "Eva, Tom and Jana" (no comma before "and"). */
export const andList = (names: string[]) =>
  new Intl.ListFormat('en-GB', { style: 'long', type: 'conjunction' }).format(names);

/**
 * Collation for sorting names of people and places. The UI is English, but most names are Czech (Č after C, Ch after
 * H), so lists sort the Czech way, like the API does.
 */
export const NAME_COLLATION = 'cs';
