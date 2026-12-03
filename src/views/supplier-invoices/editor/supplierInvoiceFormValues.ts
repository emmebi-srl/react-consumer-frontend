import { format } from 'date-fns';
import { VatType } from '~/types/aries-proxy/invoices';
import {
  SUPPLIER_INVOICE_ROW_TYPE_NOTE,
  SUPPLIER_INVOICE_ROW_TYPE_NOTE_WITH_AMOUNT,
  SUPPLIER_INVOICE_ROW_TYPE_PRODUCT,
  SUPPLIER_INVOICE_ROW_TYPE_REFERENCE,
  SupplierInvoice,
  SupplierInvoiceDocument,
  SupplierInvoiceDocumentKey,
  SupplierInvoiceEInvoiceFile,
  SupplierInvoiceEInvoicePreview,
  SupplierInvoiceLookups,
  SupplierInvoiceRow,
  SupplierInvoiceSaveRequest,
} from '~/types/aries-proxy/supplier-invoices';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';
import { decodeRtf } from '~/utils/rtf-utils';

export interface SupplierInvoiceRowValues {
  /** Stable key for the list, rows have no id. */
  key: string;
  type: string;
  productCode: string;
  text: string;
  /** Description as loaded: sent back as is when the text didn't change, so the Delphi RTF survives. */
  originalDescription: string | null;
  supplierCode: string;
  serialNumber: string;
  quantity: string;
  unitOfMeasure: string;
  unitPrice: string;
  discount: string;
  vatRate: number | '';
  referenceId: number | null;
  referenceYear: number | null;
  noteId: number | null;
  anomalous: boolean;
  repair: boolean;
}

export interface SupplierInvoiceFormValues {
  supplier: { id: number; name: string } | null;
  /** Empty = next number of the year. */
  invoiceNumber: string;
  year: string;
  supplierInvoiceCode: string;
  invoiceDate: string;
  typeId: number | '';
  causalId: number | '';
  paymentConditionId: number | '';
  btiVat: number | '';
  activityName: string;
  internalNote: string;
  annotations: string;
  collectionCosts: string;
  stampDuty: string;
  transportCosts: string;
  hasCollectionCostsVat: boolean;
  hasStampDutyVat: boolean;
  shouldMoveDepot: boolean;
  /** "Totali manuali": the totals of the paper invoice win over the computed ones. */
  manualTotals: boolean;
  netTotal: string;
  grossTotal: string;
  vehicleIds: number[];
  rows: SupplierInvoiceRowValues[];
  documents: SupplierInvoiceDocument[];
  documentsToAdd: SupplierInvoiceDocumentKey[];
  documentsToRemove: SupplierInvoiceDocumentKey[];
  eInvoice: SupplierInvoiceEInvoiceFile | null;
}

let rowKey = 0;
const newRowKey = () => `supplier-invoice-row-${++rowKey}`;

/** Accepts "1.234,50", "1234,50" and "1234.50"; null when it isn't a number. */
export const parseDecimal = (value: string) => {
  const text = value.trim();
  const parsed = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
  return text === '' || Number.isNaN(parsed) ? null : parsed;
};

const toInput = (value?: number | null) => (value === null || value === undefined ? '' : String(value));

export const toDateInput = (unix?: number | null) =>
  unix ? format(getDateByUnixtimestamp({ unixTimestamp: unix }), 'yyyy-MM-dd') : '';

/** Half away from zero, like the server; the epsilon absorbs the binary error of values like 1.005. */
export const roundCents = (value: number) => {
  const cents = Math.abs(value) * 100;
  return (Math.sign(value) * Math.round(cents + 1e-7)) / 100 || 0;
};

/** Notes and references: no quantity, price nor VAT. */
export const isTextRow = (row: Pick<SupplierInvoiceRowValues, 'type'>) =>
  row.type === SUPPLIER_INVOICE_ROW_TYPE_NOTE || row.type === SUPPLIER_INVOICE_ROW_TYPE_REFERENCE;

export const rowTotal = (row: Pick<SupplierInvoiceRowValues, 'quantity' | 'unitPrice' | 'discount' | 'type'>) => {
  if (isTextRow(row)) return 0;
  const price = parseDecimal(row.unitPrice) ?? 0;
  return roundCents((price - (price * (parseDecimal(row.discount) ?? 0)) / 100) * (parseDecimal(row.quantity) ?? 0));
};

/**
 * Totals shown to the user, extra costs included: same computation as the server (SupplierInvoiceTotalsCalculator), change
 * both together. Transport has always VAT, stamp duty and collection costs only with their flag.
 */
