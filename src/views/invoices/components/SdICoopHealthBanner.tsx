import { Alert, AlertColor, Button } from '@mui/material';
import { Link } from 'react-router-dom';
import { useSdICoopStatus } from '~/proxies/aries-proxy/invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { SdICoopStatus } from '~/types/aries-proxy/invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';

/** The bulk download runs every day: yellow when the last completed one is older than this. */
export const BULK_DOWNLOAD_STALE_DAYS = 3;
/** Client certificate: yellow this many days before the expiry (the settings card warns earlier). */
const CERTIFICATE_WARNING_DAYS = 30;

const DAY_SECONDS = 24 * 60 * 60;

/** issued: invoices sent to the SdI; received: supplier invoices (SDICoop reception and bulk download). */
export type SdICoopHealthScope = 'issued' | 'received';

export interface SdICoopHealth {
  severity: AlertColor;
  text: string;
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

const getBulkDownloadHealth = (status: SdICoopStatus, now: number): SdICoopHealth | null => {
  const download = status.bulkDownload;
  if (!download?.enabled) return null;
  const reason = download.lastError ? ` ${download.lastError}` : '';
  if (download.blocked) return { severity: 'error', text: `Scarico massivo delle fatture ricevute sospeso.${reason}` };
  if (download.lastSuccessAt) {
    const days = Math.floor((now - download.lastSuccessAt) / DAY_SECONDS);
    if (days > BULK_DOWNLOAD_STALE_DAYS)
      return {
        severity: 'warning',
        text:
          `Lo scarico massivo delle fatture ricevute non riesce da ${days} giorni (ultimo completato ` +
          `${getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}).${reason}`,
      };
  } else if (download.lastAttemptAt && !download.running) {
    return { severity: 'warning', text: `Il primo scarico massivo delle fatture ricevute non è riuscito.${reason}` };
  }
  return null;
};

const getOkText = (status: SdICoopStatus, scope: SdICoopHealthScope) => {
  if (scope === 'issued') return 'Canale SDICoop attivo: invio al SdI e notifiche funzionanti.';
  const download = status.bulkDownload;
  if (!download?.enabled) return 'Canale SDICoop attivo: le fatture fornitori arrivano dal SdI.';
  if (download.running) return 'Canale SDICoop attivo, scarico massivo delle fatture ricevute in corso.';
  if (download.lastSuccessAt)
    return (
      'Canale SDICoop attivo, ultimo scarico massivo delle fatture ricevute: ' +
      `${getStringDateTimeByUnixtimestamp(download.lastSuccessAt)}.`
    );
  return 'Canale SDICoop attivo, primo scarico massivo delle fatture ricevute non ancora eseguito.';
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
  const problems = [getCertificateHealth(status), scope === 'received' ? getBulkDownloadHealth(status, now) : null];
  return (
    problems.find((problem) => problem?.severity === 'error') ??
    problems.find((problem) => !!problem) ?? { severity: 'success', text: getOkText(status, scope) }
  );
};

/**
 * Band over the invoice and supplier invoice lists: green when the SDICoop channel works, yellow or red when the
 * service is down, the certificate is expiring or the bulk download of the received invoices has stopped.
 */
const SdICoopHealthBanner: React.FC<{ scope: SdICoopHealthScope }> = ({ scope }) => {
  const statusQuery = useSdICoopStatus({ staleTime: 5 * 60 * 1000 });
  // The details are in the invoice settings, guarded by the invoices module.
  const { permission } = useModulePermission(AriesModule.Invoices);
  const health = getSdICoopHealth(statusQuery.data, scope);
  if (!health) return null;

  return (
    <Alert
      severity={health.severity}
      sx={{ py: 0, alignItems: 'center' }}
      action={
        permission && health.severity !== 'success' ? (
          <Button color="inherit" size="small" component={Link} to={RouteConfig.InvoiceSettings.buildLink()}>
            Dettagli
          </Button>
        ) : undefined
      }
    >
      {health.text}
    </Alert>
  );
};

export default SdICoopHealthBanner;
