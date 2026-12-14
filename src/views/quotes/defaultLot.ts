import {
  QuoteDefaultLot,
  QuoteDefaultLotItem,
  QuoteItem,
  QuoteItemType,
  QuoteMarginSetting,
  QuoteProductInfo,
} from '~/types/aries-proxy/quotes';
import { priceByType } from './quoteCalculations';
import { fromItem, LotEditorState, LotHeader, parseNumber } from './lot-edit/lotEditorState';

interface DefaultLotContext {
  /** Conditions of the new lot (from the revision), with its default exclusions. */
  header: LotHeader;
  /** Current products by code: prices are the ones of today, not the ones saved in the default lot. */
  infos: Map<string, QuoteProductInfo>;
  materialSetting: QuoteMarginSetting;
}

const toQuoteItem = (item: QuoteDefaultLotItem): QuoteItem => ({
  tabId: 0,
  quoteId: 0,
  year: 0,
  revisionId: 0,
  lotPosition: 0,
  locked: false,
  rowDiscount: 0,
  laborDiscount: 0,
  insertedByUser: 0,
  ...item,
});

export const defaultLotProductCodes = (lot: QuoteDefaultLot | null | undefined) =>
  (lot?.items ?? []).flatMap((item) => (item.type === QuoteItemType.Product && item.articleId ? [item.articleId] : []));

/**
 * New lot from a default one (Delphi sp_ariesQuoteAddDefaultLot): quantities, texts, times and labour are the saved
 * ones; product prices and costs come from the current lists, hour price, hour cost and discount from the revision.
 * A product no longer in the catalog keeps the saved price.
 */
export const buildLotFromDefault = (lot: QuoteDefaultLot, context: DefaultLotContext): LotEditorState => {
  const { infos, materialSetting } = context;
  const header: LotHeader = {
    ...context.header,
    lotName: lot.name,
    exclusionIds: lot.exclusionIds?.length ? lot.exclusionIds : context.header.exclusionIds,
  };
  const priceContext = {
    priceType: header.priceType,
    chargePercentage: parseNumber(header.chargePercentage),
    materialSetting,
  };

  const rows = (lot.items ?? []).map((item) => {
    const row = fromItem(toQuoteItem(item));
    if (row.type === QuoteItemType.Note) return row;
    const conditions = {
      hourPrice: header.hourPrice || '0',
      hourCost: header.hourCost || '0',
      rowDiscount: header.discount || '0',
      vatId: parseNumber(header.vatRate),
    };
    const info = row.type === QuoteItemType.Product ? infos.get(row.articleId) : undefined;
    if (!info) return { ...row, ...conditions };
    return {
      ...row,
      ...conditions,
      priceListId: 1,
      description: row.description || (info.description ?? ''),
      cost: String(info.internalCost),
      price: String(priceByType(priceContext, info.internalCost, info.internalPrice)),
    };
  });
  return { header, rows };
};

/**
 * Subject of the document from the checked systems and the quote type (Delphi CheckListQuoteDefaultClickCheck):
 * "%I" in the type description is replaced by "A, B E C", otherwise the systems follow the description.
 */
export const composeSubject = (typeDescription: string | null | undefined, systemNames: string[]) => {
  const names =
    systemNames.length > 1
      ? `${systemNames.slice(0, -1).join(', ')} E ${systemNames.at(-1) ?? ''}`
      : (systemNames[0] ?? '');
  const description = typeDescription ?? '';
  const subject = description.includes('%I')
    ? description.replace('%I', () => ` ${names} `)
    : `${description} ${names}`;
  return subject.replace(/\s+/g, ' ').trim();
};

/** Absorption of the products of a lot, at rest and when active. */
export const computeAbsorption = (
  rows: { type: string; articleId: string; quantity: string }[],
  infos: Map<string, QuoteProductInfo>,
) =>
  rows.reduce(
    (total, row) => {
      const info = row.type === QuoteItemType.Product ? infos.get(row.articleId) : undefined;
      if (!info) return total;
      const quantity = parseNumber(row.quantity);
      return {
        standby: total.standby + quantity * info.standbyAbsorption,
        active: total.active + quantity * info.activeAbsorption,
      };
    },
    { standby: 0, active: 0 },
  );
