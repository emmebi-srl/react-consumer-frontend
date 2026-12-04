import { InvoiceSdIStatus } from '~/types/aries-proxy/invoices';

/** Same texts as the Delphi module FATTURA SDI (TInvoiceSdIPrints.StatusLabel). */
const STATUS_LABELS: Record<string, string> = {
  sending: 'In invio',
  send_error: 'Errore di invio',
  sent: "Inviata, in attesa dell'esito del SdI",
  rejected: 'Scartata dal SdI',
  delivered: 'Consegnata al cliente',
  not_delivered: "Mancata consegna (messa a disposizione nell'area riservata del cliente)",
  accepted: 'Accettata dalla PA',
  refused: 'Rifiutata dalla PA',
  deadline_expired: 'Decorrenza termini',
  transmission_attested: 'Impossibilità di recapito attestata',
};

const FIX_OWNER_LABELS: Record<string, string> = {
  user: "l'utente, correggendo i dati in Aries",
  technical: 'un tecnico',
  mixed: "l'utente e un tecnico",
};

export const getSdIStatusLabel = (statusCode: string) => STATUS_LABELS[statusCode] ?? statusCode;

export const getSdIFixOwnerLabel = (fixOwner: string) => FIX_OWNER_LABELS[fixOwner] ?? fixOwner;

/** Send error or rejection: the invoice must be corrected and sent again. */
export const isSdIProblemStatus = (statusCode?: string | null) =>
  !!statusCode && ['send_error', 'rejected', 'refused'].includes(statusCode);

export const getSdIStatusSeverity = (statusCode?: string | null): 'success' | 'info' | 'warning' | 'error' => {
  if (isSdIProblemStatus(statusCode)) return 'error';
  if (statusCode === 'delivered' || statusCode === 'accepted') return 'success';
  if (statusCode === 'not_delivered' || statusCode === 'transmission_attested') return 'warning';
  return 'info';
};

export type SdISendBlock = { reason: string } | null;

/**
 * Why a production send is not allowed, like TInvoiceSdIPrints.Send: the SdI already has the file, or the invoice
 * was sent by PEC with the Delphi module FATTURA PA (never through SDICoop).
 */
export const getSdIProductionSendBlock = (
  status: InvoiceSdIStatus | null | undefined,
  sentType: number,
): SdISendBlock => {
  if (status && !status.canBeSent) {
    return { reason: 'La fattura è già stata inviata al SdI e non può essere inviata di nuovo.' };
  }
  if (!status?.statusCode && sentType !== 0) {
    return {
      reason:
        'La fattura risulta già inviata (PEC o altro canale). Segnarla come non inviata per poterla inviare al SdI.',
    };
  }
  return null;
};
