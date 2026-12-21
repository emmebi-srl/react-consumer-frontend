import { Customer, CustomerDestination } from './customers';
import { VatType } from './invoices';
import { Subscription } from './subscriptions';

export interface QuoteList {
  quotes: Quote[];
}

export interface QuoteStatusList {
  statuses: QuoteStatus[];
}

export interface QuoteStatus {
  id: number;
  name: string;
  description?: string | null;
  color: string;
  priority: number;
  locked: boolean;
  resetReminder: boolean;
}

export interface QuoteTypeList {
  types: QuoteType[];
}

export interface QuoteType {
  id: number;
  name: string;
  description?: string | null;
  contractTypeId?: number | null;
}

export interface QuoteRevisionList {
  revisions: QuoteRevision[];
}

export interface QuoteLotList {
  lots: QuoteLot[];
}

export interface QuoteItemList {
  items: QuoteItem[];
}

export interface Quote {
  id: number;
  year: number;
  revisionId?: number | null;
  createdAt: number;
  status?: QuoteStatus;
  statusId?: number | null;
  note?: string | null;
  quoteTypeId: number;
  quoteType?: QuoteType;
  typeId?: number | null;
  agentId?: number | null;
  userId?: number | null;
  forEmployeeId?: number | null;
  fromEmployeeId?: number | null;
  reportedBy?: string | null;
  sentDate?: number | null;
  reminderCheck: boolean;
  firstReminderSentAt?: number | null;
  secondReminderSentAt?: number | null;
  revisions?: QuoteRevision[];
}

export interface QuoteRevision {
  id: number;
  quoteId: number;
  year: number;
  printed: boolean;
  sent: boolean;
  /** Only with the `revisions.locked` include, or when reading revisions directly: a later revision or a job exists. */
  locked?: boolean;
  createdAt?: number | null;
  revisionDate?: number | null;
  priceListId?: number | null;
  discountPercent: number;
  hourPrice: number;
  hourCost: number;
  vatId: number;
  body?: string | null;
  courtesy?: string | null;
  subject?: string | null;
  note?: string | null;
  subscriptionId?: number | null;
  siteIn?: string | null;
  referenceId?: number | null;
  customerId?: number | null;
  destinationId?: number | null;
  markUpType?: number | null;
  markUpPercentage?: number | null;
  bodyRtf?: string | null;
  customer?: Customer;
  destination?: CustomerDestination;
  lots?: QuoteLot[];
}

export interface QuoteLot {
  position: number;
  quoteId: number;
  revisionId: number;
  year: number;
  lotId: number;
  lotName?: string | null;
  note?: string | null;
  preface?: string | null;
  systemId?: number | null;
  subscriptionId?: number | null;
  /** Discount % proposed for new rows (`scon`). */
  discount?: number | null;
  /** Hour price of labour (`ora_p`). */
  plannedHours?: number | null;
  /** Hour cost of labour (`ora_c`). */
  costHours?: number | null;
  optional: boolean;
  /** VAT rate of the lot (`iv_lot`): the percentage, not a VAT type id. */
  vatId?: number | null;
  /** How prices of new products are computed: see {@link QuotePriceType}. */
  chargeType?: number | null;
  /** Mark-up % (type 1) or decimals of the formula (type 2). */
  chargePercentage?: number | null;
  /** Exclusions printed under the lot (`lotto_esclusioni`), only when reading a single lot. */
  exclusionIds?: number[];
  items?: QuoteItem[];
}

export interface QuoteItem {
  tabId: number;
  quoteId: number;
  year: number;
  revisionId: number;
  lotPosition: number;
  articleId?: string | null;
  quantity?: number | null;
  supplierCode?: string | null;
  unitOfMeasure?: string | null;
  pictureFlag?: string | null;
  price?: number | null;
  cost?: number | null;
  installationTime?: number | null;
  hourPrice?: number | null;
  hourCost?: number | null;
  shortDescription?: string | null;
  priceListId?: number | null;
  locked: boolean;
  mounted: boolean;
  type?: string | null;
  discount?: number | null;
  vatId?: number | null;
  rowDiscount: number;
  laborDiscount: number;
  checked?: boolean | null;
  noteId?: number | null;
  insertedAt?: number | null;
  insertedByUser: number;
}

