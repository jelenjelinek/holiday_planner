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
