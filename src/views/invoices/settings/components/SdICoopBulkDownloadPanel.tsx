import { CloudDownload } from '@mui/icons-material';
import { Alert, Box, Button, Chip, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useStartSdICoopBulkDownload } from '~/proxies/aries-proxy/invoices';
import { SdICoopBulkDownload } from '~/types/aries-proxy/invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp, getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';

interface Props {
  download: SdICoopBulkDownload;
  /** Invoices edit permission: "Scarica ora". */
  canStart: boolean;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Daily bulk download of the received invoices with the Servizi massivi SDICoop of the Agenzia delle Entrate
 * (SdICoopService): signed requests, archives ready after some hours, the new invoices go among the received ones
 * to import, like those that arrive through SDICoop.
 */
const SdICoopBulkDownloadPanel = ({ download, canStart }: Props) => {
  const snackbar = useSnackbar();
  const startMutation = useStartSdICoopBulkDownload();

  const start = async () => {
    try {
      const result = await startMutation.mutateAsync(undefined);
      if (result.started)
        snackbar.success("Richiesta inviata all'Agenzia delle Entrate: le fatture arrivano tra qualche ora");
      else snackbar.warning(result.message || 'Scarico non avviato.');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Scarico non avviato.'));
    }
  };

  // lastAttemptAt is the start of the last run, lastSuccessAt the start of the last completed one.
  const failedLast =
    !download.running &&
    !!download.lastAttemptAt &&
    (!download.lastSuccessAt || download.lastAttemptAt > download.lastSuccessAt);

  return (
    <Stack spacing={1}>
      <Divider />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
          Scarico massivo fatture ricevute (Agenzia delle Entrate)
        </Typography>
        {download.running ? (
          <Chip size="small" color="info" label="In corso" icon={<CircularProgress size={12} color="inherit" />} />
        ) : null}
        {download.blocked ? <Chip size="small" color="error" label="Sospeso" /> : null}
        {download.enabled && canStart ? (
          <Button
            size="small"
            variant="outlined"
            startIcon={startMutation.isPending ? <CircularProgress size={14} /> : <CloudDownload />}
            disabled={download.running || startMutation.isPending}
            onClick={() => void start()}
          >
            Scarica ora
          </Button>
        ) : null}
      </Box>

      {!download.enabled ? (
        <Typography variant="body2" color="text.secondary">
          Non configurato: servono la firma remota automatica Aruba del legale rappresentante (sezione BulkDownload del
          servizio SDICoop) e l'abilitazione del canale SDICoop in Fatture e Corrispettivi, &quot;Censimento canali per
          forniture massive&quot;.
        </Typography>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary">
            Ogni giorno chiede all&apos;Agenzia delle Entrate le fatture ricevute degli ultimi 7 giorni (90 la prima
            volta) e quelle messe a disposizione; l&apos;Agenzia le prepara in qualche ora. Quelle non arrivate tramite
            SDICoop e non già registrate vanno tra le fatture fornitori da importare.
          </Typography>
          {download.running && download.phase ? (
            <Alert severity="info">
              {download.currentRunStartedAt
                ? `Scarico avviato il ${getStringDateTimeByUnixtimestamp(download.currentRunStartedAt)}. `
                : ''}
              {download.phase}
            </Alert>
          ) : null}
          {download.lastSuccessAt ? (
            <Typography variant="body2">
              Ultimo scarico completato: <strong>{getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}</strong>
              {download.lastFrom && download.lastTo
                ? ` (periodo ${getStringDateByUnixtimestamp(download.lastFrom)} - ${getStringDateByUnixtimestamp(download.lastTo)})`
                : ''}
            </Typography>
          ) : !download.lastAttemptAt ? (
            <Typography variant="body2">Nessuno scarico eseguito finora.</Typography>
          ) : null}
          {download.lastSuccessAt ? (
            <Typography variant="body2">
              {plural(download.lastListed, 'fattura negli archivi', 'fatture negli archivi')},{' '}
              <strong>{plural(download.lastImported, 'nuova', 'nuove')}</strong>,{' '}
              {plural(download.lastSkipped, 'già presente', 'già presenti')}
              {download.lastFailed ? `, ${plural(download.lastFailed, 'non importata', 'non importate')}` : ''}
            </Typography>
          ) : null}
          {download.lastError ? (
            <Alert severity={failedLast || download.blocked ? 'error' : 'warning'}>
              {failedLast && download.lastAttemptAt
                ? `Scarico del ${getStringDateTimeByUnixtimestamp(download.lastAttemptAt)} non riuscito: `
                : ''}
              {download.lastError}
            </Alert>
          ) : null}
        </>
      )}
    </Stack>
  );
};

export default SdICoopBulkDownloadPanel;
