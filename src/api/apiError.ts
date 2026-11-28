/** API failure. `code` is the server's error code (e.g. "registration_closed"), translated via `errors.*` in src/i18n. */
export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}
