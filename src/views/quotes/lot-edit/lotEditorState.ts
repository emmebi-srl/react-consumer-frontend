import { Note } from '~/types/aries-proxy/notes';
import {
  QuoteItem,
  QuoteItemCreate,
  QuoteItemType,
  QuoteLot,
  QuoteLotUpdate,
  QuoteProductInfo,
  QuoteRevision,
} from '~/types/aries-proxy/quotes';
import { VatType } from '~/types/aries-proxy/invoices';
import { decodeRtf, encodeRtfText } from '~/utils/rtf-utils';
import { rtfToHtml } from '~/utils/rtf-utils/rtf-html';
import { QuoteRowAmounts } from '../quoteCalculations';

/** A row as edited: numbers stay strings while typing (Italian decimal comma accepted). */
export interface LotRow {
  /** Client id, stable across moves. */
  key: string;
  type: string;
  articleId: string;
  supplierCode: string;
  unitOfMeasure: string;
  description: string;
  /** RTF as loaded: sent back untouched while the text is not edited, so formatting is kept. */
  originalDescriptionRtf: string | null;
  /** Text of {@link originalDescriptionRtf}, decoded once. */
  originalDescriptionText: string;
  quantity: string;
  price: string;
  cost: string;
  installationTime: string;
  hourPrice: string;
  hourCost: string;
  discount: string;
  laborDiscount: string;
  rowDiscount: string;
  mounted: boolean;
  locked: boolean;
  checked: boolean | null;
  noteId: number | null;
  priceListId: number | null;
  vatId: number | null;
  pictureFlag: string | null;
  insertedAt: number | null;
  insertedByUser: number | null;
}

export interface LotSystem {
  id: number;
  name: string;
}

export interface LotHeader {
  lotName: string;
  optional: boolean;
  system: LotSystem | null;
  subscriptionId: number | null;
  /** Discount % proposed for new rows. */
  discount: string;
  hourPrice: string;
  hourCost: string;
  /** VAT rate %. */
  vatRate: string;
  priceType: number;
  /** Mark-up % (cost re-charge) or decimals (formula). */
  chargePercentage: string;
  note: string;
  exclusionIds: number[];
}

export interface LotEditorState {
  header: LotHeader;
  rows: LotRow[];
}

export const parseNumber = (value: string | number | null | undefined) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (!value) return 0;
  const parsed = Number(value.trim().replace(',', '.'));
  return Number.isNaN(parsed) ? 0 : parsed;
};

/** True when the text is not a valid number (an empty field counts as 0). */
export const isInvalidNumber = (value: string) =>
  value.trim() !== '' && Number.isNaN(Number(value.trim().replace(',', '.')));

const toInput = (value?: number | null) => (value === null || value === undefined ? '' : String(value));

let keySequence = 0;
export const newRowKey = () => `row-${Date.now().toString(36)}-${(keySequence++).toString(36)}`;

export const toRowAmounts = (row: LotRow): QuoteRowAmounts => ({
  type: row.type,
  quantity: parseNumber(row.quantity),
  price: parseNumber(row.price),
  cost: parseNumber(row.cost),
  installationTime: parseNumber(row.installationTime),
  hourPrice: parseNumber(row.hourPrice),
  hourCost: parseNumber(row.hourCost),
  mounted: row.mounted,
  discount: parseNumber(row.discount),
  laborDiscount: parseNumber(row.laborDiscount),
  rowDiscount: parseNumber(row.rowDiscount),
});

/** Delphi shows a product row without code as a note with amount. */
const normalizeType = (item: QuoteItem) => {
  const type = (item.type ?? '').trim().toUpperCase();
  if (type === QuoteItemType.Product && !item.articleId?.trim()) return QuoteItemType.NoteWithAmount;
  if (type === QuoteItemType.NoteWithAmount || type === QuoteItemType.Note) return type;
  return QuoteItemType.Product;
};

