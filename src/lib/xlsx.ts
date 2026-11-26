// Excel in the browser: the Worker only ever receives/returns JSON (keeps it within Workers CPU limits).
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import { z } from 'zod';

export interface EmployeeIn { email: string; firstName: string; lastName: string }
export interface EmployeeFile { rows: EmployeeIn[]; rejected: number[] }

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const isEmailHeader = (h: string) => /e-?mail/.test(h) || h === 'mail';
const isLastHeader = (h: string) => /surname|last name|prijmeni|family/.test(h);
const isFirstHeader = (h: string) => !isLastHeader(h) && /^(name|first name|given name|jmeno|krestni)/.test(h);
const validEmail = z.string().email();

/**
 * Reads the employee list. Looks for the header row in the first 10 rows and matches columns by name
 * (English or Czech, e.g. "Email", "E-mailová adresa", "Jméno", "Příjmení"). Rows with an invalid email are
 * reported back (1-based sheet row numbers) instead of being sent; a missing first name falls back to the email.
 */
export async function readEmployees(file: File): Promise<EmployeeFile> {
  const sheet = await readSheet(file);
  const headerAt = sheet.slice(0, 10).findIndex((r) => r.some((c) => isEmailHeader(norm(c))));
  if (headerAt < 0) throw new Error('missing_columns');
  const header = sheet[headerAt]!.map(norm);
  const iEmail = header.findIndex(isEmailHeader);
  const iFirst = header.findIndex(isFirstHeader);
  const iLast = header.findIndex(isLastHeader);
  const rows: EmployeeIn[] = [];
  const rejected: number[] = [];
  sheet.slice(headerAt + 1).forEach((r, i) => {
    if (r.every((c) => c === null || String(c).trim() === '')) return; // blank line
    const email = String(r[iEmail] ?? '').trim().toLowerCase();
    if (!validEmail.safeParse(email).success) {
      rejected.push(headerAt + 2 + i);
      return;
    }
    const fallback = email.split('@')[0]!.split('.')[0]!;
    const firstName = (iFirst >= 0 ? String(r[iFirst] ?? '').trim() : '') || fallback.charAt(0).toUpperCase() + fallback.slice(1);
    rows.push({ email, firstName, lastName: iLast >= 0 ? String(r[iLast] ?? '').trim() : '' });
  });
  return { rows, rejected };
}

/** Saves a simple table (header row + rows) as an .xlsx download. */
export async function downloadXlsx(fileName: string, header: string[], rows: (string | number)[][]) {
  await writeXlsxFile([header.map((h) => ({ value: h, fontWeight: 'bold' as const })), ...rows.map((r) => r.map((value) => ({ value })))], {
    columns: header.map(() => ({ width: 24 })),
  }).toFile(fileName);
}
