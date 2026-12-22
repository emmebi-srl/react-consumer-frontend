import { addMonths, format, isValid, parseISO } from 'date-fns';
import { CustomerContact } from '~/types/aries-proxy/customers';
import { DashboardTimelineItem, DeadlineReminderStatus } from '~/types/aries-proxy/dashboard';

export type DeadlineCloseAction = 'periodic-check-execution' | 'ticket-status' | 'material-replacement' | 'sim-renewal';

const closeActionByType: Record<DashboardTimelineItem['type'], DeadlineCloseAction> = {
  'periodic-check': 'periodic-check-execution',
  'expiring-ticket': 'ticket-status',
  'expiring-material': 'material-replacement',
  'expiring-system-sim': 'sim-renewal',
};

const closeActionLabels: Record<DeadlineCloseAction, string> = {
  'periodic-check-execution': 'Segna come eseguito…',
  'ticket-status': 'Chiudi ticket…',
  'material-replacement': 'Segna come sostituito…',
  'sim-renewal': 'Registra rinnovo…',
};

export const reminderStatusLabels: Record<DeadlineReminderStatus, string> = {
  to_handle: 'Da gestire',
  to_send: 'Da inviare',
  sent: 'Inviato',
  completed: 'Completato',
  canceled: 'Annullato',
};

export const getCloseAction = (item: Pick<DashboardTimelineItem, 'type'>) => closeActionByType[item.type];

export const getCloseActionLabel = (item: Pick<DashboardTimelineItem, 'type'>) =>
  closeActionLabels[getCloseAction(item)];

/** A material needs its component to be found; the others only their id. */
export const canRequestReminder = (item: DashboardTimelineItem) =>
  !!item.customerId &&
  (item.type !== 'expiring-material' || (!!item.systemId && !!item.productCode && item.position != null));

/** The SIM stays renewable (it has no closed state); the others only while open. */
export const canClose = (item: DashboardTimelineItem) => {
  if (!item.isOpen) return false;
  if (item.type === 'expiring-material') return !!item.systemId && !!item.productCode && item.position != null;
  return true;
};

export const todayDateInput = () => format(new Date(), 'yyyy-MM-dd');

/** "yyyy-MM-dd" plus some months, or '' when the date or the months are missing. */
export const addMonthsToDateInput = (value: string, months?: number | null) => {
  if (!value || !months || months <= 0) return '';
  const date = parseISO(value);
  return isValid(date) ? format(addMonths(date, months), 'yyyy-MM-dd') : '';
};

/** Like the Delphi editor: "Name - email/mobile", "Principale - …" for the main contact without a name. */
export const formatReminderContactLabel = (contact: CustomerContact) => {
  const name = (contact.name || '').trim() || (contact.isMain ? 'Principale' : 'Contatto');
  const channel = contact.email?.trim() || contact.mobilePhone?.trim() || contact.phone?.trim();
  return channel ? `${name} - ${channel}` : name;
};

/** The contact already chosen for the reminders, else the main one, else the first with an email. */
export const getDefaultReminderContactId = (contacts: CustomerContact[]) =>
  (
    contacts.find((contact) => contact.hasReminderCustomer) ??
    contacts.find((contact) => contact.isMain) ??
    contacts.find((contact) => !!contact.email) ??
    contacts.at(0)
  )?.contactId;