export const fromItem = (item: QuoteItem): LotRow => ({
  key: newRowKey(),
  type: normalizeType(item),
  articleId: item.articleId?.trim() ?? '',
  supplierCode: item.supplierCode ?? '',
  unitOfMeasure: item.unitOfMeasure ?? '',
  description: decodeRtf(item.shortDescription),
  originalDescriptionRtf: item.shortDescription ?? null,
  originalDescriptionText: decodeRtf(item.shortDescription),
  quantity: toInput(item.quantity),
  price: toInput(item.price),
  cost: toInput(item.cost),
  installationTime: toInput(item.installationTime),
  hourPrice: toInput(item.hourPrice),
  hourCost: toInput(item.hourCost),
  discount: toInput(item.discount),
  laborDiscount: toInput(item.laborDiscount),
  rowDiscount: toInput(item.rowDiscount),
  mounted: item.mounted,
  locked: item.locked,
  checked: item.checked ?? null,
  noteId: item.noteId ?? null,
  priceListId: item.priceListId ?? null,
  vatId: item.vatId ?? null,
  pictureFlag: item.pictureFlag ?? null,
  insertedAt: typeof item.insertedAt === 'number' ? item.insertedAt : null,
  insertedByUser: item.insertedByUser || null,
});

export const fromLot = (lot: QuoteLot, systemName?: string): LotHeader => ({
  lotName: lot.lotName ?? '',
  optional: lot.optional,
  system: lot.systemId ? { id: lot.systemId, name: systemName ?? `Impianto ${lot.systemId}` } : null,
  subscriptionId: lot.subscriptionId || null,
  discount: toInput(lot.discount ?? 0),
  hourPrice: toInput(lot.plannedHours ?? 0),
  hourCost: toInput(lot.costHours ?? 0),
  vatRate: toInput(lot.vatId ?? 0),
  priceType: lot.chargeType ?? 0,
  chargePercentage: toInput(lot.chargePercentage ?? 0),
  note: lot.note ?? '',
  exclusionIds: lot.exclusionIds ?? [],
});

/** Defaults of a new lot: the conditions of the revision (Delphi TFQuoteLotEditor, new lot). */
export const newLotHeader = (revision: QuoteRevision, vatTypes: VatType[], exclusionIds: number[]): LotHeader => ({
  lotName: '',
  optional: false,
  system: null,
  subscriptionId: revision.subscriptionId || null,
  discount: toInput(revision.discountPercent),
  hourPrice: toInput(revision.hourPrice),
  hourCost: toInput(revision.hourCost),
  vatRate: toInput(
    vatTypes.find((vat) => vat.id === revision.vatId)?.rate ?? vatTypes.find((vat) => vat.isDefault)?.rate ?? 22,
  ),
  priceType: revision.markUpType ?? 0,
  chargePercentage: toInput(revision.markUpPercentage ?? 0),
  note: '',
  exclusionIds,
});

/** The conditions that the DEFAULT button reloads from the revision. */
export const revisionConditions = (revision: QuoteRevision, vatTypes: VatType[]): Partial<LotHeader> => {
  const defaults = newLotHeader(revision, vatTypes, []);
  return {
    subscriptionId: defaults.subscriptionId,
    discount: defaults.discount,
    hourPrice: defaults.hourPrice,
    hourCost: defaults.hourCost,
    vatRate: defaults.vatRate,
    priceType: defaults.priceType,
    chargePercentage: defaults.chargePercentage,
  };
};

interface RowContext {
  header: LotHeader;
  /** Labour on for new rows: the state of the "Manodopera" header checkbox. */
  mounted: boolean;
}

const baseRow = (context: RowContext): Omit<LotRow, 'type'> => ({
  key: newRowKey(),
  articleId: '',
  supplierCode: '',
  unitOfMeasure: '',
  description: '',
  originalDescriptionRtf: null,
  originalDescriptionText: '',
  quantity: '1',
  price: '0',
  cost: '0',
  installationTime: '0',
  hourPrice: context.header.hourPrice || '0',
  hourCost: context.header.hourCost || '0',
  discount: '0',
  laborDiscount: '0',
  rowDiscount: '0',
  mounted: false,
  locked: false,
  checked: null,
  noteId: null,
  priceListId: null,
  vatId: parseNumber(context.header.vatRate),
  pictureFlag: null,
  insertedAt: null,
  insertedByUser: null,
});

