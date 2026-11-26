import { useState } from 'react';
import { Alert, Badge, Button, Card, Form, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useEmployees, useImportEmployees } from '../../api/hooks';
import { readEmployees, type EmployeeIn } from '../../lib/xlsx';

export function Employees() {
  const { t } = useTranslation();
  const list = useEmployees();
  const doImport = useImportEmployees();
  const [preview, setPreview] = useState<EmployeeIn[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    setErr(null);
    setPreview(null);
    if (!file) return;
    try { setPreview(await readEmployees(file)); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <Stack gap={3}>
      <h1 className="h3">{t('m.nav.employees')}</h1>
      <Card body>
        <Form.Label className="fw-semibold">{t('m.import')}</Form.Label>
        <Form.Control type="file" accept=".xlsx" onChange={(e) => void onFile((e.target as HTMLInputElement).files?.[0])} />
        <Form.Text>{t('m.importHint')}</Form.Text>
        {err && <Alert variant="danger" className="mt-2">{err}</Alert>}
        {preview && (
          <div className="mt-3 d-flex align-items-center gap-3">
            <span>{t('m.importPreview', { count: preview.length })}</span>
            <Button disabled={doImport.isPending} onClick={() => doImport.mutate(preview, { onSuccess: () => setPreview(null) })}>{t('m.importDo')}</Button>
          </div>
        )}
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
                    : e.registered ? <Badge bg="success">{t('m.regDone')}</Badge> : <Badge bg="warning">{t('m.regOpen')}</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </Stack>
  );
}
