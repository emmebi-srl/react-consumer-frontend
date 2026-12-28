import { format, getUnixTime, parse } from 'date-fns';
import {
  RECEIVED_DDT_ROW_TYPE_NOTE,
  RECEIVED_DDT_ROW_TYPES_OF_DDT,
  RECEIVED_DDT_ROW_TYPES_OF_ORDER,
  ReceivedDdt,
  ReceivedDdtDocument,
  ReceivedDdtDocumentKey,
  ReceivedDdtLookups,
  ReceivedDdtRow,
  ReceivedDdtSaveRequest,
} from '~/types/aries-proxy/received-ddts';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';
import { decodeRtf, encodeRtfText } from '~/utils/rtf-utils';

export interface ReceivedDdtPerson {
  id: number;
  name: string;
}

export interface ReceivedDdtRowValues {
  /** Stable key for the list, rows have no id. */
  key: string;
  productCode: string;
  /** Plain text shown and edited. */
  text: string;
  /** Description as loaded: re-sent as is when the text didn't change, so the Delphi RTF survives. */
  originalDescription: string | null;
  supplierCode: string;
  serialNumber: string;
  quantity: string;
  measureUnit: string;
  price: string;
  discount: string;
  vatRate: number | '';
  depotId: number | '';
  /** Kept as loaded or imported. */
  rowType: string;
  noteId: number | null;
  referenceId: number | null;
  referenceYear: number | null;
  isAnomalous: boolean;
  isRepair: boolean;
  /** Stock of the product in the row depot, when known. */
  stock: number | null;
}

export interface ReceivedDdtFormValues {
  isCustomer: boolean;
  sender: ReceivedDdtPerson | null;
  destinationId: number | '';
  systemId: number | '';
  paymentConditionId: number | '';
  /** Number given by the sender. */
  number: string;
  documentDate: string;
  deliveryMethodId: number | '';
  deliveryCareId: number | '';
  carrierId: number | '';
  causalId: string;
  /** Depot proposed for the new product rows (causale_trasporto.id_maga_default). */
  defaultDepotId: number | '';
  packages: string;
  weight: string;
  transportDate: string;
  transportTime: string;
  pickupDate: string;
  pickupTime: string;
  aspects: number;
  description: string;
  footerNote: string;
  rows: ReceivedDdtRowValues[];
  /** Issued DDTs and supplier orders: the only links the editor can change. */
  documents: ReceivedDdtDocument[];
}

let rowKey = 0;
export const newRowKey = () => `row-${++rowKey}`;

/** Accepts the Italian decimal comma. */
export const parseDecimal = (value: string) => {
  const parsed = Number(value.trim().replace(',', '.'));
  return value.trim() === '' || Number.isNaN(parsed) ? null : parsed;
};

const toInputNumber = (value?: number | null) => (value === null || value === undefined ? '' : String(value));

const formatUnix = (unix: number | null | undefined, pattern: string) =>
  unix ? format(getDateByUnixtimestamp({ unixTimestamp: unix }), pattern) : '';

const toUnix = (date: string, time: string) => {
  if (!date) return null;
  const parsed = parse(`${date} ${time || '00:00'}`, 'yyyy-MM-dd HH:mm', new Date());
  return Number.isNaN(parsed.getTime()) ? null : getUnixTime(parsed);
};

const orNull = <T>(value: T | '') => (value === '' ? null : value);

export const isEditableDocument = (document: ReceivedDdtDocumentKey) =>
  document.type === 'ddt' || document.type === 'supplier_order';

export const isSameDocument = (a: ReceivedDdtDocumentKey, b: ReceivedDdtDocumentKey) =>
  a.type === b.type && a.id === b.id && a.year === b.year;

/** Reference and product rows brought by an imported document. */
export const isRowOfDocument = (
  row: Pick<ReceivedDdtRowValues, 'rowType' | 'referenceId' | 'referenceYear'>,
  document: ReceivedDdtDocumentKey,
) => {
  const types = document.type === 'ddt' ? RECEIVED_DDT_ROW_TYPES_OF_DDT : RECEIVED_DDT_ROW_TYPES_OF_ORDER;
  return types.includes(row.rowType) && row.referenceId === document.id && row.referenceYear === document.year;
};