export const computeTotals = (
  values: Pick<
    SupplierInvoiceFormValues,
    'rows' | 'btiVat' | 'collectionCosts' | 'stampDuty' | 'transportCosts' | 'hasCollectionCostsVat' | 'hasStampDutyVat'
  >,
  vatTypes: Pick<VatType, 'id' | 'rate'>[],
) => {
  const byRate = new Map<number, number>();
  let rowsNet = 0;
  values.rows.forEach((row) => {
    const total = rowTotal(row);
    const rate = row.vatRate === '' || isTextRow(row) ? 0 : row.vatRate;
    rowsNet += total;
    byRate.set(rate, (byRate.get(rate) ?? 0) + total);
  });
  const rowsVat = [...byRate].reduce((sum, [rate, total]) => sum + roundCents((total * rate) / 100), 0);

  const rate = vatTypes.find((vat) => vat.id === values.btiVat)?.rate ?? 0;
  const transport = parseDecimal(values.transportCosts) ?? 0;
  const stampDuty = parseDecimal(values.stampDuty) ?? 0;
  const collection = parseDecimal(values.collectionCosts) ?? 0;
  const extraGross = roundCents(
    (transport * (100 + rate)) / 100 +
      (stampDuty * (100 + (values.hasStampDutyVat ? rate : 0))) / 100 +
      (collection * (100 + (values.hasCollectionCostsVat ? rate : 0))) / 100,
  );
  const net = roundCents(rowsNet + transport + stampDuty + collection);
  const gross = roundCents(rowsNet + rowsVat + extraGross);
  return { net, gross, vat: roundCents(gross - net), extraNet: transport + stampDuty + collection, extraGross };
};

export const toRowValues = (row: SupplierInvoiceRow): SupplierInvoiceRowValues => ({
  key: newRowKey(),
  type: row.type ?? '',
  productCode: row.productCode ?? '',
  text: decodeRtf(row.description ?? ''),
  originalDescription: row.description ?? null,
  supplierCode: row.supplierCode ?? '',
  serialNumber: row.serialNumber ?? '',
  quantity: toInput(row.quantity),
  unitOfMeasure: row.unitOfMeasure ?? '',
  unitPrice: toInput(row.unitPrice),
  discount: toInput(row.discount),
  vatRate: row.vatRate ?? '',
  referenceId: row.referenceId ?? null,
  referenceYear: row.referenceYear ?? null,
  noteId: row.noteId ?? null,
  anomalous: row.anomalous,
  repair: row.repair,
});

export const newRow = (row: Partial<SupplierInvoiceRowValues>): SupplierInvoiceRowValues => ({
  ...toRowValues({ anomalous: false, repair: false }),
  ...row,
});

export const noteRow = () => newRow({ type: SUPPLIER_INVOICE_ROW_TYPE_NOTE });

export const noteWithAmountRow = (vatRate: number | '') =>
  newRow({ type: SUPPLIER_INVOICE_ROW_TYPE_NOTE_WITH_AMOUNT, quantity: '1', vatRate });

export const newSupplierInvoiceValues = (lookups: SupplierInvoiceLookups): SupplierInvoiceFormValues => {
  const today = format(new Date(), 'yyyy-MM-dd');
  return {
    supplier: null,
    invoiceNumber: '',
    year: today.slice(0, 4),
    supplierInvoiceCode: '',
    invoiceDate: today,
    typeId: lookups.types.find((type) => type.id === 1)?.id ?? '',
    causalId: lookups.causals.find((causal) => causal.id === 1)?.id ?? '',
    paymentConditionId: '',
    btiVat: lookups.vatTypes.find((vat) => vat.isDefault)?.id ?? '',
    activityName: '',
    internalNote: '',
    annotations: '',
    collectionCosts: '0',
    stampDuty: '0',
    transportCosts: '0',
    hasCollectionCostsVat: false,
    hasStampDutyVat: false,
    shouldMoveDepot: false,
    manualTotals: false,
    netTotal: '',
    grossTotal: '',
    vehicleIds: [],
    rows: [],
    documents: [],
    documentsToAdd: [],
    documentsToRemove: [],
    eInvoice: null,
  };
};

