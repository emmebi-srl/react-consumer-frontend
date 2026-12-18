import { useState } from 'react';
import { Draw, Key } from '@mui/icons-material';
import { Alert, AlertColor, Button, Stack } from '@mui/material';
import { Link } from 'react-router-dom';
import { useSdICoopStatus } from '~/proxies/aries-proxy/invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { SdICoopStatus } from '~/types/aries-proxy/invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import SdICoopPortalCredentialsDialog from './SdICoopPortalCredentialsDialog';
import useSdICoopBulkDownloadRequest from './useSdICoopBulkDownloadRequest';

/** The download from Fatture e Corrispettivi runs every day: yellow when the last completed one is older than this. */
export const PORTAL_DOWNLOAD_STALE_DAYS = 3;
/** Client certificate: yellow this many days before the expiry (the settings card warns earlier). */
const CERTIFICATE_WARNING_DAYS = 30;

const DAY_SECONDS = 24 * 60 * 60;

/** The Servizi massivi are requested by hand: without Fisconline/Entratel credentials, yellow after this many days. */
export const BULK_DOWNLOAD_REMINDER_DAYS = 10;

/**
 * issued: invoices sent to the SdI; received: supplier invoices (SDICoop reception, Fatture e Corrispettivi, Servizi
 * massivi).
 */
export type SdICoopHealthScope = 'issued' | 'received';

export interface SdICoopHealth {
  severity: AlertColor;
  text: string;
  /**
   * The Fisconline/Entratel credentials need the user: renew = only the new password (quick dialog), edit = all the
   * data (missing, unreadable or refused credentials).
   */
  credentials?: 'renew' | 'edit';
  /** "Richiedi scarico" of the Servizi massivi (no Fisconline/Entratel credentials, none or an old bulk download). */
  bulkRequest?: boolean;
}

const getCertificateHealth = (status: SdICoopStatus): SdICoopHealth | null => {
  const days = status.clientCertificate?.daysToExpiry;
  if (days === undefined) return null;
  if (days < 0) return { severity: 'error', text: 'Certificato SDICoop scaduto: il canale con il SdI non funziona.' };
  if (days <= CERTIFICATE_WARNING_DAYS)
    return {
      severity: 'warning',
      text: `Il certificato SDICoop scade tra ${days} ${days === 1 ? 'giorno' : 'giorni'}: va rinnovato.`,
    };
  return null;
};

/** Fisconline/Entratel credentials saved (also when this server can't read them): their warnings win. */
const hasPortalCredentials = (status: SdICoopStatus) => {
  const download = status.portalDownload;
  return !!download?.enabled && (!!download.credentials?.configured || !!download.credentials?.error);
};

/**
 * Daily download from Fatture e Corrispettivi, only once the Fisconline/Entratel credentials were saved (few companies
 * can get them): red when they were refused, unreadable or the password expired, yellow when the password is about to
 * expire or the download has not worked for some days. Null when they were never saved.
 */
const getPortalDownloadHealth = (status: SdICoopStatus, now: number): SdICoopHealth | null => {
  const download = status.portalDownload;
  if (!download?.enabled) return null;
  const credentials = download.credentials;
  const reason = download.lastError ? ` ${download.lastError}` : '';
  if (credentials?.error)
    return {
      severity: 'error',
      text: `Scarico da Fatture e Corrispettivi fermo: ${credentials.error}`,
      credentials: 'edit',
    };
  if (!credentials?.configured) return null;
  if (download.blocked)
    return { severity: 'error', text: `Scarico da Fatture e Corrispettivi sospeso.${reason}`, credentials: 'edit' };
  const days = credentials.daysToPasswordExpiry;
  if (credentials.passwordExpiring && days !== undefined && days !== null) {
    if (days < 0)
      return {
        severity: 'error',
        text: "Password Fisconline/Entratel scaduta: cambiarla sul sito dell'Agenzia delle Entrate e aggiornarla in Aries.",
        credentials: 'renew',
      };
    return {
      severity: 'warning',
      text:
        `La password Fisconline/Entratel scade tra ${days} ${days === 1 ? 'giorno' : 'giorni'}: ` +
        "cambiarla sul sito dell'Agenzia delle Entrate e aggiornarla in Aries, altrimenti lo scarico si ferma.",
      credentials: 'renew',
    };
  }
  if (download.lastSuccessAt) {
    const stale = Math.floor((now - download.lastSuccessAt) / DAY_SECONDS);
    if (stale > PORTAL_DOWNLOAD_STALE_DAYS)
      return {
        severity: 'warning',
        text:
          `Lo scarico da Fatture e Corrispettivi non riesce da ${stale} giorni (ultimo completato ` +
          `${getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}).${reason}`,
      };
  } else if (download.lastAttemptAt && !download.running) {
    return { severity: 'warning', text: `Il primo scarico da Fatture e Corrispettivi non è riuscito.${reason}` };
  }
  return null;
};

