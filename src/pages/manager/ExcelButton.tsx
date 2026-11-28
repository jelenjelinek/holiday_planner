import { Button } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useExcelStatus, useSyncExcel } from '../../api/hooks';
import { errorText } from '../../lib/errors';

/**
 * "Update my Excel" under the manager menu: writes the trip's Google Sheet now (it is also updated every hour).
 * Disabled, with a short reason, until the Google Sheet connection is set up.
 */
export function ExcelButton() {
  const { t, i18n } = useTranslation();
  const status = useExcelStatus();
  const sync = useSyncExcel();
  const s = sync.data ?? status.data;
  if (!s) return null;
  const when = (iso: string) => new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className="mt-4 px-2">
      <Button size="sm" className="w-100" disabled={!s.enabled || sync.isPending} onClick={() => sync.mutate()}>
        {sync.isPending ? t('m.excelUpdating') : t('m.excelUpdate')}
      </Button>
      <div className="small mt-2" role="status">
        {!s.enabled ? t('m.excelOff')
          : sync.isError ? errorText(t, sync.error)
          : sync.data?.outcome === 'unchanged' ? t('m.excelUnchanged')
          : s.lastError ? t('m.excelLastFailed')
          : s.lastWrittenAt ? t('m.excelLast', { when: when(s.lastWrittenAt) })
          : t('m.excelNever')}
      </div>
      {s.enabled && s.sheetUrl && (
        <a className="small" href={s.sheetUrl} target="_blank" rel="noopener noreferrer">{t('m.excelOpen')}</a>
      )}
    </div>
  );
}
