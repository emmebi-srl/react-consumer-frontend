import { describe, expect, it } from 'vitest';
import { ReceivedDdt, ReceivedDdtLookups } from '~/types/aries-proxy/received-ddts';
import { encodeRtfText } from '~/utils/rtf-utils';
import {
  emptyNoteRow,
  findInvalidNumber,
  fromReceivedDdt,
  getRowTotal,
  isRowOfDocument,
  newReceivedDdtValues,
  toRowValues,
  toSaveRequest,
} from './receivedDdtFormValues';

const causal = {
  id: 'ACQ',
  name: 'ACQUISTO',
  operation: 1,
  defaultDepotId: 1,
  isForReceivedDdts: true,
  isClosed: false,
  warranty: 0,
};

const lookups: ReceivedDdtLookups = {
  causals: [causal],
  carriers: [{ id: 3, name: 'BARTOLINI' }],
  deliveryMethods: [
    { id: 2, name: 'ASSEGNATO' },
    { id: 1, name: 'FRANCO' },
  ],
  deliveryCares: [{ id: 1, name: 'MITTENTE' }],
  depotTypes: [{ id: 1, name: 'SEDE', isDisabled: false }],
  paymentConditions: [],
  vatTypes: [],
  availableAspects: 31,
};

const product = {
  productCode: '2195117TP',
  description: 'RIVELATORE',
  quantity: 2,
  price: 10,
  discount: 50,
  depotId: 1,
  vatRate: 22,
  isAnomalous: true,
  isRepair: false,
};

const ddt: ReceivedDdt = {
  id: 7,
  year: 2026,
  number: '1234/A',
  supplierId: 362,
  supplierName: 'VENITEM S.R.L.',
  supplierDestinationId: 1,
  systemId: 0,
  documentDate: 1797724800,
  causalId: 'acq',
  status: 'to_invoice',
  isAnomalous: true,
  carrierId: 1,
  packages: 1,
  aspects: 8,
  hasPdf: false,
  rows: [
    { description: 'RIFERIMENTO ORDINE 5', rowType: 'F', referenceId: 5, referenceYear: 2026, ...flags() },
    { ...product, rowType: 'O', referenceId: 5, referenceYear: 2026 },
    { description: encodeRtfText('Nota di Delphi'), rowType: 'N', ...flags() },
  ],
  documents: [
    { type: 'supplier_order', id: 5, year: 2026 },
    { type: 'supplier_invoice', id: 9, year: 2026 },
    { type: 'job', id: 1, year: 2026 },
  ],
};

function flags() {
  return { price: 0, discount: 0, isAnomalous: false, isRepair: false };
}

describe('receivedDdtFormValues', () => {
  it('starts like the Delphi editor: supplier, one box, causal with its depot', () => {
    const values = newReceivedDdtValues(lookups);
    expect(values).toMatchObject({
      isCustomer: false,
      packages: '1',
      aspects: 8,
      causalId: 'ACQ',
      defaultDepotId: 1,
      deliveryMethodId: 1,
      deliveryCareId: 1,
      carrierId: '',
    });
    expect(newReceivedDdtValues({ ...lookups, availableAspects: 1 }).aspects).toBe(0);
  });

  it('loads a DDT: supplier destination, causal ignoring the case, empty carrier as none', () => {
    const values = fromReceivedDdt(ddt, lookups);
    expect(values.sender).toEqual({ id: 362, name: 'VENITEM S.R.L.' });
    expect(values.destinationId).toBe(1);
    expect(values.systemId).toBe('');
    expect(values.causalId).toBe('ACQ');
    expect(values.carrierId).toBe('');
    expect(values.documentDate).toBe('2026-12-20');
    expect(values.rows[2]?.text).toBe('Nota di Delphi');
  });

  it('keeps only the documents the editor can change', () => {
    const request = toSaveRequest(fromReceivedDdt(ddt, lookups));
    expect(request.documents).toEqual([{ type: 'supplier_order', id: 5, year: 2026 }]);
  });

  it('sends back unchanged rows as they were, and new RTF only for a changed text', () => {
    const values = fromReceivedDdt(ddt, lookups);
    const request = toSaveRequest(values);
    expect(request.rows[1]).toMatchObject({ ...product, rowType: 'O', referenceId: 5, referenceYear: 2026 });
    expect(request.rows[2]?.description).toBe(ddt.rows?.[2]?.description);

    const [reference, item, note] = values.rows;
    if (!reference || !item || !note) throw new Error('missing rows');
    const changed = toSaveRequest({ ...values, rows: [reference, item, { ...note, text: 'Altro' }] });
    expect(changed.rows[2]?.description).toBe(encodeRtfText('Altro'));
  });

  it('sends the transport times only with a carrier and the system only for a customer', () => {
    const values = {
      ...fromReceivedDdt(ddt, lookups),
      systemId: 4,
      transportDate: '2026-12-20',
      transportTime: '10:30',
    };
    expect(toSaveRequest(values)).toMatchObject({ carrierId: null, transportStart: null, systemId: null });
    const sent = toSaveRequest({ ...values, carrierId: 3, isCustomer: true });
    expect(sent.carrierId).toBe(3);
    expect(sent.systemId).toBe(4);
    const reloaded = fromReceivedDdt({ ...ddt, carrierId: 3, transportStart: sent.transportStart }, lookups);
    expect(reloaded.carrierId).toBe(3);
    expect(sent.transportStart).not.toBeNull();
  });

  it('computes the row total with the discount and the decimal comma', () => {
    expect(getRowTotal({ quantity: '2', price: '10,50', discount: '50' })).toBeCloseTo(10.5);
    expect(getRowTotal(emptyNoteRow())).toBe(0);
  });

  it('refuses the numbers it cannot read', () => {
    const values = fromReceivedDdt(ddt, lookups);
    expect(findInvalidNumber(values)).toBeNull();
    expect(findInvalidNumber({ ...values, weight: '1,5 kg' })).toBe('Peso: numero non valido');
    expect(findInvalidNumber({ ...values, packages: '1,5' })).toBe('Colli: numero non valido');
    expect(findInvalidNumber({ ...values, rows: [{ ...toRowValues(product), price: '1.234,50' }] })).toMatch(/^Riga 1/);
  });

  it('finds the rows of a document by type, number and year', () => {
    const order = { type: 'supplier_order', id: 5, year: 2026 } as const;
    const { rows } = fromReceivedDdt(ddt, lookups);
    expect(rows.map((row) => isRowOfDocument(row, order))).toEqual([true, true, false]);
    // An issued DDT with the same number is another document.
    expect(rows.some((row) => isRowOfDocument(row, { ...order, type: 'ddt' }))).toBe(false);
    expect(rows.some((row) => isRowOfDocument(row, { ...order, year: 2025 }))).toBe(false);
  });
});