/**
 * Servizi massivi, only without Fisconline/Entratel credentials (then they are the only way to get the supplier invoices
 * that don't reach SDICoop): yellow when never done, when the last request failed or when the last completed one is
 * older than BULK_DOWNLOAD_REMINDER_DAYS, with "Richiedi scarico".
 */
const getBulkDownloadHealth = (status: SdICoopStatus, now: number): SdICoopHealth | null => {
  const download = status.bulkDownload;
  if (!download?.enabled || download.running) return null;
  const failedLast =
    !!download.lastAttemptAt && (!download.lastSuccessAt || download.lastAttemptAt > download.lastSuccessAt);
  if (failedLast && download.lastError)
    return {
      severity: 'warning',
      text: `L'ultima richiesta di scarico massivo non è riuscita: ${download.lastError}`,
      bulkRequest: true,
    };
  if (!download.lastSuccessAt)
    return {
      severity: 'warning',
      text:
        'Scarico massivo mai eseguito: le fatture fornitori che non arrivano tramite SDICoop (altro codice ' +
        'destinatario, PEC, messe a disposizione) non vengono recuperate. Richiedi lo scarico degli ultimi 90 giorni.',
      bulkRequest: true,
    };
  const days = Math.floor((now - download.lastSuccessAt) / DAY_SECONDS);
  if (days > BULK_DOWNLOAD_REMINDER_DAYS)
    return {
      severity: 'warning',
      text:
        `Ultimo scarico massivo ${days} giorni fa (${getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}): ` +
        'richiedi lo scarico per recuperare le fatture fornitori non arrivate tramite SDICoop.',
      bulkRequest: true,
    };
  return null;
};

/** With Fisconline/Entratel credentials the daily download, otherwise the Servizi massivi. */
const getReceivedDownloadHealth = (status: SdICoopStatus, now: number) =>
  hasPortalCredentials(status) ? getPortalDownloadHealth(status, now) : getBulkDownloadHealth(status, now);

const getBulkOkText = (status: SdICoopStatus) => {
  const download = status.bulkDownload;
  if (!download?.enabled) return 'Canale SDICoop attivo: le fatture fornitori arrivano dal SdI.';
  if (download.running) return 'Canale SDICoop attivo, scarico massivo in corso.';
  if (download.lastSuccessAt)
    return `Canale SDICoop attivo, ultimo scarico massivo: ${getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}.`;
  return 'Canale SDICoop attivo: le fatture fornitori arrivano dal SdI.';
};

const getOkText = (status: SdICoopStatus, scope: SdICoopHealthScope) => {
  if (scope === 'issued') return 'Canale SDICoop attivo: invio al SdI e notifiche funzionanti.';
  if (!hasPortalCredentials(status)) return getBulkOkText(status);
  const download = status.portalDownload;
  if (!download?.enabled) return 'Canale SDICoop attivo: le fatture fornitori arrivano dal SdI.';
  if (download.running) return 'Canale SDICoop attivo, scarico da Fatture e Corrispettivi in corso.';
  if (download.lastSuccessAt)
    return (
      'Canale SDICoop attivo, ultimo scarico da Fatture e Corrispettivi: ' +
      `${getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}.`
    );
  return 'Canale SDICoop attivo, primo scarico da Fatture e Corrispettivi non ancora eseguito.';
};

