import { describe, expect, it } from 'vitest';
import { QuoteItem, QuoteProductInfo } from '~/types/aries-proxy/quotes';
import { encodeRtfText } from '~/utils/rtf-utils';
import {
  allMounted,
  descriptionHtml,
  descriptionPatch,
  fromItem,
  LotEditorHistory,
  lotEditorReducer,
  LotEditorState,
  LotHeader,
  newNoteRow,
  newProductRow,
  parseNumber,
  replaceProduct,
  snapshotOf,
  toItemRequest,
} from './lotEditorState';

const header: LotHeader = {
  lotName: 'Antintrusione',
  optional: false,
  system: null,
  subscriptionId: null,
  discount: '5',
  hourPrice: '40',
  hourCost: '25',
  vatRate: '22',
  priceType: 0,
  chargePercentage: '0',
  note: '',
  exclusionIds: [],
};

const item = (overrides: Partial<QuoteItem> = {}): QuoteItem => ({
  tabId: 1,
  quoteId: 1,
  year: 2026,
  revisionId: 0,
  lotPosition: 1,
  articleId: 'ART1',
  quantity: 2,
  price: 10,
  cost: 6,
  installationTime: 30,
  hourPrice: 40,
  hourCost: 25,
  shortDescription: encodeRtfText('Sensore volumetrico'),
  locked: false,
  mounted: true,
  type: 'A',
  rowDiscount: 0,
  laborDiscount: 0,
  insertedByUser: 7,
  insertedAt: 1_700_000_000,
  ...overrides,
});

const info: QuoteProductInfo = {
  productCode: 'ART2',
  supplierCode: 'SUP2',
  description: 'Sirena',
  extendedDescription: null,
  measureUnit: 'PZ',
  quantity: 1,
  installationTime: 20,
  internalPrice: 50,
  internalPriceDate: null,
  internalCost: 30,
  standbyAbsorption: 0,
  activeAbsorption: 0,
};

const history = (state: LotEditorState): LotEditorHistory => ({ present: state, past: [] });

describe('rows from and to the API', () => {
  it('keeps the original RTF until the text changes', () => {
    const rtf = '{\\rtf1\\ansi {\\b Sensore} volumetrico\\par}';
    const row = fromItem(item({ shortDescription: rtf }));
    expect(toItemRequest(row).shortDescription).toBe(rtf);
    const edited = toItemRequest({ ...row, description: 'Sensore da esterno' });
    expect(edited.shortDescription).not.toBe(rtf);
    expect(edited.shortDescription).toContain('Sensore da esterno');
  });

  it('reads a product without code as a note with amount', () => {
    expect(fromItem(item({ articleId: '', type: 'A' })).type).toBe('AL');
    expect(toItemRequest(fromItem(item({ articleId: '', type: 'A' }))).articleId).toBeNull();
  });

  it('sends plain notes without amounts or labour', () => {
    const request = toItemRequest(fromItem(item({ type: 'N', articleId: null, price: 99, mounted: true })));
    expect(request.price).toBe(0);
    expect(request.mounted).toBe(false);
  });

  it('parses the Italian decimal comma', () => {
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber('')).toBe(0);
    expect(parseNumber('abc')).toBe(0);
  });
});

describe('new rows', () => {
  it('take the lot conditions and the labour checkbox', () => {
    const row = newProductRow({ header, mounted: true }, info, 55);
    expect(row).toMatchObject({
      type: 'A',
      articleId: 'ART2',
      price: '55',
      cost: '30',
      installationTime: '20',
      hourPrice: '40',
      hourCost: '25',
      rowDiscount: '5',
      mounted: true,
      unitOfMeasure: 'PZ',
    });
  });

  it('replacing a product keeps quantity, discounts and labour', () => {
    const original = { ...fromItem(item()), quantity: '7', rowDiscount: '12', mounted: false };
    const replaced = replaceProduct(original, { header, mounted: true }, info, 55);
    expect(replaced).toMatchObject({
      key: original.key,
      articleId: 'ART2',
      quantity: '7',
      rowDiscount: '12',
      mounted: false,
    });
  });

  it('notes with amount start with labour as the header checkbox', () => {
    expect(newNoteRow({ header, mounted: true }, true).mounted).toBe(true);
    expect(newNoteRow({ header, mounted: true }, false).mounted).toBe(false);
  });
});

describe('lotEditorReducer', () => {
  const rows = [
    fromItem(item({ articleId: 'A' })),
    fromItem(item({ articleId: 'B' })),
    fromItem(item({ articleId: 'C' })),
  ];
  const state: LotEditorState = { header, rows };

  it('moves rows and undoes the move', () => {
    const moved = lotEditorReducer(history(state), { type: 'moveRow', from: 0, to: 2 });
    expect(moved.present.rows.map((row) => row.articleId)).toEqual(['B', 'C', 'A']);
    const undone = lotEditorReducer(moved, { type: 'undo' });
    expect(undone.present.rows.map((row) => row.articleId)).toEqual(['A', 'B', 'C']);
  });

  it('does not record typing in the undo history', () => {
    const typed = lotEditorReducer(history(state), { type: 'updateRow', key: rows[0]!.key, patch: { price: '1' } });
    expect(typed.past).toHaveLength(0);
    const removed = lotEditorReducer(typed, { type: 'removeRows', keys: [rows[1]!.key] });
    expect(removed.present.rows).toHaveLength(2);
    expect(lotEditorReducer(removed, { type: 'undo' }).present.rows).toHaveLength(3);
  });

  it('inserts at an index', () => {
    const note = newNoteRow({ header, mounted: true }, false);
    const inserted = lotEditorReducer(history(state), { type: 'insertRows', index: 1, rows: [note] });
    expect(inserted.present.rows[1]?.key).toBe(note.key);
  });
});

describe('helpers', () => {
  it('derives the labour checkbox from the rows with amounts', () => {
    const rows = [fromItem(item({ mounted: true })), fromItem(item({ type: 'N', articleId: null, mounted: false }))];
    expect(allMounted(rows)).toBe(true);
    expect(allMounted([...rows, fromItem(item({ mounted: false }))])).toBe(false);
  });

  it('snapshots ignore client keys', () => {
    const a: LotEditorState = { header, rows: [fromItem(item())] };
    const b: LotEditorState = { header, rows: [fromItem(item())] };
    expect(snapshotOf(a)).toBe(snapshotOf(b));
  });
});

describe('description editor', () => {
  const delphiRtf = '{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}\\f0\\fs18 Sensore \\b PIR\\b0  per interni\\par}';

  it('shows the loaded RTF with its formatting and sends it back untouched', () => {
    const row = fromItem(item({ shortDescription: delphiRtf }));
    expect(descriptionHtml(row)).toContain('font-weight: bold;');
    expect(descriptionHtml(row)).toContain('PIR');
    expect(toItemRequest(row).shortDescription).toBe(delphiRtf);
  });

  it('takes the RTF written in the editor as the new original', () => {
    const row = fromItem(item({ shortDescription: delphiRtf }));
    const edited = { ...row, ...descriptionPatch('{\\rtf1\\ansi Nuovo \\i testo\\i0\\par}') };
    expect(edited.description).toBe('Nuovo testo');
    expect(toItemRequest(edited).shortDescription).toBe('{\\rtf1\\ansi Nuovo \\i testo\\i0\\par}');
    expect(descriptionHtml(edited)).toContain('font-style: italic;');
  });

  it('escapes plain text descriptions', () => {
    const row = fromItem(item({ shortDescription: 'A <b> & B' }));
    expect(descriptionHtml(row)).not.toContain('<b>');
  });
});
