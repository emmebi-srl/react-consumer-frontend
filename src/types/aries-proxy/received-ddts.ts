import { Carrier, DdtDestination, DdtSystem, DeliveryCare, DeliveryMethod, DepotType, TransportCausal } from './ddts';
import { VatType } from './invoices';
import { PaymentCondition } from './supplier-invoices';

export type ReceivedDdtStatus = 'to_invoice' | 'invoiced' | 'closed';

export type ReceivedDdtSenderType = 'customer' | 'supplier';

/** articoli_ddt_ricevuti.tipo: '' product, 'N' note, and the rows of an imported document (reference + products). */
export const RECEIVED_DDT_ROW_TYPE_NOTE = 'N';
export const RECEIVED_DDT_ROW_TYPES_OF_DDT = ['?', '+'];
export const RECEIVED_DDT_ROW_TYPES_OF_ORDER = ['F', 'O'];

export interface ReceivedDdtRow {
  position?: number;
  productCode?: string | null;
  /** Can be RTF for the note rows written by Delphi. */
  description?: string | null;
  supplierCode?: string | null;
  quantity?: number | null;
  measureUnit?: string | null;
  price: number;
  discount: number;
  serialNumber?: string | null;
  rowType?: string | null;
  noteId?: number | null;
  /** Depot loaded or unloaded by the row, null for the notes. */
  depotId?: number | null;
  referenceId?: number | null;
  referenceYear?: number | null;
  isAnomalous: boolean;
  /** Rate, not id. */
  vatRate?: number | null;
  isRepair: boolean;
}

/** Only issued DDTs and supplier orders are linked by the editor, the others are read only. */
export type ReceivedDdtDocumentType = 'ddt' | 'supplier_order' | 'supplier_invoice' | 'job';

export interface ReceivedDdtDocumentKey {
  type: ReceivedDdtDocumentType;
  id: number;
  year: number;
}

export interface ReceivedDdtDocument extends ReceivedDdtDocumentKey {
  number?: string | null;
  date?: number | null;
  description?: string | null;
  status?: string | null;
}

export interface ReceivedDdt {
  /** Internal number, given by Aries. */
  id: number;
  year: number;
  /** Number given by who sent the DDT. */
  number?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  supplierId?: number | null;
  supplierName?: string | null;
  destinationId?: number | null;
  destination?: DdtDestination | null;
  supplierDestinationId?: number | null;
  supplierDestination?: DdtDestination | null;
  systemId?: number | null;
  systemDescription?: string | null;
  documentDate?: number | null;
  causalId?: string | null;
  causal?: TransportCausal | null;
  status: ReceivedDdtStatus;
  /** At least one row is "problematico". */
  isAnomalous: boolean;
  paymentConditionId?: number | null;
  deliveryMethodId?: number | null;
  deliveryCareId?: number | null;
  carrierId?: number | null;
  transportStart?: number | null;
  pickupDateTime?: number | null;
  packages: number;
  weight?: number | null;
  /** DDT_ASPECTS bit mask. */
  aspects: number;
  description?: string | null;
  footerNote?: string | null;
  hasPdf: boolean;
  invoiceId?: number | null;
  invoiceYear?: number | null;
  /** "rows" include. */
  rows?: ReceivedDdtRow[] | null;
  /** "documents" include. */
  documents?: ReceivedDdtDocument[] | null;
}

export interface ReceivedDdtList {
  receivedDdts: ReceivedDdt[];
}

export interface ReceivedDdtSearchRequest {
  search?: string;
  year?: number;
  status?: ReceivedDdtStatus;
  isAnomalous?: boolean;
  causalId?: string;
  personType?: ReceivedDdtSenderType;
  fromDate?: string;
  toDate?: string;
  includes?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface ReceivedDdtLookups {
  causals: TransportCausal[];
  /** Without the empty one Delphi uses for "none". */
  carriers: Carrier[];
  deliveryMethods: DeliveryMethod[];
  deliveryCares: DeliveryCare[];
  depotTypes: DepotType[];
  paymentConditions: PaymentCondition[];
  vatTypes: VatType[];
  /** DDT_ASPECTS bits that can be saved. */
  availableAspects: number;
}

export interface ReceivedDdtSender {
  paymentConditionId?: number | null;
  customerDestinations?: DdtDestination[] | null;
  supplierDestinations?: DdtDestination[] | null;
  systems?: DdtSystem[] | null;
}

export interface ReceivedDdtDocumentList {
  documents: ReceivedDdtDocument[];
}

export interface ReceivedDdtImport {
  document: ReceivedDdtDocument;
  rows: ReceivedDdtRow[];
}

export interface ReceivedDdtProductDefaults {
  productCode: string;
  description?: string | null;
  supplierCode?: string | null;
  measureUnit?: string | null;
  price: number;
  discount: number;
  vatRate?: number | null;
  /** Null when the product isn't in the depot. */
  stock?: number | null;
}

export interface ReceivedDdtSaveRequest {
  isCustomer: boolean;
  personId: number;
  destinationId: number;
  systemId: number | null;
  number: string;
  /** yyyy-MM-dd */
  documentDate: string;
  paymentConditionId: number | null;
  deliveryMethodId: number | null;
  deliveryCareId: number | null;
  carrierId: number | null;
  causalId: string;
  packages: number;
  weight: number | null;
  /** Unix seconds, saved only with a carrier. */
  transportStart: number | null;
  pickupDateTime: number | null;
  aspects: number;
  description: string;
  footerNote: string;
  rows: ReceivedDdtRow[];
  documents: ReceivedDdtDocumentKey[];
}

export interface ReceivedDdtSaveResult {
  id: number;
  year: number;
  /** The DDT is saved, but its PDF could not follow it. */
  warning?: string | null;
}