/** The worst problem first; green when everything works. Null for installations without SDICoop. */
export const getSdICoopHealth = (
  status: SdICoopStatus | undefined,
  scope: SdICoopHealthScope,
  now: number = Date.now() / 1000,
): SdICoopHealth | null => {
  if (!status?.enabled) return null;
  if (!status.serviceAvailable)
    return {
      severity: 'error',
      text:
        (scope === 'issued'
          ? 'Servizio SDICoop non raggiungibile: le fatture non si possono inviare al SdI e le notifiche non arrivano.'
          : 'Servizio SDICoop non raggiungibile: le fatture fornitori non arrivano.') +
        (status.message ? ` ${status.message}` : ''),
    };
  const problems = [getCertificateHealth(status), scope === 'received' ? getReceivedDownloadHealth(status, now) : null];
  return (
    problems.find((problem) => problem?.severity === 'error') ??
    problems.find((problem) => !!problem) ?? { severity: 'success', text: getOkText(status, scope) }
  );
};

/**
 * Band over the invoice and supplier invoice lists: green when the SDICoop channel works, yellow or red when the
 * service is down, the certificate is expiring or the received invoices are not being downloaded. With Fisconline/Entratel
 * credentials: users who can edit the settings update them from here (from 15 days before the expiry the password
 * renewal is one click away). Without them: users who can edit the invoices request the Servizi massivi from here
 * (never done, failed or older than BULK_DOWNLOAD_REMINDER_DAYS).
 */
const SdICoopHealthBanner: React.FC<{ scope: SdICoopHealthScope }> = ({ scope }) => {
  const statusQuery = useSdICoopStatus({ staleTime: 5 * 60 * 1000 });
  // The details are in the invoice settings, guarded by the invoices module; the credentials by the settings module.
  const { permission } = useModulePermission(AriesModule.Invoices);
  const { permission: settingsPermission } = useModulePermission(AriesModule.Settings);
  const [editingCredentials, setEditingCredentials] = useState(false);
  const bulkRequest = useSdICoopBulkDownloadRequest();
  const health = getSdICoopHealth(statusQuery.data, scope);
  const download = statusQuery.data?.portalDownload;
  if (!health) return null;

  const credentialsAction = health.credentials && download && settingsPermission?.canEdit ? health.credentials : null;
  const canRequestBulk = !!health.bulkRequest && !!permission?.canEdit;
  const details =
    permission && health.severity !== 'success' ? (
      <Button color="inherit" size="small" component={Link} to={RouteConfig.InvoiceSettings.buildLink()}>
        Dettagli
      </Button>
    ) : null;

  return (
    <>
      <Alert
        severity={health.severity}
        sx={{ py: 0, alignItems: 'center' }}
        action={
          credentialsAction || canRequestBulk || details ? (
            <Stack direction="row" spacing={1}>
              {credentialsAction ? (
                <Button
                  color="inherit"
                  size="small"
                  variant="outlined"
                  startIcon={<Key />}
                  onClick={() => setEditingCredentials(true)}
                >
                  {credentialsAction === 'renew'
                    ? 'Aggiorna password'
                    : download?.credentials?.configured
                      ? 'Aggiorna credenziali'
                      : 'Inserisci credenziali'}
                </Button>
              ) : null}
              {canRequestBulk ? (
                <Button
                  color="inherit"
                  size="small"
                  variant="outlined"
                  startIcon={<Draw />}
                  disabled={bulkRequest.busy}
                  onClick={() => void bulkRequest.request('received')}
                >
                  Richiedi scarico
                </Button>
              ) : null}
              {details}
            </Stack>
          ) : undefined
        }
      >
        {health.text}
      </Alert>
      {editingCredentials && download ? (
        <SdICoopPortalCredentialsDialog
          download={download}
          quick={credentialsAction === 'renew'}
          onClose={() => setEditingCredentials(false)}
        />
      ) : null}
    </>
  );
};

export default SdICoopHealthBanner;
