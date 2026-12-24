import { describe, expect, it } from 'vitest';
import { CustomerContact } from '~/types/aries-proxy/customers';
import { EmailDocumentType } from '~/types/aries-proxy/emails';
import { buildDocumentEmailSubject, getDocumentEmailRecipient } from './documentEmail';

const contact = (overrides: Partial<CustomerContact>): CustomerContact => ({
  contactId: 1,
  customerId: 10,
  name: '',
  hasReminderCustomer: false,
  isMain: false,
  isBilling: false,
  ...overrides,
});

describe('documentEmail', () => {
  it('writes the subject like Delphi', () => {
    const date = new Date(2021, 4, 31, 12).getTime() / 1000;
    expect(buildDocumentEmailSubject(EmailDocumentType.Invoice, { id: 65, date })).toBe('FATTURA n°65 del 31/05/2021');
    expect(buildDocumentEmailSubject(EmailDocumentType.Report, { id: 433, date })).toBe(
      'RAPPORTO n°433 del 31/05/2021',
    );
  });

  it('sends invoices to the billing contact and the rest to the main one', () => {
    const contacts = [
      contact({ contactId: 1, isMain: true, email: 'main@x.it' }),
      contact({ contactId: 2, isBilling: true, email: 'billing@x.it' }),
    ];
    expect(getDocumentEmailRecipient(EmailDocumentType.Invoice, contacts)).toBe('billing@x.it');
    expect(getDocumentEmailRecipient(EmailDocumentType.Quote, contacts)).toBe('main@x.it');
    expect(
      getDocumentEmailRecipient(EmailDocumentType.Report, [contact({ isMain: true }), contact({ email: ' a@x.it ' })]),
    ).toBe('a@x.it');
    expect(getDocumentEmailRecipient(EmailDocumentType.Report, [])).toBe('');
  });
});
