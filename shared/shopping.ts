import type { ShoppingDraft, ShoppingLine } from './types';

export const isEmptyLine = (l: ShoppingDraft) => !l.item && l.qty == null && !l.unit && !l.shop;

const itemKey = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/**
 * Where unsaved suggested lines (drafts) sit in a menu's table, given its saved lines. A draft keeps its row while
 * that row is still empty (so Keep saves it where it was shown and edited); a draft whose row has been filled in
 * meanwhile, or that has no row yet (line -1), moves to the first empty row, then to new rows below, up to `max`
 * lines in all. A draft never covers a filled line. A draft for an item already saved (same name, ignoring case and
 * accents) or repeating an earlier draft is dropped, as is whatever does not fit.
 */
export function settleDrafts(lines: ShoppingLine[], drafts: ShoppingLine[], max: number): ShoppingLine[] {
  const have = new Set(lines.filter((l) => l.item.trim()).map((l) => itemKey(l.item)));
  const used = new Set<number>();
  const stay: ShoppingLine[] = [];
  const move: ShoppingLine[] = [];
  for (const d of drafts) {
    const k = itemKey(d.item);
    if (!k || have.has(k)) continue;
    have.add(k);
    const saved = lines.find((l) => l.line === d.line);
    if (d.line >= 0 && d.line < max && (!saved || isEmptyLine(saved)) && !used.has(d.line)) {
      used.add(d.line);
      stay.push(d);
    } else move.push(d);
  }
  const free = lines.filter((l) => isEmptyLine(l) && !used.has(l.line)).map((l) => l.line);
  let next = Math.max(0, ...lines.map((l) => l.line + 1), ...[...used].map((n) => n + 1));
  const moved: ShoppingLine[] = [];
  for (const d of move) {
    const line = free.shift() ?? (next < max ? next++ : undefined);
    if (line === undefined) break;
    moved.push({ ...d, line });
  }
  return [...stay, ...moved].sort((a, b) => a.line - b.line);
}

/** Where newly suggested lines go: the first empty rows, then new rows below (see settleDrafts). */
export const placeSuggestions = (lines: ShoppingLine[], suggested: ShoppingDraft[], max: number): ShoppingLine[] =>
  settleDrafts(lines, suggested.map((s) => ({ line: -1, ...s })), max);
