import { useEffect, useState } from 'react';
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
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { useCustomerById } from '~/proxies/aries-proxy/customers';
import { useSetDeadlineReminder } from '~/proxies/aries-proxy/deadlines';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import {
  formatReminderContactLabel,
  getDefaultReminderContactId,
  reminderStatusLabels,
  todayDateInput,
} from './deadlineActionHelpers';

interface Props extends ModalProps {
  item: DashboardTimelineItem;
}

/** "Modifica dati promemoria" of the Delphi deadlines (TFExpirationReminderEditor): send request, date and contact. */
const DeadlineReminderModal = ({ item, closeModal }: Props) => {
  const snackbar = useSnackbar();
  const mutation = useSetDeadlineReminder();
  const customerQuery = useCustomerById(item.customerId ?? 0, { includes: 'contacts' });
  const contacts = customerQuery.data?.customers.at(0)?.contacts ?? [];
  const [sendRequested, setSendRequested] = useState(true);
  const [reminderDate, setReminderDate] = useState(todayDateInput());
  const [contactId, setContactId] = useState<number | ''>('');

  const defaultContactId = getDefaultReminderContactId(contacts);
  useEffect(() => {
    if (contactId === '' && defaultContactId != null) setContactId(defaultContactId);
  }, [contactId, defaultContactId]);

  const canSave = !!reminderDate && contactId !== '' && !mutation.isPending;

  const save = async () => {
    if (contactId === '') return;
    try {
      await mutation.mutateAsync({
        type: item.type,
        id: item.id,
        systemId: item.systemId ?? null,
        productCode: item.productCode ?? null,
        position: item.position ?? null,
        sendRequested,
        reminderDate,
        contactId,
      });
      snackbar.success(sendRequested ? 'Invio del promemoria richiesto' : 'Dati del promemoria salvati');
      closeModal();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il promemoria.'));
    }
  };

  return (
    <Dialog open onClose={() => closeModal()} maxWidth="xs" fullWidth>
      <DialogTitle>Promemoria al cliente</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <div>
            <Typography sx={{ fontWeight: 700 }} variant="body2">
              {item.title}
            </Typography>
            <Typography sx={{ color: 'text.secondary' }} variant="caption">
              {[item.customerName, item.systemDescription].filter(Boolean).join(' · ')}
              {item.reminderStatus ? ` · Promemoria: ${reminderStatusLabels[item.reminderStatus]}` : ''}
            </Typography>
          </div>

          <FormControlLabel
            control={<Checkbox checked={sendRequested} onChange={(_event, checked) => setSendRequested(checked)} />}
            label="Richiedi invio promemoria"
          />

          <TextField
            label="Data invio promemoria"
            type="date"
            value={reminderDate}
            onChange={(event) => setReminderDate(event.target.value)}
            required
            slotProps={{ inputLabel: { shrink: true } }}
          />

          {customerQuery.isLoading ? (
            <CircularProgress size={24} />
          ) : contacts.length > 0 ? (
            <TextField
              select
              label="Contatto"
              value={contactId}
              onChange={(event) => setContactId(Number(event.target.value))}
              required
            >
              {contacts.map((contact) => (
                <MenuItem key={contact.contactId} value={contact.contactId}>
                  {formatReminderContactLabel(contact)}
                </MenuItem>
              ))}
            </TextField>
          ) : (
            <Alert severity="warning">Il cliente non ha contatti a cui inviare il promemoria.</Alert>
          )}

          <Typography sx={{ color: 'text.secondary' }} variant="caption">
            Il promemoria viene inviato dal servizio Promemoria clienti alla data indicata. Il contatto scelto viene
            segnato come destinatario dei promemoria del cliente.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal()}>Annulla</Button>
        <Button variant="contained" onClick={() => void save()} disabled={!canSave}>
          Salva
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeadlineReminderModal;
