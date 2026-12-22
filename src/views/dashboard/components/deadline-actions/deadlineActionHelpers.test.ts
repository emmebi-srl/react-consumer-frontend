import { describe, expect, it } from 'vitest';
import { CustomerContact } from '~/types/aries-proxy/customers';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import {
  addMonthsToDateInput,
  canClose,
  canRequestReminder,
  formatReminderContactLabel,
  getCloseActionLabel,
  getDefaultReminderContactId,
} from './deadlineActionHelpers';

const item = (overrides: Partial<DashboardTimelineItem>): DashboardTimelineItem => ({
  id: 1,
  type: 'periodic-check',
  typeLabel: '',
  title: 'Controllo periodico',
  dueDate: 0,
  customerId: 10,
  systemId: 20,
  isOpen: true,
  ...overrides,
});

const contact = (overrides: Partial<CustomerContact>): CustomerContact => ({
  contactId: 1,
  customerId: 10,
  name: '',
  hasReminderCustomer: false,
  isMain: false,
  isBilling: false,
  ...overrides,
});

describe('deadlineActionHelpers', () => {
  it('names the closing of each kind of deadline', () => {
    expect(getCloseActionLabel({ type: 'periodic-check' })).toBe('Segna come eseguito…');
    expect(getCloseActionLabel({ type: 'expiring-ticket' })).toBe('Chiudi ticket…');
    expect(getCloseActionLabel({ type: 'expiring-material' })).toBe('Segna come sostituito…');
    expect(getCloseActionLabel({ type: 'expiring-system-sim' })).toBe('Registra rinnovo…');
  });

  it('closes only open deadlines, and materials only when their component is known', () => {
    expect(canClose(item({}))).toBe(true);
    expect(canClose(item({ isOpen: false }))).toBe(false);
    expect(canClose(item({ type: 'expiring-material' }))).toBe(false);
    expect(canClose(item({ type: 'expiring-material', productCode: 'ART', position: 0 }))).toBe(true);
  });

  it('asks a reminder only for deadlines with a customer', () => {
    expect(canRequestReminder(item({}))).toBe(true);
    expect(canRequestReminder(item({ customerId: undefined }))).toBe(false);
    expect(canRequestReminder(item({ type: 'expiring-material', productCode: 'ART', position: 3 }))).toBe(true);
    expect(canRequestReminder(item({ type: 'expiring-material' }))).toBe(false);
  });

  it('adds months to a date input', () => {
    expect(addMonthsToDateInput('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsToDateInput('2026-12-22', 48)).toBe('2030-12-22');
    expect(addMonthsToDateInput('2026-12-22', 0)).toBe('');
    expect(addMonthsToDateInput('', 12)).toBe('');
  });

  it('labels the contacts like the Delphi editor', () => {
    expect(formatReminderContactLabel(contact({ name: 'Mario', email: 'm@x.it', mobilePhone: '333' }))).toBe(
      'Mario - m@x.it',
    );
    expect(formatReminderContactLabel(contact({ isMain: true, mobilePhone: '333' }))).toBe('Principale - 333');
  });

  it('proposes the reminder contact, then the main one', () => {
    const main = contact({ contactId: 1, isMain: true });
    const reminder = contact({ contactId: 2, hasReminderCustomer: true });
    expect(getDefaultReminderContactId([main, reminder])).toBe(2);
    expect(getDefaultReminderContactId([contact({ contactId: 3 }), main])).toBe(1);
    expect(getDefaultReminderContactId([])).toBeUndefined();
  });
});