export const fromSupplierInvoice = (
  invoice: SupplierInvoice,
  vatTypes: Pick<VatType, 'id' | 'rate'>[],
): SupplierInvoiceFormValues => {
  const values: SupplierInvoiceFormValues = {
    supplier: { id: invoice.supplierId, name: invoice.supplier?.companyName ?? `#${invoice.supplierId}` },
    invoiceNumber: String(invoice.id),
    year: String(invoice.year),
    supplierInvoiceCode: invoice.supplierInvoiceCode,
    invoiceDate: toDateInput(invoice.invoiceDate),
    typeId: invoice.typeId,
    causalId: invoice.causalId,
    paymentConditionId: invoice.paymentConditionId,
    btiVat: invoice.btiVat || '',
    activityName: invoice.activity?.name ?? '',
    internalNote: invoice.internalNote ?? '',
    annotations: invoice.annotations ?? '',
    collectionCosts: toInput(invoice.collectionCosts),
    stampDuty: toInput(invoice.stampDuty),
    transportCosts: toInput(invoice.transportCosts),
    hasCollectionCostsVat: invoice.hasCollectionCostsVat,
    hasStampDutyVat: invoice.hasStampDutyVat,
    shouldMoveDepot: invoice.shouldMoveDepot,
    manualTotals: false,
    netTotal: '',
    grossTotal: '',
    vehicleIds: invoice.vehicleIds ?? [],
    rows: (invoice.products ?? []).map((product) =>
      toRowValues({
        type: product.type,
        productCode: product.materialId,
        description: product.description,
        supplierCode: product.supplierCode,
        serialNumber: product.serialNumber,
        quantity: product.quantity,
        unitOfMeasure: product.unitOfMeasure,
        unitPrice: product.unitPrice,
        discount: product.discount,
        vatRate: product.vatId,
        referenceId: product.referenceId,
        referenceYear: product.referenceYear,
        noteId: product.noteId,
        anomalous: product.anomalous,
        repair: product.repair,
      }),
    ),
    documents: invoice.documents ?? [],
    documentsToAdd: [],
    documentsToRemove: [],
    eInvoice: null,
  };
  // The saved totals stay when they are not the computed ones (typed by hand, or only the total was registered).
  const computed = computeTotals(values, vatTypes);
  const net = roundCents(invoice.bodyNetAmount + computed.extraNet);
  const gross = roundCents(invoice.bodyAmount + computed.extraGross);
  return net === computed.net && gross === computed.gross
    ? values
    : { ...values, manualTotals: true, netTotal: String(net), grossTotal: String(gross) };
};

export const toSaveRequest = (values: SupplierInvoiceFormValues): SupplierInvoiceSaveRequest => ({
  invoiceId: values.invoiceNumber.trim() ? Number(values.invoiceNumber) : null,
  year: Number(values.year),
  supplierId: values.supplier?.id ?? 0,
  supplierInvoiceCode: values.supplierInvoiceCode.trim(),
  invoiceDate: values.invoiceDate,
  paymentConditionId: Number(values.paymentConditionId),
  causalId: Number(values.causalId),
  typeId: Number(values.typeId),
  activityName: values.activityName.trim() || null,
  btiVat: Number(values.btiVat),
  collectionCosts: parseDecimal(values.collectionCosts) ?? 0,
  stampDuty: parseDecimal(values.stampDuty) ?? 0,
  transportCosts: parseDecimal(values.transportCosts) ?? 0,
  hasCollectionCostsVat: values.hasCollectionCostsVat,
  hasStampDutyVat: values.hasStampDutyVat,
  shouldMoveDepot: values.shouldMoveDepot,
  annotations: values.annotations,
  internalNote: values.internalNote.trim() || null,
  netTotal: values.manualTotals ? parseDecimal(values.netTotal) : null,
  grossTotal: values.manualTotals ? parseDecimal(values.grossTotal) : null,
  rows: values.rows.map((row) => {
    const text = isTextRow(row);
    return {
      type: row.type,
      productCode: row.productCode || null,
      description:
        row.originalDescription !== null && decodeRtf(row.originalDescription) === row.text
          ? row.originalDescription
          : row.text,
      supplierCode: row.supplierCode.trim() || null,
      serialNumber: row.serialNumber.trim() || null,
      quantity: text ? null : parseDecimal(row.quantity),
      unitOfMeasure: row.unitOfMeasure || null,
      unitPrice: text ? null : parseDecimal(row.unitPrice),
      discount: text ? null : parseDecimal(row.discount),
      vatRate: text || row.vatRate === '' ? null : row.vatRate,
      referenceId: row.referenceId,
      referenceYear: row.referenceYear,
      noteId: row.noteId,
      anomalous: row.anomalous,
      repair: row.repair,
    };
  }),
  vehicleIds: values.vehicleIds,
  documentsToAdd: values.documentsToAdd.map(({ type, id, year }) => ({ type, id, year })),
  documentsToRemove: values.documentsToRemove.map(({ type, id, year }) => ({ type, id, year })),
  eInvoice: values.eInvoice,
});

export const sameDocument = (a: SupplierInvoiceDocumentKey, b: SupplierInvoiceDocumentKey) =>
  a.type === b.type && a.id === b.id && a.year === b.year;