export const isProductRow = (row: Pick<ReceivedDdtRowValues, 'productCode'>) => !!row.productCode.trim();

export const toRowValues = (row: ReceivedDdtRow): ReceivedDdtRowValues => ({
  key: newRowKey(),
  productCode: row.productCode ?? '',
  text: decodeRtf(row.description),
  originalDescription: row.description ?? null,
  supplierCode: row.supplierCode ?? '',
  serialNumber: row.serialNumber ?? '',
  quantity: toInputNumber(row.quantity),
  measureUnit: row.measureUnit ?? '',
  price: toInputNumber(row.price),
  discount: toInputNumber(row.discount),
  vatRate: row.vatRate ?? '',
  depotId: row.depotId ?? '',
  rowType: row.rowType ?? '',
  noteId: row.noteId ?? null,
  referenceId: row.referenceId ?? null,
  referenceYear: row.referenceYear ?? null,
  isAnomalous: row.isAnomalous,
  isRepair: row.isRepair,
  stock: null,
});

export const emptyNoteRow = (): ReceivedDdtRowValues =>
  toRowValues({ rowType: RECEIVED_DDT_ROW_TYPE_NOTE, price: 0, discount: 0, isAnomalous: false, isRepair: false });

const toRow = (values: ReceivedDdtRowValues): ReceivedDdtRow => {
  const original = values.originalDescription;
  const isRtf = !!original?.trimStart().startsWith('{\\rtf');
  const unchanged = original !== null && decodeRtf(original) === values.text;
  return {
    productCode: values.productCode.trim() || null,
    // Re-encoding drops the Delphi formatting: only when the user changed the text.
    description: unchanged ? original : isRtf ? encodeRtfText(values.text) : values.text,
    supplierCode: values.supplierCode,
    serialNumber: values.serialNumber,
    quantity: parseDecimal(values.quantity),
    measureUnit: values.measureUnit || null,
    price: parseDecimal(values.price) ?? 0,
    discount: parseDecimal(values.discount) ?? 0,
    vatRate: orNull(values.vatRate),
    depotId: orNull(values.depotId),
    rowType: values.rowType,
    noteId: values.noteId,
    referenceId: values.referenceId,
    referenceYear: values.referenceYear,
    isAnomalous: values.isAnomalous,
    isRepair: values.isRepair,
  };
};

/** Quantity by price, less the discount. */
export const getRowTotal = (row: Pick<ReceivedDdtRowValues, 'quantity' | 'price' | 'discount'>) =>
  (parseDecimal(row.quantity) ?? 0) * (parseDecimal(row.price) ?? 0) * (1 - (parseDecimal(row.discount) ?? 0) / 100);

/** A number that is written but can't be read would be saved as empty or 0. */
export const findInvalidNumber = (values: Pick<ReceivedDdtFormValues, 'packages' | 'weight' | 'rows'>) => {
  const isInvalid = (value: string) => value.trim() !== '' && parseDecimal(value) === null;
  if (!/^\d*$/.test(values.packages.trim())) return 'Colli: numero non valido';
  if (isInvalid(values.weight)) return 'Peso: numero non valido';
  const index = values.rows.findIndex((row) => [row.quantity, row.price, row.discount].some(isInvalid));
  return index === -1 ? null : `Riga ${index + 1}: quantità, prezzo o sconto non valido`;
};

/** Id 1 of porto_resa (FRANCO) and trasporto_cura (MITTENTE), preset by the Delphi editor. */
const DEFAULT_DELIVERY_ID = 1;
const defaultDeliveryId = (options: { id: number }[] = []) =>
  options.some((option) => option.id === DEFAULT_DELIVERY_ID) ? DEFAULT_DELIVERY_ID : (options.at(0)?.id ?? '');

