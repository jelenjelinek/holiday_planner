// Reading the employee .xlsx in the browser: the Worker only ever receives JSON (keeps it within Workers CPU limits).
// The managers' workbook is written to Google Sheets by the Worker instead (worker/services/excel.ts).
import { readSheet } from 'read-excel-file/browser';
import { employeesFromSheet, type EmployeeFile } from './employeeSheet';

export type { EmployeeFile, EmployeeIn } from './employeeSheet';

/**
 * Reads the employee list. Looks for the header row in the first 10 rows and matches columns by name
 * (English or Czech, case-insensitive, e.g. "Email", "E-mailová adresa", "Jméno", "Příjmení", "Nickname"). Rows with an invalid email are
 * reported back (1-based sheet row numbers) instead of being sent; a missing first name falls back to the email.
 */
export async function readEmployees(file: File): Promise<EmployeeFile> {
  return employeesFromSheet(await readSheet(file));
}
