import { VatType } from './invoices';

export interface SupplierInvoiceList {
  supplierInvoices: SupplierInvoice[];
}

export interface SupplierInvoicePeriodicConfigurationList {
  periodicConfigurations: SupplierInvoicePeriodicConfiguration[];
}

export interface SupplierInvoiceStatusList {
  statuses: SupplierInvoiceStatus[];
}

export interface SupplierInvoiceTypeList {
  types: SupplierInvoiceType[];
}

export interface SupplierInvoiceCausalList {
  causals: SupplierInvoiceCausal[];
}

export interface SupplierInvoiceStatus {
  id: number;
  name?: string | null;
  description?: string | null;
  color?: string | null;
}

export interface SupplierInvoiceType {
  id: number;
  name?: string | null;
  description?: string | null;
}

export interface SupplierInvoiceCausal {
  id: number;
  name?: string | null;
  description?: string | null;
}

export interface PaymentCondition {
  id: number;
  name?: string | null;
  description?: string | null;
}

export interface ActivityType {
  id: number;
  name?: string | null;
  description?: string | null;
}

export interface SupplierInvoicePeriodicConfiguration {
  id: number;
  supplierId: number;
  supplier?: Supplier;
  defaultAmount: number;
  useLastSupplierInvoiceAmount: boolean;
  rowDescription?: string | null;
  startDate: string;
  endDate?: string | null;
  periodUnit: SupplierInvoicePeriodicUnit;
  periodInterval: number;
  enabled: boolean;
  insertionDate: string;
  insertionUserId?: number | null;
  updateDate?: string | null;
  updateUserId?: number | null;
}

export type SupplierInvoicePeriodicUnit = 'week' | 'month' | 'year';

export interface SupplierInvoicePeriodicConfigurationCreateRequest {
  supplierId: number;
  defaultAmount: number;
  useLastSupplierInvoiceAmount: boolean;
  rowDescription?: string | null;
  startDate: string;
  endDate?: string | null;
  periodUnit: SupplierInvoicePeriodicUnit;
  periodInterval: number;
  enabled: boolean;
}

export interface SupplierInvoicePeriodicConfigurationUpdateRequest extends Partial<SupplierInvoicePeriodicConfigurationCreateRequest> {}

