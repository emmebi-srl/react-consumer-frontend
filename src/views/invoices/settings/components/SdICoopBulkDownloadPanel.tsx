import { useState } from 'react';
import { Draw } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ManualSignatureModal from '~/components/Modals/ManualSignatureModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import {
  useCancelSdICoopBulkDownload,
  useSdICoopBulkDownloadFileToSign,
  useSendSignedSdICoopBulkDownload,
} from '~/proxies/aries-proxy/invoices';
import { SdICoopBulkDownload, SdICoopBulkDownloadQuery } from '~/types/aries-proxy/invoices';
import { getStringDateByUnixtimestamp, getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';

interface Props {
  download: SdICoopBulkDownload;
  /** Invoices edit permission: "Richiedi scarico". */
  canStart: boolean;
}

const MAX_DAYS = 90;

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Saves the request to sign (base64) as a file on the user's computer. */
const saveBase64File = (fileName: string, contentBase64: string) => {
  const bytes = Uint8Array.from(atob(contentBase64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Bulk download of the received invoices with the Servizi massivi SDICoop of the Agenzia delle Entrate, on request:
 * the request is signed by hand by the legal representative (ManualSignatureModal), then the AdE prepares the
 * archives in some hours and the new invoices go among the received ones to import. For gaps and old periods:
 * the daily download is the one of Fatture e Corrispettivi.
 */
const SdICoopBulkDownloadPanel = ({ download, canStart }: Props) => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const fileToSignMutation = useSdICoopBulkDownloadFileToSign();
  const sendSignedMutation = useSendSignedSdICoopBulkDownload();
  const cancelMutation = useCancelSdICoopBulkDownload();
  const [query, setQuery] = useState<SdICoopBulkDownloadQuery>('received');
  const [days, setDays] = useState<string>('');

  const proposedDays = query === 'received' ? download.proposedDays : undefined;
  const parsedDays = days.trim() ? Number(days) : undefined;
  const daysValid =
    parsedDays === undefined || (Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= MAX_DAYS);

  const request = async () => {
    const result = await modal.showModal({
      component: ManualSignatureModal,
      props: {
        title: "Richiesta di scarico massivo all'Agenzia delle Entrate",
        notice: (
          <Alert severity="info">
            La richiesta va firmata con firma qualificata (CAdES, file .p7m) dal legale rappresentante dell&apos;azienda
            o da un intermediario delegato. Il file da firmare vale 24 ore.
          </Alert>
        ),
        uploadLabel: "Carica e invia all'Agenzia",
        download: async () => {
          const file = await fileToSignMutation.mutateAsync({ query, days: parsedDays });
          saveBase64File(file.fileName, file.contentBase64);
          return file.fileName;
        },
        upload: async (file: File) => {
          const sent = await sendSignedMutation.mutateAsync(file);
          snackbar.success(
            sent.message || "Richiesta inviata all'Agenzia delle Entrate: le fatture arrivano tra qualche ora",
          );
        },
      },
    });
    // Closed without sending (SIGNED after the upload): the prepared request is dropped (it expires after 24 hours anyway).
    if (result.action === 'CLOSE') {
      try {
        await cancelMutation.mutateAsync();
      } catch {
        // Not important: the service drops it after 24 hours.
      }
    }
  };

  const busy = download.running || fileToSignMutation.isPending || sendSignedMutation.isPending;
  const failedLast =
    !download.running &&
    !!download.lastAttemptAt &&
    (!download.lastSuccessAt || download.lastAttemptAt > download.lastSuccessAt);

  return (
    <Stack spacing={1}>
      <Divider />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
          Scarico massivo su richiesta (Servizi massivi Agenzia delle Entrate)
        </Typography>
        {download.running ? (
          <Chip size="small" color="info" label="In corso" icon={<CircularProgress size={12} color="inherit" />} />
        ) : null}
      </Box>

      {!download.enabled ? (
        <Typography variant="body2" color="text.secondary">
          Non configurato sul servizio SDICoop (sezione BulkDownload). Serve anche l&apos;abilitazione del canale
          SDICoop in Fatture e Corrispettivi, &quot;Censimento canali per forniture massive&quot;.
        </Typography>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary">
            Per recuperare un periodo (fino a 90 giorni): si scarica la richiesta, la si firma con il proprio programma
            di firma e la si carica; l&apos;Agenzia prepara le fatture in qualche ora. Quelle non arrivate tramite
            SDICoop e non già registrate vanno tra le fatture fornitori da importare.
          </Typography>
          {canStart && !download.running ? (
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, flexWrap: 'wrap' }}>
              <TextField
                select
                size="small"
                label="Fatture"
                value={query}
                onChange={(event) => setQuery(event.target.value as SdICoopBulkDownloadQuery)}
                sx={{ minWidth: 240 }}
              >
                <MenuItem value="received">Ricevute (per data di ricezione)</MenuItem>
                <MenuItem value="made-available">Messe a disposizione (per data di emissione)</MenuItem>
              </TextField>
              <TextField
                size="small"
                label="Giorni"
                value={days}
                onChange={(event) => setDays(event.target.value.replace(/[^0-9]/g, ''))}
                placeholder={proposedDays ? String(proposedDays) : query === 'made-available' ? '30' : undefined}
                error={!daysValid}
                helperText={!daysValid ? `Da 1 a ${MAX_DAYS}` : 'Fino a oggi'}
                sx={{ width: 110 }}
              />
              <Button
                variant="outlined"
                startIcon={busy ? <CircularProgress size={14} /> : <Draw />}
                disabled={busy || !daysValid}
                onClick={() => void request()}
                sx={{ mt: 0.25 }}
              >
                Richiedi scarico
              </Button>
            </Box>
          ) : null}
          {download.awaitingSignature && download.pendingFrom && download.pendingTo ? (
            <Alert severity="info">
              Richiesta dal {getStringDateByUnixtimestamp(download.pendingFrom)} al{' '}
              {getStringDateByUnixtimestamp(download.pendingTo)} in attesa del file firmato.
            </Alert>
          ) : null}
          {download.running && download.phase ? (
            <Alert severity="info">
              {download.currentRunStartedAt
                ? `Richiesta inviata il ${getStringDateTimeByUnixtimestamp(download.currentRunStartedAt)}. `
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
              {', '}
              {plural(download.lastListed, 'fattura negli archivi', 'fatture negli archivi')},{' '}
              <strong>{plural(download.lastImported, 'nuova', 'nuove')}</strong>,{' '}
              {plural(download.lastSkipped, 'già presente', 'già presenti')}
              {download.lastFailed ? `, ${plural(download.lastFailed, 'non importata', 'non importate')}` : ''}
            </Typography>
          ) : null}
          {download.lastError ? (
            <Alert severity={failedLast ? 'error' : 'warning'}>
              {failedLast && download.lastAttemptAt
                ? `Richiesta del ${getStringDateTimeByUnixtimestamp(download.lastAttemptAt)} non riuscita: `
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
