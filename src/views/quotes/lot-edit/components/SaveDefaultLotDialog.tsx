import { useState } from 'react';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useQuoteDefaultLots, useSaveQuoteDefaultLot } from '~/proxies/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { LotEditorState, toItemRequest } from '../lotEditorState';

interface Props {
  state: LotEditorState;
  onClose: () => void;
}

/** "Salva come lotto predefinito": the rows and exclusions on screen, under a new or an existing name. */
const SaveDefaultLotDialog: React.FC<Props> = ({ state, onClose }) => {
  const snackbar = useSnackbar();
  const lotsQuery = useQuoteDefaultLots();
  const saveLot = useSaveQuoteDefaultLot();
  const [name, setName] = useState(state.header.lotName.trim());

  const trimmed = name.trim();
  const existing = (lotsQuery.data ?? []).find((lot) => lot.name.trim().toLowerCase() === trimmed.toLowerCase());

  const save = async () => {
    try {
      await saveLot.mutateAsync({
        name: existing?.name ?? trimmed,
        exclusionIds: state.header.exclusionIds,
        items: state.rows.map(toItemRequest),
      });
      snackbar.success(`Lotto predefinito «${trimmed}» ${existing ? 'aggiornato' : 'creato'}`);
      onClose();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il lotto predefinito.'));
    }
  };

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saveLot.isPending ? undefined : onClose}>
      <DialogTitle>Salva come lotto predefinito</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            freeSolo
            options={[...new Set((lotsQuery.data ?? []).map((lot) => lot.name))]}
            inputValue={name}
            onInputChange={(_, value, reason) => {
              // The initial reset of MUI would clear the proposed name.
              if (reason !== 'reset') setName(value);
            }}
            renderInput={(params) => <TextField {...params} autoFocus size="small" label="Nome del lotto" required />}
          />
          {lotsQuery.isError ? (
            <Alert severity="error">Non è stato possibile leggere i lotti predefiniti esistenti.</Alert>
          ) : existing ? (
            <Alert severity="warning">
              Esiste già, con {existing.rowCount} righe{existing.locked ? ', ed è segnato come bloccato' : ''}: le sue
              righe saranno sostituite con le {state.rows.length} di questo lotto.
            </Alert>
          ) : (
            <Alert severity="info">
              Vengono salvate {state.rows.length} righe e le esclusioni. Quando lo userai, i prezzi degli articoli
              saranno quelli del momento.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saveLot.isPending}>
          Annulla
        </Button>
        <Button
          variant="contained"
          color={existing ? 'warning' : 'primary'}
          disabled={!trimmed || !lotsQuery.isSuccess || saveLot.isPending}
          onClick={() => void save()}
        >
          {existing ? 'Sostituisci' : 'Salva'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SaveDefaultLotDialog;