type DocumentValues = Pick<SupplierInvoiceFormValues, 'rows' | 'documents' | 'documentsToAdd' | 'documentsToRemove'>;

/** A document taken off in this session goes back as it was; a new one is linked on save. */
export const addDocument = (
  values: DocumentValues,
  document: SupplierInvoiceDocument,
  rows: SupplierInvoiceRow[],
): DocumentValues => {
  const wasRemoved = values.documentsToRemove.some((item) => sameDocument(item, document));
  return {
    rows: [...values.rows, ...rows.map(toRowValues)],
    documents: [...values.documents.filter((item) => !sameDocument(item, document)), document],
    documentsToAdd: wasRemoved ? values.documentsToAdd : [...values.documentsToAdd, document],
    documentsToRemove: values.documentsToRemove.filter((item) => !sameDocument(item, document)),
  };
};

/**
 * Takes off a document with its rows. The rows don't say which kind of DDT they come from: when a received DDT and one of
 * ours have the same number and year, the rows of our DDT are the ones after the "NOSTRO DDT" reference.
 */
export const removeDocument = (values: DocumentValues, document: SupplierInvoiceDocumentKey): DocumentValues => {
  const wasAdded = values.documentsToAdd.some((item) => sameDocument(item, document));
  const ambiguous = values.documents.some(
    (item) => item.type !== document.type && item.id === document.id && item.year === document.year,
  );
  let currentType: string | null = null;
  return {
    rows: values.rows.filter((row) => {
      if (row.type === SUPPLIER_INVOICE_ROW_TYPE_REFERENCE)
        currentType = row.text.toUpperCase().includes('NOSTRO DDT') ? 'ddt' : 'received_ddt';
      const isOfDocument = row.referenceId === document.id && row.referenceYear === document.year;
      return !isOfDocument || (ambiguous && currentType !== document.type);
    }),
    documents: values.documents.filter((item) => !sameDocument(item, document)),
    documentsToAdd: values.documentsToAdd.filter((item) => !sameDocument(item, document)),
    documentsToRemove: wasAdded ? values.documentsToRemove : [...values.documentsToRemove, document],
  };
};

/**
 * SetupByEInvoice: header, rows and totals of the file replace the ones of the form; the totals are the ones of the file.
 * The DDTs found are linked, with a reference row.
 */
export const applyEInvoice = (
  values: SupplierInvoiceFormValues,
  preview: SupplierInvoiceEInvoicePreview,
  file: SupplierInvoiceEInvoiceFile,
  supplier: { id: number; name: string },
  lookups: SupplierInvoiceLookups,
): SupplierInvoiceFormValues => {
  const invoiceDate = toDateInput(preview.invoiceDate);
  const type = lookups.types.find((item) => item.id === preview.typeId);
  const replaced = values.documentsToAdd;
  let next: SupplierInvoiceFormValues = {
    ...values,
    supplier,
    supplierInvoiceCode: preview.supplierInvoiceCode,
    invoiceDate,
    year: invoiceDate.slice(0, 4),
    typeId: type?.id ?? values.typeId,
    shouldMoveDepot: type?.shouldMoveDepot ?? values.shouldMoveDepot,
    btiVat: preview.btiVat ?? values.btiVat,
    paymentConditionId: preview.paymentConditionId ?? values.paymentConditionId,
    activityName: preview.activity ?? values.activityName,
    annotations: preview.annotations ?? values.annotations,
    rows: preview.rows.map(toRowValues),
    collectionCosts: '0',
    stampDuty: '0',
    transportCosts: '0',
    manualTotals: true,
    netTotal: String(preview.netTotal),
    grossTotal: String(preview.grossTotal),
    documents: values.documents.filter((document) => !replaced.some((item) => sameDocument(item, document))),
    documentsToAdd: [],
    eInvoice: file,
  };
  preview.documents.forEach((document) => {
    if (next.documents.some((item) => sameDocument(item, document))) return;
    next = {
      ...next,
      ...addDocument(next, document, [
        {
          type: SUPPLIER_INVOICE_ROW_TYPE_REFERENCE,
          description: `RIFERIMENTO DDT ${document.number ?? document.id} DEL ${toDateInput(document.date).split('-').reverse().join('-')}`,
          referenceId: document.id,
          referenceYear: document.year,
          anomalous: false,
          repair: false,
        },
      ]),
    };
  });
  return next;
};

export const isProductRow = (row: Pick<SupplierInvoiceRowValues, 'type'>) =>
  row.type === SUPPLIER_INVOICE_ROW_TYPE_PRODUCT;
