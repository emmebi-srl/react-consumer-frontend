import { format } from 'date-fns';
import { CustomerContact } from '~/types/aries-proxy/customers';
import { DashboardAsideItem } from '~/types/aries-proxy/dashboard';
import { EmailDocumentType } from '~/types/aries-proxy/emails';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';

const subjectPrefixByType: Record<EmailDocumentType, string | undefined> = {
  [EmailDocumentType.CustomerInvoicesStatement]: undefined,
  [EmailDocumentType.Report]: 'RAPPORTO',
  [EmailDocumentType.ReportGroup]: 'RESOCONTO',
  [EmailDocumentType.Invoice]: 'FATTURA',
  [EmailDocumentType.Preinvoice]: 'PREFATTURA',
  [EmailDocumentType.Quote]: 'PREVENTIVO',
};

/** Subject like the Delphi sends, e.g. "FATTURA n°65 del 31/05/2021". */
export const buildDocumentEmailSubject = (type: EmailDocumentType, item: Pick<DashboardAsideItem, 'id' | 'date'>) => {
  const prefix = subjectPrefixByType[type] ?? 'DOCUMENTO';
  return `${prefix} n°${item.id} del ${format(getDateByUnixtimestamp({ unixTimestamp: item.date }), 'dd/MM/yyyy')}`;
};

/** Invoices go to the billing contact, like the statement; the others to the main contact. */
export const getDocumentEmailRecipient = (type: EmailDocumentType, contacts: CustomerContact[]) => {
  const withEmail = contacts.filter((contact) => !!contact.email?.trim());
  const isInvoice = type === EmailDocumentType.Invoice || type === EmailDocumentType.Preinvoice;
  const contact =
    (isInvoice ? withEmail.find((item) => item.isBilling) : undefined) ??
    withEmail.find((item) => item.isMain) ??
    withEmail.at(0);
  return contact?.email?.trim() ?? '';
};
