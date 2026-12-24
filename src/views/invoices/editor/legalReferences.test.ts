import { describe, expect, it } from 'vitest';
import { VatNatureReference, VatType } from '~/types/aries-proxy/invoices';
import { getLegalReferences, getVatNote, isLegalReferenceOutdated } from './legalReferences';

/** The API sends the date as if it were UTC (SecondEpochDateTimeConverter). */
const unix = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;

const reference = (
  eInvoiceCode: string,
  text: string,
  startDate: string,
  endDate: string | null,
): VatNatureReference => ({
  eInvoiceCode,
  text,
  startDate: unix(startDate),
  endDate: endDate ? unix(endDate) : null,
  isDefault: true,
});

const OLD = 'Inversione contabile - art. 17 c.6 lett. a) DPR 633/72';
const NEW = 'Inversione contabile - art. 64 c.6 lett. a) D.Lgs. 10/2026';
const REFERENCES = [
  reference('N6.3', OLD, '2000-01-01', '2026-12-31'),
  reference('N6.3', NEW, '2027-01-01', null),
  reference('N2.2', 'Regime dei minimi', '2000-01-01', null),
];

describe('getLegalReferences', () => {
  it('follows the date of the invoice across the year', () => {
    expect(getLegalReferences(REFERENCES, 'N6.3', '2026-12-31').map((item) => item.text)).toEqual([OLD]);
    expect(getLegalReferences(REFERENCES, 'N6.3', '2027-01-01').map((item) => item.text)).toEqual([NEW]);
  });

  it('suggests nothing without a nature', () => {
    expect(getLegalReferences(REFERENCES, undefined, '2027-01-01')).toEqual([]);
  });
});

describe('isLegalReferenceOutdated', () => {
  it('warns on a reference not in force at the date of the invoice', () => {
    expect(isLegalReferenceOutdated(OLD, REFERENCES, '2027-01-01')).toBe(true);
    expect(isLegalReferenceOutdated(OLD, REFERENCES, '2026-12-31')).toBe(false);
    expect(isLegalReferenceOutdated(NEW, REFERENCES, '2026-12-31')).toBe(true);
  });

  it('warns on a free text with a repealed law only from 2027', () => {
    expect(isLegalReferenceOutdated('art. 9 D.P.R. 633/1972', REFERENCES, '2027-01-01')).toBe(true);
    expect(isLegalReferenceOutdated('art. 9 D.P.R. 633/1972', REFERENCES, '2026-12-31')).toBe(false);
  });

  it('accepts free texts and references valid in both catalogues', () => {
    expect(isLegalReferenceOutdated('Regime dei minimi', REFERENCES, '2027-01-01')).toBe(false);
    expect(isLegalReferenceOutdated('Accordo quadro 12', REFERENCES, '2027-01-01')).toBe(false);
    expect(isLegalReferenceOutdated('  ', REFERENCES, '2027-01-01')).toBe(false);
  });
});

describe('getVatNote', () => {
  const vat: VatType = { id: 27, rate: 0, isDefault: false, inUse: true, description: 'art. 64' };
  const notes = [{ vatId: 27, endDate: unix('2026-12-31'), description: 'art. 17' }];

  it('uses the past text up to its end date, then the current one', () => {
    expect(getVatNote(vat, notes, '2026-12-31')).toBe('art. 17');
    expect(getVatNote(vat, notes, '2027-01-01')).toBe('art. 64');
    expect(getVatNote({ ...vat, id: 28 }, notes, '2026-12-31')).toBe('art. 64');
  });
});
