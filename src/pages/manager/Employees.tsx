import { useState } from 'react';
import { Alert, Badge, Button, Card, Form, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useEmployees, useImportEmployees } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { readEmployees, type EmployeeFile } from '../../lib/xlsx';

/** Same statuses and colours as the Attendees page, plus people who have not opened the questionnaire yet. */
const STATUS_BADGE = { registered: 'success', inProgress: 'warning', notGoing: 'secondary', notStarted: 'light' } as const;

export function Employees() {
  const { t } = useTranslation();
  const list = useEmployees();
  const doImport = useImportEmployees();
  const [preview, setPreview] = useState<EmployeeFile | null>(null);
  const [err, setErr] = useState<unknown>(null);

  async function onFile(file: File | undefined) {
    setErr(null);
    setPreview(null);
    if (!file) return;
    doImport.reset();
    try { setPreview(await readEmployees(file)); } catch (e) { setErr(e); }
  }

  return (
    <Stack gap={3}>
      <h1 className="h3">{t('m.nav.invitations')}</h1>
      <Card body>
        <Form.Label className="fw-semibold">{t('m.import')}</Form.Label>
        <Form.Control type="file" accept=".xlsx" onChange={(e) => {
          // Reset the input so choosing the same (edited) file again triggers a new read.
          const input = e.target as HTMLInputElement;
          const file = input.files?.[0];
          input.value = '';
          void onFile(file);
        }} />
        {err != null && <Alert variant="danger" className="mt-2">{errorText(t, err)}</Alert>}
        {preview && (
          <div className="mt-3 d-flex align-items-center gap-3">
            <span>{t('m.importPreview', { count: preview.rows.length })}</span>
            <Button disabled={doImport.isPending || preview.rows.length === 0} onClick={() => doImport.mutate(preview.rows, { onSuccess: () => setPreview(null) })}>{t('m.importDo')}</Button>
          </div>
        )}
        {preview && preview.rejected.length > 0 && <Alert variant="warning" className="mt-2 mb-0">{t('m.importRejected', { rows: preview.rejected.join(', ') })}</Alert>}
        {doImport.error && <Alert variant="danger" className="mt-3 mb-0">{errorText(t, doImport.error)}</Alert>}
        {doImport.data && <Alert variant="success" className="mt-3 mb-0">{t('m.importDone', doImport.data)}</Alert>}
      </Card>
      <Card>
        <Table hover className="mb-0">
          <thead><tr><th>{t('m.name')}</th><th>{t('m.email')}</th><th>{t('m.status')}</th></tr></thead>
          <tbody>
            {list.data?.map((e) => (
              <tr key={e.email} className={e.active ? '' : 'text-body-tertiary'}>
                <td>{e.firstName} {e.lastName}</td>
                <td>{e.email}</td>
                <td>
                  {!e.active ? <Badge bg="secondary">{t('m.inactive')}</Badge>
                    : <Badge bg={STATUS_BADGE[e.status]} text={e.status === 'notStarted' ? 'dark' : undefined} className={e.status === 'notStarted' ? 'border' : undefined}>{t(`m.attStatus.${e.status}`)}</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </Stack>
  );
}
