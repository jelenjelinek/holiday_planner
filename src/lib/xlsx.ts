// Excel in the browser: the Worker only ever receives/returns JSON (keeps it within Workers CPU limits).
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';

export interface EmployeeIn { email: string; firstName: string; lastName: string }

/** Reads the employee list. Finds the Name / Surname / Email columns by header (Czech or English). */
export async function readEmployees(file: File): Promise<EmployeeIn[]> {
  const rows = await readSheet(file);
  const header = (rows[0] ?? []).map((c) => String(c ?? '').trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iFirst = col('name', 'first name', 'jméno', 'jmeno');
  const iLast = col('surname', 'last name', 'příjmení', 'prijmeni');
  const iEmail = col('email', 'e-mail', 'mail');
  if (iEmail < 0 || iFirst < 0) throw new Error('Missing columns: Name, Surname, Email');
  return rows.slice(1)
    .map((r) => ({ email: String(r[iEmail] ?? '').trim().toLowerCase(), firstName: String(r[iFirst] ?? '').trim(), lastName: iLast >= 0 ? String(r[iLast] ?? '').trim() : '' }))
    .filter((e) => e.email.includes('@') && e.firstName);
}

/** Saves a simple table (header row + rows) as an .xlsx download. */
export async function downloadXlsx(fileName: string, header: string[], rows: (string | number)[][]) {
  await writeXlsxFile([header.map((h) => ({ value: h, fontWeight: 'bold' as const })), ...rows.map((r) => r.map((value) => ({ value })))], {
    columns: header.map(() => ({ width: 24 })),
  }).toFile(fileName);
}
