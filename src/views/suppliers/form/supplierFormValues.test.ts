import { describe, expect, it } from 'vitest';
import { Supplier } from '~/types/aries-proxy/suppliers';
import { buildSupplierSaveRequest, getSupplierFormValues, validateFiscalCode } from './supplierFormValues';

const supplier: Supplier = {
  id: 5,
  companyName: 'Rossi Srl',
  statusId: 'cllime',
  supplierTypeId: 1,
  relationshipTypeId: 2,
  contacts: [
    { contactId: 2, supplierId: 5, name: 'Mario', phone: '222', isMain: false },
    { contactId: 1, supplierId: 5, phone: '111', isMain: true },
  ],
  destinations: [
    { destinationId: 1, supplierId: 5, street: 'Via Uno', isMain: false, isActive: true },
    { destinationId: 2, supplierId: 5, street: 'Via Due', houseNumber: 3, isMain: true, isActive: true },
  ],
};

describe('supplier form values', () => {
  it('takes phone numbers and address from the main contact and destination', () => {
    const values = getSupplierFormValues(supplier);
    expect(values.phone).toBe('111');
    expect(values.street).toBe('Via Due');
    expect(values.houseNumber).toBe(3);
  });

  it('sends main contact and destination only when changed', () => {
    const values = getSupplierFormValues(supplier);
    const untouched = buildSupplierSaveRequest(values, (name) => name === 'companyName');
    expect(untouched.mainContact).toBeUndefined();
    expect(untouched.mainDestination).toBeUndefined();
    expect(untouched.relationshipTypeId).toBe(2);

    const changed = buildSupplierSaveRequest({ ...values, pecEmail: 'a@pec.it' }, (name) => name === 'pecEmail');
    expect(changed.mainContact).toMatchObject({ phone: '111', pecEmail: 'a@pec.it' });
    expect(changed.mainDestination).toBeUndefined();
  });

  it('sends emptied numbers as missing', () => {
    const values = { ...getSupplierFormValues(supplier), houseNumber: '' as const };
    expect(buildSupplierSaveRequest(values, () => true).mainDestination?.houseNumber).toBeUndefined();
  });

  it('checks the length of the tax code only when changed', () => {
    expect(validateFiscalCode('')).toBe(true);
    expect(validateFiscalCode('12345678901')).toBe(true);
    expect(validateFiscalCode('RSSMRA80A01H501U')).toBe(true);
    expect(validateFiscalCode('123')).not.toBe(true);
    expect(validateFiscalCode('123', '123')).toBe(true);
  });
});