/** "Aperti" tab of the list: In attesa, Non specificato, Da visionare (stato_preventivo), i.e. not Accettato, Perso, Finito. */
export const QUOTE_OPEN_STATUS_IDS = [3, 4, 5];

export interface QuoteSearchRequest {
  search?: string;
  year?: number;
  statusId?: number;
  /** Any of these statuses (query string statusIds=1&statusIds=2). */
  statusIds?: number[];
  typeId?: number;
  quoteTypeId?: number;
  fromDate?: string;
  toDate?: string;
  includes?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface QuoteCreate {
  id?: number;
  year: number;
  revisionId?: number | null;
  createdAt?: string;
  statusId?: number | null;
  note?: string | null;
  quoteTypeId: number;
  typeId?: number | null;
  agentId?: number | null;
  userId?: number | null;
  forEmployeeId?: number | null;
  fromEmployeeId?: number | null;
  reportedBy?: string | null;
  sentDate?: string | null;
  reminderCheck?: boolean;
  firstReminderSentAt?: string | null;
  secondReminderSentAt?: string | null;
}

export interface QuoteUpdate {
  revisionId?: number | null;
  createdAt?: string;
  statusId?: number | null;
  note?: string | null;
  quoteTypeId?: number | null;
  typeId?: number | null;
  agentId?: number | null;
  userId?: number | null;
  forEmployeeId?: number | null;
  fromEmployeeId?: number | null;
  reportedBy?: string | null;
  sentDate?: string | null;
  reminderCheck?: boolean | null;
  firstReminderSentAt?: string | null;
  secondReminderSentAt?: string | null;
}

export interface QuoteRevisionCreate {
  id?: number;
  printed?: boolean;
  sent?: boolean;
  createdAt?: string | null;
  revisionDate?: string | null;
  priceListId?: number | null;
  discountPercent: number;
  hourPrice: number;
  hourCost: number;
  vatId: number;
  body?: string | null;
  courtesy?: string | null;
  subject?: string | null;
  note?: string | null;
  subscriptionId?: number | null;
  siteIn?: string | null;
  referenceId?: number | null;
  customerId?: number | null;
  destinationId?: number | null;
  markUpType?: number | null;
  markUpPercentage?: number | null;
  bodyRtf?: string | null;
}

export interface QuoteRevisionUpdate {
  printed?: boolean;
  sent?: boolean;
  createdAt?: string | null;
  revisionDate?: string | null;
  priceListId?: number | null;
  discountPercent?: number;
  hourPrice?: number;
  hourCost?: number;
  vatId?: number;
  body?: string | null;
  courtesy?: string | null;
  subject?: string | null;
  note?: string | null;
  subscriptionId?: number | null;
  siteIn?: string | null;
  referenceId?: number | null;
  customerId?: number | null;
  destinationId?: number | null;
  markUpType?: number | null;
  markUpPercentage?: number | null;
  bodyRtf?: string | null;
}

export interface QuoteLotCreate {
  position?: number;
  lotId?: number | null;
  lotName?: string | null;
  note?: string | null;
  preface?: string | null;
  systemId?: number | null;
  subscriptionId?: number | null;
  discount?: number | null;
  plannedHours?: number | null;
  costHours?: number | null;
  optional?: boolean;
  vatId?: number | null;
  chargeType?: number | null;
  chargePercentage?: number | null;
  /** Omitted: the default exclusions of the quote type. */
  exclusionIds?: number[];
}

export interface QuoteLotUpdate {
  lotId?: number | null;
  lotName?: string | null;
  note?: string | null;
  preface?: string | null;
  systemId?: number | null;
  subscriptionId?: number | null;
  discount?: number | null;
  plannedHours?: number | null;
  costHours?: number | null;
  optional?: boolean;
  vatId?: number | null;
  chargeType?: number | null;
  chargePercentage?: number | null;
  /** Omitted: unchanged. */
  exclusionIds?: number[];
}

export interface QuoteItemCreate {
  tabId?: number;
  articleId?: string | null;
  quantity?: number | null;
  supplierCode?: string | null;
  unitOfMeasure?: string | null;
  pictureFlag?: string | null;
  price?: number | null;
  cost?: number | null;
  installationTime?: number | null;
  hourPrice?: number | null;
  hourCost?: number | null;
  shortDescription?: string | null;
  priceListId?: number | null;
  locked?: boolean;
  mounted?: boolean;
  type?: string | null;
  discount?: number | null;
  vatId?: number | null;
  rowDiscount?: number | null;
  laborDiscount?: number | null;
  checked?: boolean | null;
  noteId?: number | null;
  /** Unix seconds (as read) or a date string. */
  insertedAt?: number | string | null;
  insertedByUser?: number | null;
}

export interface QuoteItemUpdate {
  articleId?: string | null;
  quantity?: number | null;
  supplierCode?: string | null;
  unitOfMeasure?: string | null;
  pictureFlag?: string | null;
  price?: number | null;
  cost?: number | null;
  installationTime?: number | null;
  hourPrice?: number | null;
  hourCost?: number | null;
  shortDescription?: string | null;
  priceListId?: number | null;
  locked?: boolean;
  mounted?: boolean;
  type?: string | null;
  discount?: number | null;
  vatId?: number | null;
  rowDiscount?: number | null;
  laborDiscount?: number | null;
  checked?: boolean | null;
  noteId?: number | null;
  /** Unix seconds (as read) or a date string. */
  insertedAt?: number | string | null;
  insertedByUser?: number | null;
}

/** Saves every row of a lot at once, in the given order. */
export interface QuoteItemReplaceRequest {
  items: QuoteItemCreate[];
}

/** Row types of `preventivo_lotti_prodotti.tipo`. */
export const QuoteItemType = {
  /** Product (an empty code is shown as a note with amount, as in Delphi). */
  Product: 'A',
  /** Free text with price, cost and installation time. */
  NoteWithAmount: 'AL',
  /** Free text only. */
  Note: 'N',
} as const;
export type QuoteItemTypeValue = (typeof QuoteItemType)[keyof typeof QuoteItemType];

/** `ric_tip` / `tipo_ricar`: how the price of a new product is computed. */
export const QuotePriceType = {
  /** Internal price list (list 2). */
  PriceList: 0,
  /** Cost + mark-up %. */
  CostMarkUp: 1,
  /** Cost re-charged with the margin analysis parameters (material), rounded to the given decimals. */
  Formula: 2,
} as const;
export type QuotePriceTypeValue = (typeof QuotePriceType)[keyof typeof QuotePriceType];

/** `preventivo_confcost.id_categoria`. */
export const QuoteMarginCategory = {
  Material: 1,
  Labor: 2,
} as const;

/** `tipo_intprev`: quote type shown in the list (NUOVO, AMPLIAMENTO…), i.e. `Quote.quoteTypeId`. */
export interface QuoteInterventionType {
  id: number;
  name: string;
  description?: string | null;
}

/** `esclusioni`: what the lot does not include, printed under it. */
export interface QuoteExclusion {
  id: number;
  name: string;
}

/** Margin analysis parameters of a category (`preventivo_confcost`). */
export interface QuoteMarginSetting {
  categoryId: number;
  fixedCostsPercentage: number;
  profitPercentage: number;
  agentsPercentage: number;
  salePercentage: number;
  firstFactor: number;
  secondFactor: number;
}

export type QuoteMarginSettingSave = Omit<QuoteMarginSetting, 'categoryId'>;

/** Lookups of the revision and lot editors, in one call. */
export interface QuoteEditorOptions {
  vatTypes: VatType[];
  subscriptions: Subscription[];
  interventionTypes: QuoteInterventionType[];
  exclusions: QuoteExclusion[];
  marginSettings: QuoteMarginSetting[];
  /** "Impianti predefiniti" that can be checked on a revision. */
  defaultSystems: QuoteDefaultSystem[];
  /** Default lot of each system by quote type. */
  defaultSystemLots: QuoteDefaultSystemLot[];
}

/** What a new product row needs: internal price (list 2) and cost (list 1), installation time, description. */
export interface QuoteProductInfo {
  productCode: string;
  supplierCode?: string | null;
  description?: string | null;
  /** 'GENERALE' note of the product (RTF), used as row description when present. */
  extendedDescription?: string | null;
  measureUnit?: string | null;
  /** Sale multiplier, or 1. */
  quantity: number;
  /** Minutes. */
  installationTime: number;
  internalPrice: number;
  /** Unix seconds. */
  internalPriceDate?: number | null;
  internalCost: number;
  /** Absorption of one piece at rest and when active, in the unit of the product sheet. */
  standbyAbsorption: number;
  activeAbsorption: number;
}

export interface QuoteProductInfoList {
  products: QuoteProductInfo[];
}

export interface QuoteDefaultSystem {
  id: number;
  name: string;
}

export interface QuoteDefaultSystemLot {
  systemId: number;
  quoteTypeId: number;
  lotId: number;
}

/** Row of a default lot: the quote row fields it keeps. */
export interface QuoteDefaultLotItem {
  type: string;
  articleId?: string | null;
  supplierCode?: string | null;
  quantity?: number | null;
  unitOfMeasure?: string | null;
  price?: number | null;
  cost?: number | null;
  installationTime?: number | null;
  hourPrice?: number | null;
  hourCost?: number | null;
  /** RTF. */
  shortDescription?: string | null;
  mounted: boolean;
  noteId?: number | null;
}

/** "Lotto predefinito": a saved lot to start new ones from. */
export interface QuoteDefaultLot {
  id: number;
  name: string;
  description?: string | null;
  locked: boolean;
  rowCount: number;
  /** Only when read by id. */
  exclusionIds?: number[];
  items?: QuoteDefaultLotItem[];
}

export interface QuoteDefaultLotList {
  defaultLots: QuoteDefaultLot[];
}

/** Creates the default lot with this name, or overwrites it. */
export interface QuoteDefaultLotSave {
  name: string;
  exclusionIds: number[];
  items: QuoteItemCreate[];
}

/** Where a PDF is printed, relative to its lot. */
export const QuoteLotPdfPosition = { Before: 1, After: 2 } as const;

export interface QuoteLotPdf {
  position: number;
  fileName: string;
  /** False when the file is no longer in the folder. */
  available: boolean;
}

export interface QuoteLotPdfList {
  pdfs: QuoteLotPdf[];
}

/** A file of the quote folder; `path` is its key. */
export interface QuoteFile {
  path: string;
  name: string;
  size: number;
  /** Unix seconds. */
  modifiedAt: number;
}

export interface QuoteFileList {
  folderName?: string | null;
  files: QuoteFile[];
}

export type CustomerDocumentKind = 'quote' | 'report' | 'ddt' | 'invoice' | 'ticket' | 'job' | 'contract';

export interface CustomerDocument {
  kind: CustomerDocumentKind;
  id: number;
  year?: number | null;
  /** Revision of a quote, number of a report or ticket. */
  number?: string | null;
  /** Unix seconds. */
  date?: number | null;
  title: string;
  detail: string;
}

export interface CustomerDocumentList {
  documents: CustomerDocument[];
}

/** Totals of the quotes of a search, on their current revision. */
export interface QuoteSearchTotals {
  materialPrice: number;
  materialCost: number;
  workPrice: number;
  workCost: number;
}
