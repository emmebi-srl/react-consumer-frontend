import { useState } from 'react';
import { Key } from '@mui/icons-material';
import { Alert, AlertColor, Button, Stack } from '@mui/material';
import { Link } from 'react-router-dom';
import { useSdICoopStatus } from '~/proxies/aries-proxy/invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { SdICoopStatus } from '~/types/aries-proxy/invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import SdICoopPortalCredentialsDialog from './SdICoopPortalCredentialsDialog';

/** The download from Fatture e Corrispettivi runs every day: yellow when the last completed one is older than this. */
export const PORTAL_DOWNLOAD_STALE_DAYS = 3;
/** Client certificate: yellow this many days before the expiry (the settings card warns earlier). */
const CERTIFICATE_WARNING_DAYS = 30;

const DAY_SECONDS = 24 * 60 * 60;

/** issued: invoices sent to the SdI; received: supplier invoices (SDICoop reception and Fatture e Corrispettivi). */
export type SdICoopHealthScope = 'issued' | 'received';

export interface SdICoopHealth {
  severity: AlertColor;
  text: string;
  /**
   * The Fisconline/Entratel credentials need the user: renew = only the new password (quick dialog), edit = all the
   * data (missing, unreadable or refused credentials).
   */
  credentials?: 'renew' | 'edit';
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

/**
 * Daily download from Fatture e Corrispettivi: red when the credentials were refused or the password expired, yellow
 * when they are missing, the password is about to expire or the download has not worked for some days.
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
  if (!credentials?.configured)
    return {
      severity: 'warning',
      text: 'Scarico da Fatture e Corrispettivi non attivo: inserire le credenziali Fisconline/Entratel.',
      credentials: 'edit',
    };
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

const getOkText = (status: SdICoopStatus, scope: SdICoopHealthScope) => {
  if (scope === 'issued') return 'Canale SDICoop attivo: invio al SdI e notifiche funzionanti.';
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
  const problems = [getCertificateHealth(status), scope === 'received' ? getPortalDownloadHealth(status, now) : null];
  return (
    problems.find((problem) => problem?.severity === 'error') ??
    problems.find((problem) => !!problem) ?? { severity: 'success', text: getOkText(status, scope) }
  );
};

/**
 * Band over the invoice and supplier invoice lists: green when the SDICoop channel works, yellow or red when the
 * service is down, the certificate is expiring or the download from Fatture e Corrispettivi has stopped (missing or
 * expiring credentials included). Users who can edit the settings update the credentials from here: from 15 days
 * before the expiry the password renewal is one click away.
 */
const SdICoopHealthBanner: React.FC<{ scope: SdICoopHealthScope }> = ({ scope }) => {
  const statusQuery = useSdICoopStatus({ staleTime: 5 * 60 * 1000 });
  // The details are in the invoice settings, guarded by the invoices module; the credentials by the settings module.
  const { permission } = useModulePermission(AriesModule.Invoices);
  const { permission: settingsPermission } = useModulePermission(AriesModule.Settings);
  const [editingCredentials, setEditingCredentials] = useState(false);
  const health = getSdICoopHealth(statusQuery.data, scope);
  const download = statusQuery.data?.portalDownload;
  if (!health) return null;

  const credentialsAction = health.credentials && download && settingsPermission?.canEdit ? health.credentials : null;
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
          credentialsAction || details ? (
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
