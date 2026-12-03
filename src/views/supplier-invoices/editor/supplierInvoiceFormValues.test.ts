import { describe, expect, it } from 'vitest';
import { SupplierInvoiceDocument, SupplierInvoiceLookups } from '~/types/aries-proxy/supplier-invoices';
import {
  addDocument,
  applyEInvoice,
  computeTotals,
  newRow,
  newSupplierInvoiceValues,
  noteRow,
  parseDecimal,
  removeDocument,
  roundCents,
  toSaveRequest,
} from './supplierInvoiceFormValues';

const lookups: SupplierInvoiceLookups = {
  types: [{ id: 1, name: 'FATTURA', shouldMoveDepot: false }],
  causals: [{ id: 1, name: 'SALDO' }],
  vatTypes: [{ id: 28, name: 'IVA 22%', rate: 22, isDefault: true, inUse: true }],
  paymentConditions: [],
  activities: [],
  vehicles: [],
  warnCollectionCosts: false,
};
const received: SupplierInvoiceDocument = { type: 'received_ddt', id: 5, year: 2026, number: 'A5', date: 1767225600 };
const ours: SupplierInvoiceDocument = { type: 'ddt', id: 5, year: 2026, number: '5' };
const reference = (description: string) => ({
  type: '?',
  description,
  referenceId: 5,
  referenceYear: 2026,
  anomalous: false,
  repair: false,
});

describe('supplierInvoiceFormValues', () => {
  it('parses italian and english decimals', () => {
    expect(parseDecimal('1.234,50')).toBe(1234.5);
    expect(parseDecimal('1234.50')).toBe(1234.5);
    expect(parseDecimal('')).toBeNull();
    expect(roundCents(1.005)).toBe(1.01);
    expect(roundCents(-1.005)).toBe(-1.01);
  });

  it('computes the same totals as the server', () => {
    const values = {
      ...newSupplierInvoiceValues(lookups),
      transportCosts: '10',
      stampDuty: '2',
      rows: [
        newRow({ type: '0', quantity: '2', unitPrice: '20', discount: '40', vatRate: 22 }),
        noteRow(),
        newRow({ type: '', quantity: '1', unitPrice: '5', vatRate: 10 }),
      ],
    };
    // Same data checked on the database: body 29 / 34,78 + transport 10 with VAT + stamp duty 2 without.
    expect(computeTotals(values, lookups.vatTypes)).toMatchObject({ net: 41, gross: 48.98, extraGross: 14.2 });
  });

  it('sends the totals only when manual and no amounts on notes', () => {
    const values = { ...newSupplierInvoiceValues(lookups), rows: [{ ...noteRow(), text: 'x', unitPrice: '3' }] };
    expect(toSaveRequest(values)).toMatchObject({ netTotal: null, rows: [{ unitPrice: null, quantity: null }] });
    expect(toSaveRequest({ ...values, manualTotals: true, netTotal: '10,5', grossTotal: '12' })).toMatchObject({
      netTotal: 10.5,
      grossTotal: 12,
    });
  });

  it('adds and removes documents, keeping the other DDT with the same number', () => {
    let values = { ...newSupplierInvoiceValues(lookups) };
    values = { ...values, ...addDocument(values, received, [reference('RIFERIMENTO DDT A5')]) };
    values = { ...values, ...addDocument(values, ours, [reference('RIFERIMENTO NOSTRO DDT 5')]) };
    expect(values.documentsToAdd).toHaveLength(2);
    const next = removeDocument(values, ours);
    expect(next.rows.map((row) => row.text)).toEqual(['RIFERIMENTO DDT A5']);
    expect(next.documentsToAdd).toEqual([received]);
    expect(next.documentsToRemove).toEqual([]);
  });

  it('marks a saved document for removal and takes it back', () => {
    const values = { ...newSupplierInvoiceValues(lookups), documents: [received] };
    const removed = removeDocument(values, received);
    expect(removed.documentsToRemove).toEqual([received]);
    const back = addDocument(removed, received, []);
    expect(back.documentsToRemove).toEqual([]);
    expect(back.documentsToAdd).toEqual([]);
  });

  it('fills the form with an e-invoice', () => {
    const next = applyEInvoice(
      newSupplierInvoiceValues(lookups),
      {
        fileName: 'a.xml',
        bodiesCount: 1,
        bodyIndex: 0,
        supplierInvoiceCode: '12/A',
        invoiceDate: 1767225600,
        netTotal: 100,
        grossTotal: 122,
        rows: [{ type: '0', description: 'a', quantity: 1, unitPrice: 100, anomalous: false, repair: false }],
        documents: [received],
        attachments: [],
        warnings: [],
      },
      { fileName: 'a.xml', content: 'x', bodyIndex: 0 },
      { id: 3, name: 'ACME' },
      lookups,
    );
    expect(next).toMatchObject({
      supplier: { id: 3 },
      supplierInvoiceCode: '12/A',
      manualTotals: true,
      grossTotal: '122',
      documentsToAdd: [received],
    });
    expect(next.rows).toHaveLength(2);
  });
});
