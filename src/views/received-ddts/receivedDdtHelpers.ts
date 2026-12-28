import { RouteConfig } from '~/routes/routeConfig';
import { DdtDestination } from '~/types/aries-proxy/ddts';
import { ReceivedDdt, ReceivedDdtDocument, ReceivedDdtStatus } from '~/types/aries-proxy/received-ddts';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';

export const RECEIVED_DDT_STATUSES: Record<
  ReceivedDdtStatus,
  { label: string; color: 'warning' | 'success' | 'default' }
> = {
  to_invoice: { label: 'Da fatturare', color: 'warning' },
  invoiced: { label: 'Fatturato', color: 'success' },
  closed: { label: 'Chiuso', color: 'default' },
};

export const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

export const receivedDdtLink = (ddt: { year: number; id: number }) =>
  RouteConfig.ReceivedDdtDetail.buildLink({ year: String(ddt.year), ddtId: String(ddt.id) });

/** The number of the sender is the one people know, the internal one is always there. */
export const receivedDdtLabel = (ddt: Pick<ReceivedDdt, 'id' | 'year' | 'number'>) =>
  ddt.number?.trim() ? `DDT n. ${ddt.number.trim()}` : `DDT ${ddt.id}/${ddt.year}`;

export const senderName = (ddt: ReceivedDdt) => (ddt.supplierId ? ddt.supplierName : ddt.customerName) ?? '';

export const formatDestination = (destination?: DdtDestination | null) => {
  if (!destination) return '';
  const street = [destination.street, destination.houseNumber].filter(Boolean).join(' ');
  const town = [destination.postalCode, destination.municipality].filter(Boolean).join(' ');
  return [street, destination.province ? `${town} (${destination.province})` : town].filter(Boolean).join(', ');
};

const DOCUMENT_LABELS: Record<ReceivedDdtDocument['type'], string> = {
  ddt: 'DDT emesso',
  supplier_order: 'Ordine fornitore',
  supplier_invoice: 'Fattura fornitore',
  job: 'Commessa',
};

export const documentLabel = (document: ReceivedDdtDocument) => {
  const date = document.date ? getStringDateByUnixtimestamp(document.date) : '';
  return `${DOCUMENT_LABELS[document.type]} ${document.id}/${document.year}${date ? ` del ${date}` : ''}`;
};
