import { ChangeEvent, MouseEvent, useRef, useState } from 'react';
import { AttachFile, Edit, MoreVert, PictureAsPdf } from '@mui/icons-material';
import { Button, CircularProgress, Divider, Menu, MenuItem, Stack } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import EmailComposeModal from '~/components/Modals/EmailComposeModal';
import PdfPreviewModal from '~/components/Modals/PdfPreviewModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getReceivedDdtPdf } from '~/proxies/aries-proxy/api/received-ddts';
import {
  useDeleteReceivedDdt,
  useDeleteReceivedDdtPdf,
  useSetReceivedDdtClosed,
  useUploadReceivedDdtPdf,
} from '~/proxies/aries-proxy/received-ddts';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { ReceivedDdt } from '~/types/aries-proxy/received-ddts';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { receivedDdtLabel, receivedDdtLink } from '../receivedDdtHelpers';

interface Props {
  ddt: ReceivedDdt;
  /** Link to the editor, for the aside. */
  showEdit?: boolean;
  /** The editor has unsaved changes: a reload would lose them. */
  disabled?: boolean;
  onDeleted: () => void;
}

/** Commands of the Delphi list, with the PDF chosen from a file in place of the scanner. */
const ReceivedDdtActions: React.FC<Props> = ({ ddt, showEdit, disabled, onDeleted }) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.ReceivedDdts);
  const uploadMutation = useUploadReceivedDdtPdf();
  const removePdfMutation = useDeleteReceivedDdtPdf();
  const closedMutation = useSetReceivedDdtClosed();
  const deleteMutation = useDeleteReceivedDdt();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { year, id } = ddt;
  const label = receivedDdtLabel(ddt);
  const busy =
    loadingPdf ||
    uploadMutation.isPending ||
    removePdfMutation.isPending ||
    closedMutation.isPending ||
    deleteMutation.isPending;

  const confirm = async (title: string, text: string, alertText?: string) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: { title, text, alertText, alertSeverity: 'warning' },
    });
    return answer.action === 'YES';
  };

  const loadPdf = async () => {
    setLoadingPdf(true);
    try {
      return new Blob([(await getReceivedDdtPdf(year, id)).data], { type: 'application/pdf' });
    } catch {
      snackbar.error('Il PDF del DDT non si trova: allegalo di nuovo.');
      return null;
    } finally {
      setLoadingPdf(false);
    }
  };

  const showPdf = async () => {
    const pdf = await loadPdf();
    if (pdf) modal.showModal({ component: PdfPreviewModal, props: { pdf, title: label } });
  };

  // "Invia" of the Delphi list: PDF attached, subject "Invio DDT n°<internal number> <date>".
  const sendEmail = async () => {
    const pdf = await loadPdf();
    if (!pdf) return;
    const date = getStringDateByUnixtimestamp(ddt.documentDate);
    modal.showModal({
      component: EmailComposeModal,
      props: {
        initialTo: '',
        initialSubject: `Invio DDT n°${id} ${date}`,
        initialFiles: [new File([pdf], `DDT ${id} ${year}.pdf`, { type: 'application/pdf' })],
      },
    });
  };

  const uploadPdf = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (ddt.hasPdf && !(await confirm('Sostituisci PDF', 'Il DDT ha già un PDF: sostituirlo?'))) return;
    try {
      await uploadMutation.mutateAsync({ year, id, file });
      snackbar.success('PDF allegato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile allegare il PDF.'));
    }
  };

  const removePdf = async () => {
    if (!(await confirm('Rimuovi PDF', `Eliminare il PDF allegato al ${label}?`))) return;
    try {
      await removePdfMutation.mutateAsync({ year, id });
      snackbar.success('PDF rimosso');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile rimuovere il PDF.'));
    }
  };

  const setClosed = async (closed: boolean) => {
    if (
      closed &&
      !(await confirm('Chiudi DDT', `Chiudere il ${label}? Non sarà più tra quelli da fatturare. Potrai riaprirlo.`))
    )
      return;
    try {
      await closedMutation.mutateAsync({ year, id, closed });
      snackbar.success(closed ? 'DDT chiuso' : 'DDT riaperto');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile cambiare lo stato del DDT.'));
    }
  };

  const remove = async () => {
    const confirmed = await confirm(
      'Elimina DDT',
      `Eliminare il ${label} (interno ${id}/${year})?`,
      'La merce delle righe viene tolta dai movimenti di magazzino; gli ordini e i DDT collegati tornano aperti.',
    );
    if (!confirmed) return;
    try {
      await deleteMutation.mutateAsync({ year, id });
      snackbar.success('DDT eliminato');
      onDeleted();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il DDT.'));
    }
  };

  const run = (action: () => unknown) => () => {
    setMenuAnchor(null);
    void action();
  };

  const canViewPdf = ddt.hasPdf && !!permission?.canPrint;

  return (
    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
      {showEdit ? (
        <Button component={RouterLink} to={receivedDdtLink(ddt)} variant="contained" startIcon={<Edit />}>
          {permission?.canEdit ? 'Modifica' : 'Apri'}
        </Button>
      ) : null}
      {canViewPdf ? (
        <Button
          variant="outlined"
          startIcon={loadingPdf ? <CircularProgress size={16} /> : <PictureAsPdf />}
          disabled={busy}
          onClick={() => void showPdf()}
        >
          PDF
        </Button>
      ) : null}
      {!ddt.hasPdf && permission?.canEdit ? (
        <Button
          variant="outlined"
          startIcon={uploadMutation.isPending ? <CircularProgress size={16} /> : <AttachFile />}
          disabled={disabled || busy}
          onClick={() => fileInput.current?.click()}
        >
          Allega PDF
        </Button>
      ) : null}
      {canViewPdf || permission?.canEdit || permission?.canDelete ? (
        <Button
          startIcon={<MoreVert />}
          disabled={disabled || busy}
          onClick={(event: MouseEvent<HTMLElement>) => setMenuAnchor(event.currentTarget)}
        >
          Altro
        </Button>
      ) : null}
      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
        {canViewPdf ? <MenuItem onClick={run(sendEmail)}>Invia per email</MenuItem> : null}
        {ddt.hasPdf && permission?.canEdit ? (
          <MenuItem onClick={run(() => fileInput.current?.click())}>Sostituisci PDF</MenuItem>
        ) : null}
        {ddt.hasPdf && permission?.canEdit ? <MenuItem onClick={run(removePdf)}>Rimuovi PDF</MenuItem> : null}
        {ddt.status === 'to_invoice' && permission?.canEdit ? (
          <MenuItem onClick={run(() => setClosed(true))}>Chiudi DDT</MenuItem>
        ) : null}
        {ddt.status === 'closed' && permission?.canEdit ? (
          <MenuItem onClick={run(() => setClosed(false))}>Riapri DDT</MenuItem>
        ) : null}
        {permission?.canDelete ? <Divider /> : null}
        {permission?.canDelete ? (
          <MenuItem onClick={run(remove)} disabled={ddt.status === 'invoiced'} sx={{ color: 'error.main' }}>
            {ddt.status === 'invoiced' ? 'Elimina (DDT in fattura)' : 'Elimina'}
          </MenuItem>
        ) : null}
      </Menu>
      <input ref={fileInput} type="file" accept="application/pdf" hidden onChange={(event) => void uploadPdf(event)} />
    </Stack>
  );
};

export default ReceivedDdtActions;