/** New product row (Delphi TQuoteReviewLotProduct.Create from a product). */
export const newProductRow = (context: RowContext, info: QuoteProductInfo, price: number): LotRow => {
  const extended = info.extendedDescription?.trim() ? info.extendedDescription : null;
  return {
    ...baseRow(context),
    type: QuoteItemType.Product,
    articleId: info.productCode,
    supplierCode: info.supplierCode ?? '',
    unitOfMeasure: info.measureUnit ?? '',
    description: extended ? decodeRtf(extended) : (info.description ?? ''),
    originalDescriptionRtf: extended,
    originalDescriptionText: extended ? decodeRtf(extended) : '',
    quantity: toInput(info.quantity || 1),
    price: toInput(price),
    cost: toInput(info.internalCost),
    installationTime: toInput(info.installationTime),
    rowDiscount: context.header.discount || '0',
    mounted: context.mounted,
    priceListId: 1,
  };
};

/** Empty note, or note with amount. */
export const newNoteRow = (context: RowContext, withAmount: boolean): LotRow => ({
  ...baseRow(context),
  type: withAmount ? QuoteItemType.NoteWithAmount : QuoteItemType.Note,
  quantity: withAmount ? '1' : '0',
  mounted: withAmount && context.mounted,
});

/** Row from a standard text: a note with amount when the text has price, cost or time. */
export const newRowFromNote = (context: RowContext, note: Note): LotRow => {
  const withAmount = !!(note.price || note.cost || note.time);
  return {
    ...newNoteRow(context, withAmount),
    description: decodeRtf(note.notes),
    originalDescriptionRtf: note.notes?.trim() ? note.notes : null,
    originalDescriptionText: note.notes?.trim() ? decodeRtf(note.notes) : '',
    price: toInput(withAmount ? note.price : 0),
    cost: toInput(withAmount ? note.cost : 0),
    installationTime: toInput(withAmount ? note.time : 0),
    noteId: note.id,
  };
};

/** Product replaced in a row: quantity, discounts and labour of the row are kept. */
export const replaceProduct = (row: LotRow, context: RowContext, info: QuoteProductInfo, price: number): LotRow => {
  const fresh = newProductRow(context, info, price);
  return {
    ...fresh,
    key: row.key,
    quantity: row.quantity,
    rowDiscount: row.rowDiscount,
    discount: row.discount,
    laborDiscount: row.laborDiscount,
    mounted: row.mounted,
    hourPrice: row.hourPrice,
    hourCost: row.hourCost,
    insertedAt: row.insertedAt,
    insertedByUser: row.insertedByUser,
  };
};

export const duplicateRow = (row: LotRow): LotRow => ({
  ...row,
  key: newRowKey(),
  insertedAt: null,
  insertedByUser: null,
});

/** RTF sent for the description: the loaded one while its text is unchanged, so the Delphi formatting stays. */
export const descriptionRtf = (row: LotRow) => {
  if (row.originalDescriptionRtf !== null && row.originalDescriptionText === row.description)
    return row.originalDescriptionRtf;
  return row.description ? encodeRtfText(row.description) : '';
};

/** HTML of the description, as shown in the rows and opened in the editor. */
export const descriptionHtml = (row: LotRow) => rtfToHtml(descriptionRtf(row));

/** Row fields for a description written in the editor. */
export const descriptionPatch = (
  rtf: string,
): Pick<LotRow, 'description' | 'originalDescriptionRtf' | 'originalDescriptionText'> => {
  const text = decodeRtf(rtf);
  return { description: text, originalDescriptionRtf: rtf || null, originalDescriptionText: text };
};

export const toItemRequest = (row: LotRow): QuoteItemCreate => {
  const withAmounts = row.type !== QuoteItemType.Note;
  return {
    type: row.type,
    articleId: row.type === QuoteItemType.Product ? row.articleId : null,
    supplierCode: row.supplierCode || null,
    unitOfMeasure: row.unitOfMeasure || null,
    pictureFlag: row.pictureFlag,
    shortDescription: descriptionRtf(row),
    quantity: withAmounts ? parseNumber(row.quantity) : 0,
    price: withAmounts ? parseNumber(row.price) : 0,
    cost: withAmounts ? parseNumber(row.cost) : 0,
    installationTime: withAmounts ? parseNumber(row.installationTime) : 0,
    hourPrice: parseNumber(row.hourPrice),
    hourCost: parseNumber(row.hourCost),
    discount: parseNumber(row.discount),
    laborDiscount: parseNumber(row.laborDiscount),
    rowDiscount: parseNumber(row.rowDiscount),
    mounted: withAmounts && row.mounted,
    locked: row.locked,
    checked: row.checked,
    noteId: row.noteId,
    priceListId: row.priceListId,
    vatId: row.vatId,
    insertedAt: row.insertedAt,
    insertedByUser: row.insertedByUser,
  };
};

