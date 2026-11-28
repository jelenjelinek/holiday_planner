// Turning the rows of the employee .xlsx into the invite list (pure, so it is tested without a file; see xlsx.ts).
import { z } from 'zod';

/** nickname: only when the file has a Nickname column (a blank cell: null); without the column it is left out. */
export interface EmployeeIn { email: string; firstName: string; lastName: string; nickname?: string | null }
export interface EmployeeFile { rows: EmployeeIn[]; rejected: number[] }

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const isEmailHeader = (h: string) => /e-?mail/.test(h) || h === 'mail';
const isLastHeader = (h: string) => /surname|last name|prijmeni|family/.test(h);
const isNickHeader = (h: string) => /^(nickname|nick|prezdivka)$/.test(h);
const isFirstHeader = (h: string) => !isLastHeader(h) && !isNickHeader(h) && /^(name|first name|given name|jmeno|krestni)/.test(h);
const validEmail = z.string().email();

/** The rows of the first sheet (cells as read) to employees; see readEmployees. */
export function employeesFromSheet(sheet: unknown[][]): EmployeeFile {
  const headerAt = sheet.slice(0, 10).findIndex((r) => r.some((c) => isEmailHeader(norm(c))));
  if (headerAt < 0) throw new Error('missing_columns');
  const header = sheet[headerAt]!.map(norm);
  const iEmail = header.findIndex(isEmailHeader);
  const iFirst = header.findIndex(isFirstHeader);
  const iLast = header.findIndex(isLastHeader);
  const iNick = header.findIndex(isNickHeader);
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
    const row: EmployeeIn = { email, firstName, lastName: iLast >= 0 ? String(r[iLast] ?? '').trim() : '' };
    if (iNick >= 0) row.nickname = String(r[iNick] ?? '').trim().slice(0, 60) || null;
    rows.push(row);
  });
  return { rows, rejected };
}
