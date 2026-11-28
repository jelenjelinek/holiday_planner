import { useState } from 'react';
import { Alert, Badge, Button, Card, Form, Modal, Stack, Table } from 'react-bootstrap';
import { useTranslation } from 'react-i18next';
import { useClearEmployees, useEmployees, useImportEmployees } from '../../api/hooks';
import { errorText } from '../../lib/errors';
import { readEmployees, type EmployeeFile } from '../../lib/xlsx';

/** The three invitation statuses (see inviteStatus), the same as the Overview counts. */
const STATUS_BADGE = { invited: 'light', going: 'success', notGoing: 'secondary' } as const;

export function Employees() {
  const { t } = useTranslation();
  const list = useEmployees();
  const doImport = useImportEmployees();
  const clear = useClearEmployees();
  const [confirmClear, setConfirmClear] = useState(false);
  const count = list.data?.length ?? 0;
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
        {/* The file box is as wide as the sentence above it; a small Clear button sits right after it. */}
        <div className="invite-upload">
          <Form.Label className="fw-semibold" htmlFor="invite-file">{t('m.import')}</Form.Label>
          <Form.Control id="invite-file" type="file" accept=".xlsx" onChange={(e) => {
            // Reset the input so choosing the same (edited) file again triggers a new read.
            const input = e.target as HTMLInputElement;
            const file = input.files?.[0];
            input.value = '';
            void onFile(file);
          }} />
          <Button size="sm" variant="outline-danger" className="invite-clear" disabled={count === 0 || clear.isPending} onClick={() => setConfirmClear(true)}>{t('m.clearList')}</Button>
        </div>
        {clear.data && <Alert variant="success" className="mt-3 mb-0" dismissible onClose={() => clear.reset()}>{t('m.clearDone', { count: clear.data.removed })}</Alert>}
        {clear.error && <Alert variant="danger" className="mt-3 mb-0">{errorText(t, clear.error)}</Alert>}
        <Modal show={confirmClear} onHide={() => setConfirmClear(false)} centered>
          <Modal.Header closeButton><Modal.Title as="h2" className="h5">{t('m.clearTitle')}</Modal.Title></Modal.Header>
          <Modal.Body>{t('m.clearBody', { count })}</Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setConfirmClear(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => { setConfirmClear(false); doImport.reset(); setPreview(null); clear.mutate(); }}>{t('m.clearList')}</Button>
          </Modal.Footer>
        </Modal>
        {err != null && <Alert variant="danger" className="mt-2">{errorText(t, err)}</Alert>}
        {preview && (
          <div className="mt-3 d-flex align-items-center gap-3">
            <span>{t('m.importPreview', { count: preview.rows.length })}</span>
            <Button disabled={doImport.isPending || preview.rows.length === 0} onClick={() => doImport.mutate(preview.rows, { onSuccess: () => setPreview(null) })}>{t('m.importDo')}</Button>
          </div>
        )}
        {preview && preview.rejected.length > 0 && <Alert variant="warning" className="mt-2 mb-0">{t('m.importRejected', { count: preview.rejected.length, rows: preview.rejected.join(', ') })}</Alert>}
        {doImport.error && <Alert variant="danger" className="mt-3 mb-0">{errorText(t, doImport.error)}</Alert>}
        {doImport.data && <Alert variant="success" className="mt-3 mb-0">{t('m.importDone', doImport.data)}</Alert>}
      </Card>
      <Card>
        {/* The admin source: the nickname (what the app shows everywhere, from the file) in bold, then the name; the email. */}
        <Table hover className="mb-0 mgr-table">
          <thead><tr><th>{t('m.name')}</th><th>{t('m.email')}</th><th>{t('m.status')}</th></tr></thead>
          <tbody>
            {list.data?.map((e) => (
              <tr key={e.email} className={e.active ? '' : 'text-body-tertiary'}>
                <td className="mgr-name">
                  {e.nickname && <span className="fw-semibold me-2">{e.nickname}</span>}{e.firstName} {e.lastName}
                  {!e.onList && <Badge bg="light" text="dark" className="border ms-2 fw-normal">{t('m.notOnList')}</Badge>}
                </td>
                <td>{e.email}</td>
                <td>
                  {!e.active ? <Badge bg="secondary">{t('m.inactive')}</Badge>
                    : <Badge bg={STATUS_BADGE[e.status]} text={e.status === 'invited' ? 'dark' : undefined} className={e.status === 'invited' ? 'border' : undefined}>{t(`m.inviteStatus.${e.status}`)}</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </Stack>
  );
}

