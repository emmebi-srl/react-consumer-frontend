import { useState } from 'react';
import { Close, PictureAsPdf } from '@mui/icons-material';
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import EmailComposeModal from '~/components/Modals/EmailComposeModal';
import PdfPreviewModal from '~/components/Modals/PdfPreviewModal';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps, useModal } from '~/modals/Modal';
import { printInvoiceReminder } from '~/proxies/aries-proxy/api/invoice-installments';
import {
  useInvoiceInstallments,
  useInvoicePaymentChannels,
  useRecordInvoiceReminder,
} from '~/proxies/aries-proxy/invoice-installments';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { InvoiceInstallmentKey, MAIL_CHANNEL_ID } from '~/types/aries-proxy/invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { loadStatementRecipients } from '~/views/customers/components/useCustomerInvoicesStatement';
import { todayInputDate, toEuro, toInstallmentId, toInstallmentKey } from '../installmentHelpers';

interface Props extends ModalProps {
  customerId: number;
  customerName: string;
  /** Selected together with the overdue installments of the customer. */
  initialKey?: InvoiceInstallmentKey;
}

const SUBJECT = 'SOLLECITO DI PAGAMENTO';
const BODY = 'Gentile cliente,\n\nIn allegato il sollecito di pagamento relativo alle fatture ancora aperte.';

/**
 * Reminder of the open installments of a customer, like TFPaymentUnsolved: PDF letter (the text depends on the reminders
 * already sent), email, and the record of the reminder. The preview alone records nothing.
 */
const InvoiceReminderModal = ({ closeModal, customerId, customerName, initialKey }: Props) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.Invoices);
  const { permission: emailPermission } = useModulePermission(AriesModule.Emails);
  const query = useInvoiceInstallments({ customerId, state: 'open' });
  const channels = useInvoicePaymentChannels().data ?? [];
  const recordMutation = useRecordInvoiceReminder();
  /** Null until the user changes the proposed selection. */
  const [selection, setSelection] = useState<string[] | null>(null);
  const [includeCommunications, setIncludeCommunications] = useState(false);
  const [channelId, setChannelId] = useState<number | ''>('');
  const [date, setDate] = useState(todayInputDate);
  const [printing, setPrinting] = useState(false);

  const installments = query.data ?? [];
  const initialId = initialKey ? toInstallmentId(initialKey) : null;
  const selected =
    selection ??
    installments
      .filter((installment) => installment.isOverdue || toInstallmentId(installment) === initialId)
      .map(toInstallmentId);
  const chosen = installments.filter((installment) => selected.includes(toInstallmentId(installment)));
  const request = { installments: chosen.map(toInstallmentKey), includeCommunications };
  const busy = printing || recordMutation.isPending;
  const close = () => {
    if (!busy) closeModal();
  };

  const record = async (recordChannelId: number, recordDate: string) => {
    try {
      await recordMutation.mutateAsync({
        ...request,
        channelId: recordChannelId,
        date: recordDate,
        archivePdf: true,
      });
      snackbar.success('Sollecito registrato');
      closeModal();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile registrare il sollecito.'));
    }
  };

  const preview = async () => {
    setPrinting(true);
    let pdf: Blob;
    try {
      pdf = new Blob([(await printInvoiceReminder(request)).data], { type: 'application/pdf' });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare il sollecito.'));
      return;
    } finally {
      setPrinting(false);
    }
    const canSend = !!emailPermission?.canInsert && !!permission?.canEdit;
    const answer = await modal.showModal({
      component: PdfPreviewModal,
      props: { pdf, title: `Sollecito - ${customerName}`, sendLabel: canSend ? 'Invia via email' : undefined },
    });
    if (answer.action !== 'SEND') return;

    const recipients = await loadStatementRecipients(customerId);
    if (recipients.isFallback)
      snackbar.warning('Il cliente non ha un contatto di fatturazione: è proposto il contatto principale.');
    const email = await modal.showModal({
      component: EmailComposeModal,
      props: {
        initialTo: recipients.to,
        initialSubject: SUBJECT,
        initialBody: BODY,
        initialFiles: [new File([pdf], 'Sollecito di pagamento.pdf', { type: 'application/pdf' })],
      },
    });
    if (email.action === 'SENT') await record(MAIL_CHANNEL_ID, todayInputDate());
  };

  return (
    <Dialog open onClose={close} fullWidth maxWidth="md">
      <DialogTitle sx={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
        Sollecito - {customerName}
        <IconButton onClick={close} size="small" aria-label="Chiudi">
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {query.isLoading ? <CircularProgress /> : null}
          {query.isError ? <Alert severity="error">Non sono riuscito a caricare le rate aperte.</Alert> : null}
          {query.isSuccess && !installments.length ? (
            <Alert severity="info">Il cliente non ha rate aperte.</Alert>
          ) : null}
          {installments.length ? (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox" />
                  <TableCell>Fattura</TableCell>
                  <TableCell>Scadenza</TableCell>
                  <TableCell align="right">Solleciti</TableCell>
                  <TableCell align="right">Residuo</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {installments.map((installment) => {
                  const id = toInstallmentId(installment);
                  const checked = selected.includes(id);
                  return (
                    <TableRow
                      key={id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={() => setSelection(checked ? selected.filter((item) => item !== id) : [...selected, id])}
                    >
                      <TableCell padding="checkbox">
                        <Checkbox size="small" checked={checked} />
                      </TableCell>
                      <TableCell>
                        {installment.invoiceId}/{installment.invoiceYear} del{' '}
                        {getStringDateByUnixtimestamp(installment.invoiceDate)}
                      </TableCell>
                      <TableCell sx={{ color: installment.isOverdue ? 'error.main' : undefined }}>
                        {getStringDateByUnixtimestamp(installment.dueDate)}
                      </TableCell>
                      <TableCell align="right">{installment.remindersCount}</TableCell>
                      <TableCell align="right">{toEuro(installment.remainingAmount)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : null}
          <Typography variant="subtitle2" sx={{ textAlign: 'right' }}>
            Totale {toEuro(chosen.reduce((total, installment) => total + installment.remainingAmount, 0))}
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                checked={includeCommunications}
                onChange={(event) => setIncludeCommunications(event.target.checked)}
              />
            }
            label="Riporta le comunicazioni nel sollecito"
          />
          {permission?.canEdit ? (
            <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Già fatto in altro modo?
              </Typography>
              <TextField
                size="small"
                type="date"
                label="Data"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                select
                size="small"
                label="Tramite"
                value={channelId}
                onChange={(event) => setChannelId(Number(event.target.value))}
                sx={{ minWidth: 150 }}
              >
                {channels.map((channel) => (
                  <MenuItem key={channel.id} value={channel.id}>
                    {channel.name}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                disabled={busy || !chosen.length || !channelId || !date}
                onClick={() => void record(Number(channelId), date)}
              >
                Registra senza email
              </Button>
            </Stack>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Chiudi</Button>
        {permission?.canPrint ? (
          <Button
            variant="contained"
            startIcon={printing ? <CircularProgress size={16} /> : <PictureAsPdf />}
            disabled={busy || !chosen.length}
            onClick={() => void preview()}
          >
            Anteprima e invio
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
};

export default InvoiceReminderModal;