/** Defaults of TFReceivedDDTEditor: supplier, today, one package in a box, porto and cura 1. */
export const newReceivedDdtValues = (lookups?: ReceivedDdtLookups): ReceivedDdtFormValues => {
  const causal = lookups?.causals.at(0);
  return {
    isCustomer: false,
    sender: null,
    destinationId: '',
    systemId: '',
    paymentConditionId: '',
    number: '',
    documentDate: format(new Date(), 'yyyy-MM-dd'),
    deliveryMethodId: defaultDeliveryId(lookups?.deliveryMethods),
    deliveryCareId: defaultDeliveryId(lookups?.deliveryCares),
    carrierId: '',
    causalId: causal?.id ?? '',
    defaultDepotId: causal?.defaultDepotId ?? '',
    packages: '1',
    weight: '',
    transportDate: '',
    transportTime: '',
    pickupDate: '',
    pickupTime: '',
    aspects: 8 & (lookups?.availableAspects ?? 0),
    description: '',
    footerNote: '',
    rows: [],
    documents: [],
  };
};

export const fromReceivedDdt = (ddt: ReceivedDdt, lookups: ReceivedDdtLookups): ReceivedDdtFormValues => {
  const isCustomer = !ddt.supplierId;
  const personId = isCustomer ? ddt.customerId : ddt.supplierId;
  const name = isCustomer ? ddt.customerName : ddt.supplierName;
  const causal =
    lookups.causals.find((item) => item.id.toUpperCase() === (ddt.causalId ?? '').toUpperCase()) ?? ddt.causal;
  return {
    isCustomer,
    sender: personId ? { id: personId, name: name ?? `${isCustomer ? 'Cliente' : 'Fornitore'} ${personId}` } : null,
    destinationId: (isCustomer ? ddt.destinationId : ddt.supplierDestinationId) ?? '',
    systemId: ddt.systemId || '',
    paymentConditionId: ddt.paymentConditionId ?? '',
    number: ddt.number ?? '',
    documentDate: formatUnix(ddt.documentDate, 'yyyy-MM-dd'),
    deliveryMethodId: ddt.deliveryMethodId ?? '',
    deliveryCareId: ddt.deliveryCareId ?? '',
    // The empty carrier of Delphi is "none".
    carrierId: lookups.carriers.some((carrier) => carrier.id === ddt.carrierId) ? (ddt.carrierId ?? '') : '',
    causalId: causal?.id ?? ddt.causalId ?? '',
    defaultDepotId: causal?.defaultDepotId ?? '',
    packages: String(ddt.packages),
    weight: ddt.weight ? String(ddt.weight) : '',
    transportDate: formatUnix(ddt.transportStart, 'yyyy-MM-dd'),
    transportTime: formatUnix(ddt.transportStart, 'HH:mm'),
    pickupDate: formatUnix(ddt.pickupDateTime, 'yyyy-MM-dd'),
    pickupTime: formatUnix(ddt.pickupDateTime, 'HH:mm'),
    aspects: ddt.aspects,
    description: ddt.description ?? '',
    footerNote: ddt.footerNote ?? '',
    rows: (ddt.rows ?? []).map(toRowValues),
    documents: (ddt.documents ?? []).filter(isEditableDocument),
  };
};

/** The rows are always sent: the server rewrites them and the triggers move the depots. */
export const toSaveRequest = (values: ReceivedDdtFormValues): ReceivedDdtSaveRequest => {
  const hasCarrier = values.carrierId !== '';
  return {
    isCustomer: values.isCustomer,
    personId: values.sender?.id ?? 0,
    destinationId: values.destinationId === '' ? 0 : values.destinationId,
    systemId: values.isCustomer ? orNull(values.systemId) : null,
    number: values.number.trim(),
    documentDate: values.documentDate,
    paymentConditionId: orNull(values.paymentConditionId),
    deliveryMethodId: orNull(values.deliveryMethodId),
    deliveryCareId: orNull(values.deliveryCareId),
    carrierId: orNull(values.carrierId),
    causalId: values.causalId,
    packages: Number(values.packages) || 0,
    weight: parseDecimal(values.weight),
    transportStart: hasCarrier ? toUnix(values.transportDate, values.transportTime) : null,
    pickupDateTime: hasCarrier ? toUnix(values.pickupDate, values.pickupTime) : null,
    aspects: values.aspects,
    description: values.description,
    footerNote: values.footerNote,
    rows: values.rows.map(toRow),
    documents: values.documents.map(({ type, id, year }) => ({ type, id, year })),
  };
};