export interface SupplierInvoicePeriodicConfigurationSearchRequest {
  search?: string;
  supplierId?: number;
  enabled?: boolean;
  includes?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface Supplier {
  id: number;
  companyName?: string | null;
  companyName2?: string | null;
  vatNumber?: string | null;
  fiscalCode?: string | null;
  statusId?: string | null;
  status?: string | null;
  paymentConditionId?: number | null;
  paymentCondition?: string | null;
  supplierTypeId: number;
  supplierType?: string | null;
  supplierCode?: string | null;
}

export interface SupplierInvoice {
  id: number;
  year: number;
  supplierId: number;
  registrationDate: number;
  editDate: number;
  invoiceDate: number;
  paymentConditionId: number;
  annotations?: string | null;
  statusId: number;
  causalId: number;
  internalNote?: string | null;
  typeId: number;
  collectionCosts: number;
  stampDuty: number;
  transportCosts: number;
  received: number;
  paidAt?: string | null;
  means?: number | null;
  isUnsolved: boolean;
  supplierInvoiceCode: string;
  bodyNetAmount: number;
  bodyAmount: number;
  totalAmount: number;
  isScanned: boolean;
  dateChange: string;
  cablesCost: number;
  useAndConsumption: number;
  activityId?: number | null;
  hasCollectionCostsVat: boolean;
  hasStampDutyVat: boolean;
  btiVat: number;
  btiVatValue: number;
  transmissionFormat?: string | null;
  recipientCode?: string | null;
  recipientPec?: string | null;
  progressiveSending?: string | null;
  eInvoiceType?: string | null;
  documentSource?: string | null;
  eInvoiceFileName?: string | null;
  periodicConfigurationId?: number | null;
  supplier?: Supplier;
  status?: SupplierInvoiceStatus;
  type?: SupplierInvoiceType;
  causal?: SupplierInvoiceCausal;
  paymentCondition?: PaymentCondition;
  activity?: ActivityType;
  products?: SupplierInvoiceProduct[];
  shouldMoveDepot: boolean;
  /** Includes "documents" and "vehicles", detail only. */
  documents?: SupplierInvoiceDocument[];
  vehicleIds?: number[];
}

/** DDT received from the supplier, or our DDT to the supplier (goods given back). */
export type SupplierInvoiceDocumentType = 'received_ddt' | 'ddt';

export interface SupplierInvoiceDocumentKey {
  type: SupplierInvoiceDocumentType;
  id: number;
  year: number;
}

export interface SupplierInvoiceDocument extends SupplierInvoiceDocumentKey {
  number?: string | null;
  date?: number | null;
  causal?: string | null;
  address?: string | null;
}

/** fornfattura_articoli.tipo. */
export const SUPPLIER_INVOICE_ROW_TYPE_NOTE = 'N';
export const SUPPLIER_INVOICE_ROW_TYPE_NOTE_WITH_AMOUNT = '';
export const SUPPLIER_INVOICE_ROW_TYPE_PRODUCT = '0';
export const SUPPLIER_INVOICE_ROW_TYPE_REFERENCE = '?';
export const SUPPLIER_INVOICE_ROW_TYPE_DDT = '+';

export interface SupplierInvoiceRow {
  type?: string | null;
  productCode?: string | null;
  description?: string | null;
  supplierCode?: string | null;
  serialNumber?: string | null;
  quantity?: number | null;
  unitOfMeasure?: string | null;
  unitPrice?: number | null;
  discount?: number | null;
  vatRate?: number | null;
  referenceId?: number | null;
  referenceYear?: number | null;
  noteId?: number | null;
  anomalous: boolean;
  repair: boolean;
}

export interface SupplierInvoiceLookups {
  types: { id: number; name?: string | null; shouldMoveDepot: boolean }[];
  causals: SupplierInvoiceCausal[];
  vatTypes: VatType[];
  paymentConditions: PaymentCondition[];
  activities: ActivityType[];
  vehicles: { id: number; plate?: string | null; name?: string | null }[];
  warnCollectionCosts: boolean;
}

/** Uploaded file (base64 content), or received by SDICoop (receivedId). */
export interface SupplierInvoiceEInvoiceFile {
  fileName?: string;
  content?: string;
  receivedId?: string;
  /** A file can have more than one invoice. */
  bodyIndex: number;
}

/** Electronic invoice rendered by the server with the official stylesheet. */
export interface SupplierInvoiceEInvoiceHtml {
  fileName: string;
  html: string;
}

/** Electronic invoice to show: of a registered invoice, or a file not saved yet (key: one per chosen file). */
export type SupplierEInvoiceSource =
  { type: 'invoice'; year: number; id: number } | { type: 'file'; file: SupplierInvoiceEInvoiceFile; key: number };

export interface SupplierInvoiceEInvoicePreviewRequest extends SupplierInvoiceEInvoiceFile {
  supplierId?: number;
  /** Invoice being edited. */
  invoiceId?: number;
  invoiceYear?: number;
}

export interface SupplierInvoiceNewSupplier {
  companyName?: string | null;
  vatNumber?: string | null;
  fiscalCode?: string | null;
  address?: string | null;
  streetNumber?: string | null;
  postalCode?: string | null;
  city?: string | null;
  paymentConditionId?: number | null;
}

export interface SupplierInvoiceEInvoicePreview {
  fileName: string;
  bodiesCount: number;
  bodyIndex: number;
  supplierId?: number | null;
  supplierName?: string | null;
  newSupplier?: SupplierInvoiceNewSupplier | null;
  supplierInvoiceCode: string;
  invoiceDate: number;
  typeId?: number | null;
  annotations?: string | null;
  /** Of the supplier. */
  paymentConditionId?: number | null;
  activity?: string | null;
  btiVat?: number | null;
  netTotal: number;
  grossTotal: number;
  rows: SupplierInvoiceRow[];
  documents: SupplierInvoiceDocument[];
  attachments: string[];
  existingInvoiceId?: number | null;
  existingInvoiceYear?: number | null;
  warnings: string[];
}

export interface SupplierInvoiceReceived {
  id: string;
  fileName: string;
  receivedAt: number;
  supplierName?: string | null;
  number?: string | null;
  date?: number | null;
  totalAmount?: number | null;
  error?: string | null;
}

export interface SupplierInvoiceProductDefaults {
  productCode: string;
  description?: string | null;
  supplierCode?: string | null;
  unitOfMeasure?: string | null;
  unitPrice: number;
  discount: number;
  supplierNetPrice?: number | null;
  internalCost?: number | null;
  internalPrice?: number | null;
  lastCost?: number | null;
}

export interface SupplierInvoiceSaveRequest {
  invoiceId: number | null;
  year: number;
  supplierId: number;
  supplierInvoiceCode: string;
  invoiceDate: string;
  paymentConditionId: number;
  causalId: number;
  typeId: number;
  activityName: string | null;
  btiVat: number;
  collectionCosts: number;
  stampDuty: number;
  transportCosts: number;
  hasCollectionCostsVat: boolean;
  hasStampDutyVat: boolean;
  shouldMoveDepot: boolean;
  annotations: string;
  internalNote: string | null;
  /** Typed totals, extra costs included; null = computed from the rows. */
  netTotal: number | null;
  grossTotal: number | null;
  rows: SupplierInvoiceRow[];
  vehicleIds: number[];
  documentsToAdd: SupplierInvoiceDocumentKey[];
  documentsToRemove: SupplierInvoiceDocumentKey[];
  eInvoice: SupplierInvoiceEInvoiceFile | null;
}

export interface SupplierInvoiceSaveResult {
  id: number;
  year: number;
  warnings: string[];
}

export interface SupplierInvoicePriceReviewItem {
  productCode: string;
  description?: string | null;
  supplierCode?: string | null;
  newCost: number;
  currentCost?: number | null;
  currentCostDate?: number | null;
  isCostNewer: boolean;
  currentPrice?: number | null;
  markup?: number | null;
  proposedPrice?: number | null;
  needsCost: boolean;
  needsPrice: boolean;
}

export interface SupplierInvoicePreferredSupplier {
  productCode: string;
  description?: string | null;
  currentSupplierId?: number | null;
  currentSupplier?: string | null;
}

export interface SupplierInvoicePriceReview {
  prices: SupplierInvoicePriceReviewItem[];
  preferredSuppliers: SupplierInvoicePreferredSupplier[];
}

export interface SupplierInvoicePriceDecision {
  productCode: string;
  cost?: number | null;
  price?: number | null;
  dismissCost: boolean;
  dismissPrice: boolean;
}

export interface SupplierInvoiceAttachment {
  id: number;
  name: string;
  format?: string | null;
  description?: string | null;
}

export interface SupplierInvoiceProduct {
  invoiceId: number;
  year: number;
  tabId: number;
  description?: string | null;
  unitOfMeasure?: string | null;
  quantity?: number | null;
  unitPrice?: number | null;
  discount?: number | null;
  cost?: number | null;
  serialNumber?: string | null;
  materialId?: string | null;
  vatId?: number | null;
  supplierCode?: string | null;
  referenceYear?: number | null;
  referenceId?: number | null;
  type?: string | null;
  anomalous: boolean;
  corrected: boolean;
  noteId?: number | null;
  corrected2: boolean;
  repair: boolean;
}

/** "Aperti" tab of the list: In attesa di pagamento, Non pagata (stato_fattura), i.e. not Pagata (Prefattura is only for customer invoices). */
export const SUPPLIER_INVOICE_OPEN_STATUS_IDS = [1, 4];

export interface SupplierInvoiceSearchRequest {
  search?: string;
  year?: number;
  supplierId?: number;
  statusId?: number;
  /** Any of these statuses (query string statusIds=1&statusIds=2). */
  statusIds?: number[];
  typeId?: number;
  causalId?: number;
  fromDate?: string;
  toDate?: string;
  includes?: string;
  pageIndex?: number;
  pageSize?: number;
}

/** A product of the invoice without production cost type: asked after the save. */
export interface SupplierInvoiceProductionCostReviewItem {
  productCode: string;
  description?: string | null;
  supplierCode?: string | null;
}

export interface SupplierInvoiceProductionCostReview {
  products: SupplierInvoiceProductionCostReviewItem[];
}

export interface SupplierInvoiceProductionCostDecision {
  productCode: string;
  productionCostTypeId: number;
}

/** Totals of the supplier invoices of a search, with collection, stamp duty and transport costs. */
export interface SupplierInvoiceSearchTotals {
  count: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
}
