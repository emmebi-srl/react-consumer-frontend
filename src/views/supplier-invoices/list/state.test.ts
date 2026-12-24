import { describe, expect, it } from 'vitest';
import { SUPPLIER_INVOICE_OPEN_STATUS_IDS } from '~/types/aries-proxy/supplier-invoices';
import { defaultValues, toSupplierInvoiceTotalsRequest } from './state';

describe('toSupplierInvoiceTotalsRequest', () => {
  it('limits the totals to the current year without filters', () => {
    expect(toSupplierInvoiceTotalsRequest(defaultValues).year).toBe(new Date().getFullYear());
  });

  it('keeps the filters of the list when there are any', () => {
    expect(toSupplierInvoiceTotalsRequest({ ...defaultValues, year: 2021 }).year).toBe(2021);
    expect(toSupplierInvoiceTotalsRequest({ ...defaultValues, search: 'rossi' }).year).toBeUndefined();

    const open = toSupplierInvoiceTotalsRequest({ ...defaultValues, open: true });
    expect(open.year).toBeUndefined();
    expect(open.statusIds).toEqual(SUPPLIER_INVOICE_OPEN_STATUS_IDS);
  });
});