export const toLotRequest = (header: LotHeader): QuoteLotUpdate => ({
  lotName: header.lotName.trim(),
  optional: header.optional,
  systemId: header.system?.id ?? 0,
  subscriptionId: header.subscriptionId ?? 0,
  discount: parseNumber(header.discount),
  plannedHours: parseNumber(header.hourPrice),
  costHours: parseNumber(header.hourCost),
  vatId: parseNumber(header.vatRate),
  chargeType: header.priceType,
  chargePercentage: parseNumber(header.chargePercentage),
  note: header.note,
  exclusionIds: header.exclusionIds,
});

/** The "Manodopera" header checkbox: on when every row with amounts has labour (Delphi). */
export const allMounted = (rows: LotRow[]) =>
  rows.filter((row) => row.type !== QuoteItemType.Note).every((row) => row.mounted);

export const someMounted = (rows: LotRow[]) => rows.some((row) => row.type !== QuoteItemType.Note && row.mounted);

/* ---------- Reducer with undo of structural changes ---------- */

export interface LotEditorHistory {
  present: LotEditorState;
  /** Snapshots before structural changes (insert, delete, move, bulk operations), newest last. */
  past: LotEditorState[];
}

export type LotEditorAction =
  | { type: 'reset'; state: LotEditorState }
  | { type: 'setHeader'; patch: Partial<LotHeader> }
  | { type: 'updateRow'; key: string; patch: Partial<LotRow> }
  | { type: 'insertRows'; index: number; rows: LotRow[] }
  | { type: 'replaceRow'; key: string; row: LotRow }
  | { type: 'removeRows'; keys: string[] }
  | { type: 'moveRow'; from: number; to: number }
  | { type: 'mapRows'; map: (row: LotRow) => LotRow; header?: Partial<LotHeader> }
  | { type: 'undo' };

const HISTORY_LIMIT = 50;

const withHistory = (history: LotEditorHistory, present: LotEditorState): LotEditorHistory => ({
  present,
  past: [...history.past, history.present].slice(-HISTORY_LIMIT),
});

export const lotEditorReducer = (history: LotEditorHistory, action: LotEditorAction): LotEditorHistory => {
  const state = history.present;
  switch (action.type) {
    case 'reset':
      return { present: action.state, past: [] };
    case 'setHeader':
      return { ...history, present: { ...state, header: { ...state.header, ...action.patch } } };
    case 'updateRow':
      return {
        ...history,
        present: {
          ...state,
          rows: state.rows.map((row) => (row.key === action.key ? { ...row, ...action.patch } : row)),
        },
      };
    case 'insertRows': {
      const rows = [...state.rows];
      rows.splice(Math.max(0, Math.min(action.index, rows.length)), 0, ...action.rows);
      return withHistory(history, { ...state, rows });
    }
    case 'replaceRow':
      return withHistory(history, {
        ...state,
        rows: state.rows.map((row) => (row.key === action.key ? action.row : row)),
      });
    case 'removeRows':
      return withHistory(history, { ...state, rows: state.rows.filter((row) => !action.keys.includes(row.key)) });
    case 'moveRow': {
      const { from, to } = action;
      if (from === to || from < 0 || from >= state.rows.length) return history;
      const rows = [...state.rows];
      const [moved] = rows.splice(from, 1);
      if (!moved) return history;
      rows.splice(Math.max(0, Math.min(to, rows.length)), 0, moved);
      return withHistory(history, { ...state, rows });
    }
    case 'mapRows':
      return withHistory(history, {
        header: action.header ? { ...state.header, ...action.header } : state.header,
        rows: state.rows.map(action.map),
      });
    case 'undo': {
      const previous = history.past.at(-1);
      if (!previous) return history;
      return { present: previous, past: history.past.slice(0, -1) };
    }
  }
};

/** Comparable form of the state, for the unsaved-changes check (keys are client-only). */
export const snapshotOf = (state: LotEditorState) =>
  JSON.stringify({
    header: { ...state.header, system: state.header.system?.id ?? null },
    rows: state.rows.map((row) => toItemRequest(row)),
  });
