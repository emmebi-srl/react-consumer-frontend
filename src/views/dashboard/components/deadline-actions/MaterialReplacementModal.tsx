import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { useReplaceMaterials } from '~/proxies/aries-proxy/deadlines';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { addMonthsToDateInput, todayDateInput } from './deadlineActionHelpers';

interface Props extends ModalProps {
  item: DashboardTimelineItem;
}

/** Materials replaced with identical new ones (Delphi SOSTITUISCI): the old ones are dismissed. */
const MaterialReplacementModal = ({ item, closeModal }: Props) => {
  const snackbar = useSnackbar();
  const mutation = useReplaceMaterials();
  const [replacedOn, setReplacedOn] = useState(todayDateInput());
  const [expirationDate, setExpirationDate] = useState(addMonthsToDateInput(todayDateInput(), item.expirationMonths));
  const [isExpirationEdited, setIsExpirationEdited] = useState(false);
  const quantity = item.quantity ?? 1;
  const isExpirationValid = !expirationDate || expirationDate > replacedOn;

  const changeReplacedOn = (value: string) => {
    setReplacedOn(value);
    if (!isExpirationEdited) setExpirationDate(addMonthsToDateInput(value, item.expirationMonths));
  };

  const save = async () => {
    if (!item.systemId || !item.productCode || item.position == null) return;
    try {
      const result = await mutation.mutateAsync({
        systemId: item.systemId,
        productCode: item.productCode,
        position: item.position,
        replacedOn,
        expirationDate: expirationDate || null,
      });
      snackbar.success(
        result.replacedCount === 1 ? 'Materiale sostituito' : `${result.replacedCount} materiali sostituiti`,
      );
      closeModal();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile sostituire il materiale.'));
    }
  };

  return (
    <Dialog open onClose={() => closeModal()} maxWidth="xs" fullWidth>
      <DialogTitle>Materiale sostituito</DialogTitle>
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
          <Alert severity="info">
            {quantity > 1
              ? `Vengono dismessi i ${quantity} materiali con questa scadenza e ne vengono creati altrettanti identici, con indirizzi, porte e password.`
              : 'Il materiale viene dismesso e ne viene creato uno identico, con indirizzi, porte e password.'}
          </Alert>
          <TextField
            label="Sostituito il"
            type="date"
            value={replacedOn}
            onChange={(event) => changeReplacedOn(event.target.value)}
            required
            helperText="Diventa la data di installazione dei nuovi materiali"
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Nuova scadenza"
            type="date"
            value={expirationDate}
            onChange={(event) => {
              setIsExpirationEdited(true);
              setExpirationDate(event.target.value);
            }}
            error={!isExpirationValid}
            helperText={
              !isExpirationValid
                ? 'Deve essere successiva alla data di sostituzione'
                : item.expirationMonths
                  ? `Proposta dai ${item.expirationMonths} mesi di validità dell’articolo`
                  : 'Vuota: i nuovi materiali non avranno scadenza'
            }
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal()}>Annulla</Button>
        <Button
          variant="contained"
          onClick={() => void save()}
          disabled={!replacedOn || !isExpirationValid || mutation.isPending}
        >
          Sostituisci
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MaterialReplacementModal;
