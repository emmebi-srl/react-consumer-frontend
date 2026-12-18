import { useState } from 'react';
import { CloudDownload, Key } from '@mui/icons-material';
import { Alert, Box, Button, Chip, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useDeleteSdICoopPortalCredentials, useStartSdICoopPortalDownload } from '~/proxies/aries-proxy/invoices';
import { SdICoopPortalDownload } from '~/types/aries-proxy/invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp, getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import SdICoopPortalCredentialsDialog from '../../components/SdICoopPortalCredentialsDialog';

interface Props {
  download: SdICoopPortalDownload;
  /** Invoices edit permission: "Scarica ora". */
  canStart: boolean;
  /** Settings edit permission: the Fisconline/Entratel credentials. */
  canEditCredentials: boolean;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Daily download of the received invoices from Fatture e Corrispettivi (SdICoopService) with the Fisconline/Entratel
 * credentials entered here: the new ones go among the received invoices to import, like those from SDICoop.
 */
const SdICoopPortalDownloadPanel = ({ download, canStart, canEditCredentials }: Props) => {
  const snackbar = useSnackbar();
  const startMutation = useStartSdICoopPortalDownload();
  const deleteMutation = useDeleteSdICoopPortalCredentials();
  const [editing, setEditing] = useState(false);
  const credentials = download.credentials;
  const configured = !!credentials?.configured;

  const start = async () => {
    try {
      const result = await startMutation.mutateAsync();
      if (result.started) snackbar.success('Scarico da Fatture e Corrispettivi avviato');
      else snackbar.warning(result.message || 'Scarico non avviato.');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Scarico non avviato.'));
    }
  };

  const remove = async () => {
    if (!window.confirm('Eliminare le credenziali? Lo scarico giornaliero da Fatture e Corrispettivi si ferma.'))
      return;
    try {
      await deleteMutation.mutateAsync();
      snackbar.success('Credenziali eliminate');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Credenziali non eliminate.'));
    }
  };

  const failedLast =
    !download.running &&
    !!download.lastAttemptAt &&
    (!download.lastSuccessAt || download.lastAttemptAt > download.lastSuccessAt);
  const days = credentials?.daysToPasswordExpiry;

  return (
    <Stack spacing={1}>
      <Divider />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
          Scarico giornaliero da Fatture e Corrispettivi
        </Typography>
        {download.running ? (
          <Chip size="small" color="info" label="In corso" icon={<CircularProgress size={12} color="inherit" />} />
        ) : null}
        {download.blocked ? <Chip size="small" color="error" label="Sospeso" /> : null}
        {download.enabled && canEditCredentials ? (
          <Button size="small" startIcon={<Key />} onClick={() => setEditing(true)}>
            {configured ? 'Modifica credenziali' : 'Inserisci credenziali'}
          </Button>
        ) : null}
        {download.enabled && configured && canStart ? (
          <Button
            size="small"
            variant="outlined"
            startIcon={startMutation.isPending ? <CircularProgress size={14} /> : <CloudDownload />}
            disabled={download.running || download.blocked || startMutation.isPending}
            onClick={() => void start()}
          >
            Scarica ora
          </Button>
        ) : null}
      </Box>

      {!download.enabled ? (
        <Typography variant="body2" color="text.secondary">
          Disattivato sul servizio SDICoop (SdICoop:PortalDownload:Enabled).
        </Typography>
      ) : !configured ? (
        <Alert severity={credentials?.error ? 'error' : 'info'}>
          {credentials?.error ??
            'Facoltativo: serve un utente Fisconline/Entratel (le nuove credenziali Fisconline non vengono più rilasciate, Entratel solo a chi ne ha i requisiti). Senza, le fatture che non arrivano tramite SDICoop si recuperano con lo scarico massivo su richiesta qui sotto.'}
          {!canEditCredentials ? ' Le può inserire un utente con il permesso di modifica delle impostazioni.' : ''}
        </Alert>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary">
            Ogni giorno scarica le fatture ricevute degli ultimi 7 giorni (90 la prima volta, di più se è rimasto
            indietro) e aggiunge alle fatture fornitori da importare quelle non arrivate tramite SDICoop e non già
            registrate.
          </Typography>
          <Typography variant="body2">
            Utente <strong>{credentials.userName ?? '-'}</strong>
            {credentials.companyTaxCode ? ` per ${credentials.companyTaxCode}` : ''}
            {credentials.passwordExpiresAt
              ? `, password valida fino al ${getStringDateByUnixtimestamp(credentials.passwordExpiresAt)}`
              : ''}
            {credentials.savedAt ? ` (salvate il ${getStringDateTimeByUnixtimestamp(credentials.savedAt)})` : ''}
          </Typography>
          {credentials.passwordExpiring && days !== undefined && days !== null ? (
            <Alert severity={days < 0 ? 'error' : 'warning'}>
              {days < 0
                ? 'La password Fisconline/Entratel è scaduta: '
                : `La password Fisconline/Entratel scade tra ${days} ${days === 1 ? 'giorno' : 'giorni'}: `}
              cambiarla sul sito dell&apos;Agenzia delle Entrate e inserire qui la nuova password.
            </Alert>
          ) : null}
          {download.lastSuccessAt ? (
            <Typography variant="body2">
              Ultimo scarico riuscito: <strong>{getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}</strong>
              {!failedLast
                ? `: ${plural(download.lastListed, 'fattura nel portale', 'fatture nel portale')}, ${plural(download.lastImported, 'nuova', 'nuove')}, ${plural(download.lastSkipped, 'già presente', 'già presenti')}${download.lastFailed ? `, ${plural(download.lastFailed, 'non scaricata', 'non scaricate')}` : ''}`
                : ''}
            </Typography>
          ) : !download.lastAttemptAt ? (
            <Typography variant="body2">Nessuno scarico eseguito finora.</Typography>
          ) : null}
          {download.lastError ? (
            <Alert severity={failedLast || download.blocked ? 'error' : 'warning'}>
              {failedLast && download.lastAttemptAt
                ? `Scarico del ${getStringDateTimeByUnixtimestamp(download.lastAttemptAt)} non riuscito: `
                : ''}
              {download.lastError}
            </Alert>
          ) : null}
          {canEditCredentials ? (
            <Box>
              <Button size="small" color="error" disabled={deleteMutation.isPending} onClick={() => void remove()}>
                Elimina credenziali
              </Button>
            </Box>
          ) : null}
        </>
      )}
      {editing ? <SdICoopPortalCredentialsDialog download={download} onClose={() => setEditing(false)} /> : null}
    </Stack>
  );
};

export default SdICoopPortalDownloadPanel;
