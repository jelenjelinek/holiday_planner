import { useTranslation } from 'react-i18next';
import type { SortDir } from '../lib/sortRows';

/**
 * A column title that sorts the table: a button (so the keyboard works) inside a header cell with aria-sort; clicking
 * again reverses. No arrows: the title itself is the control.
 */
export function SortableTh({ label, on, dir, onSort }: { label: string; on: boolean; dir: SortDir; onSort: () => void }) {
  const { t } = useTranslation();
  return (
    <th aria-sort={on ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'} className="text-nowrap">
      <button type="button" className="btn btn-link p-0 text-reset fw-semibold text-decoration-none" onClick={onSort}
        title={t(on && dir === 'asc' ? 'm.sortDesc' : 'm.sortAsc')}>{label}</button>
    </th>
  );
}
