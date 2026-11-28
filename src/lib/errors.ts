import type { TFunction } from 'i18next';
import { ApiError } from '../api/client';

/** Human text for an API or app error, in the current language. Unknown codes fall back to a generic message. */
export function errorText(t: TFunction, err: unknown): string {
  const code = err instanceof ApiError ? err.code : err instanceof Error ? err.message : '';
  return t(`errors.${code}`, { defaultValue: t('common.error') });
}
