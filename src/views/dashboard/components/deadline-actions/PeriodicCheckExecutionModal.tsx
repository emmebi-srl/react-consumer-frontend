import { useState } from 'react';
import { format } from 'date-fns';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { useSetPeriodicCheckExecuted } from '~/proxies/aries-proxy/deadlines';
import { useReportsSearch } from '~/proxies/aries-proxy/reports';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';
import { todayDateInput } from './deadlineActionHelpers';

interface Props extends ModalProps {
  item: DashboardTimelineItem;
}

const NO_REPORT = '';

/** Periodic check done (Delphi "Monitoraggio controlli periodici"): date, report of the system and note. */
const PeriodicCheckExecutionModal = ({ item, closeModal }: Props) => {
  const snackbar = useSnackbar();
  const mutation = useSetPeriodicCheckExecuted();
  const reportsQuery = useReportsSearch({ systemId: item.systemId ?? undefined, pageSize: 30 });
  const reports = reportsQuery.data?.pages.flatMap((page) => page.reports) ?? [];
  const [executedOn, setExecutedOn] = useState(todayDateInput());
  const [reportKey, setReportKey] = useState(NO_REPORT);
  const [note, setNote] = useState('');

  const selectedReport = reports.find((report) => `${report.year}-${report.id}` === reportKey);

  const save = async () => {
    try {
      await mutation.mutateAsync({
        id: item.id,
        data: {
          executedOn,
          reportId: selectedReport?.id ?? null,
          reportYear: selectedReport?.year ?? null,
          note: note.trim() || null,
        },
      });
      snackbar.success('Controllo periodico segnato come eseguito');
      closeModal();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il controllo.'));
    }
  };

  return (
    <Dialog open onClose={() => closeModal()} maxWidth="xs" fullWidth>
      <DialogTitle>Controllo periodico eseguito</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Typography sx={{ color: 'text.secondary' }} variant="caption">
            {[item.customerName, item.systemDescription].filter(Boolean).join(' · ')}
          </Typography>
          <TextField
            label="Eseguito il"
            type="date"
            value={executedOn}
            onChange={(event) => setExecutedOn(event.target.value)}
            required
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            select
            label="Rapporto"
            value={reportKey}
            onChange={(event) => setReportKey(event.target.value)}
            helperText={reportsQuery.isLoading ? 'Carico i rapporti dell’impianto…' : 'Facoltativo'}
          >
            <MenuItem value={NO_REPORT}>
              <em>Nessun rapporto</em>
            </MenuItem>
            {reports.map((report) => (
              <MenuItem key={`${report.year}-${report.id}`} value={`${report.year}-${report.id}`}>
                {`${report.reportNumber || report.id}/${report.year} del ${format(
                  getDateByUnixtimestamp({ unixTimestamp: report.date }),
                  'dd/MM/yyyy',
                )}`}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Nota"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            multiline
            minRows={2}
            helperText="Se scritta, sostituisce la nota del mese"
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal()}>Annulla</Button>
        <Button variant="contained" onClick={() => void save()} disabled={!executedOn || mutation.isPending}>
          Salva
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PeriodicCheckExecutionModal;
