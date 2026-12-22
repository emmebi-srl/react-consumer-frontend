import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { useRenewSim } from '~/proxies/aries-proxy/deadlines';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { addMonthsToDateInput, todayDateInput } from './deadlineActionHelpers';

interface Props extends ModalProps {
  item: DashboardTimelineItem;
}

/** Top-up of a SIM of a system (Delphi "Inserimento Ricariche"): the SIM moves to the new expiration. */
const SimRenewalModal = ({ item, closeModal }: Props) => {
  const snackbar = useSnackbar();
  const mutation = useRenewSim();
  const [renewedOn, setRenewedOn] = useState(todayDateInput());
  const [amount, setAmount] = useState(item.renewalAmount != null ? String(item.renewalAmount) : '');
  const [expirationDate, setExpirationDate] = useState(addMonthsToDateInput(todayDateInput(), item.monthDuration));
  const [isExpirationEdited, setIsExpirationEdited] = useState(false);
  const [notes, setNotes] = useState('');

  const amountValue = Number(amount.replace(',', '.'));
  const isAmountValid = amount.trim() !== '' && Number.isFinite(amountValue) && amountValue >= 0;
  const isExpirationValid = !!expirationDate && expirationDate > renewedOn;

  const changeRenewedOn = (value: string) => {
    setRenewedOn(value);
    if (!isExpirationEdited) setExpirationDate(addMonthsToDateInput(value, item.monthDuration));
  };

  const save = async () => {
    try {
      await mutation.mutateAsync({
        id: item.id,
        data: { renewedOn, amount: amountValue, expirationDate, notes: notes.trim() || null },
      });
      snackbar.success('Rinnovo della SIM registrato');
      closeModal();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile registrare il rinnovo.'));
    }
  };

  return (
    <Dialog open onClose={() => closeModal()} maxWidth="xs" fullWidth>
      <DialogTitle>Rinnovo SIM</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <div>
            <Typography sx={{ fontWeight: 700 }} variant="body2">
              {item.title}
            </Typography>
            <Typography sx={{ color: 'text.secondary' }} variant="caption">
              {[item.customerName, item.systemDescription].filter(Boolean).join(' · ')}
            </Typography>
          </div>
          <TextField
            label="Data rinnovo"
            type="date"
            value={renewedOn}
            onChange={(event) => changeRenewedOn(event.target.value)}
            required
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Importo"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
            error={amount !== '' && !isAmountValid}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField
            label="Nuova scadenza"
            type="date"
            value={expirationDate}
            onChange={(event) => {
              setIsExpirationEdited(true);
              setExpirationDate(event.target.value);
            }}
            required
            error={!!expirationDate && !isExpirationValid}
            helperText={
              expirationDate && !isExpirationValid
                ? 'Deve essere successiva alla data del rinnovo'
                : item.monthDuration
                  ? `Proposta dalla durata di ${item.monthDuration} mesi della SIM`
                  : undefined
            }
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Note"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            multiline
            minRows={2}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal()}>Annulla</Button>
        <Button
          variant="contained"
          onClick={() => void save()}
          disabled={!renewedOn || !isAmountValid || !isExpirationValid || mutation.isPending}
        >
          Registra
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SimRenewalModal;
