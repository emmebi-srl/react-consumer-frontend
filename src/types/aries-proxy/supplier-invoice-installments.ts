/** One installment of a supplier invoice; `paymentId` is the due date as yyyyMMdd. */
export interface SupplierInvoiceInstallmentKey {
  invoiceId: number;
  invoiceYear: number;
  paymentId: number;
}

export interface SupplierInvoiceInstallment extends SupplierInvoiceInstallmentKey {
  invoiceDate: number;
  supplierId: number;
  /** Number given by the supplier. */
  supplierInvoiceCode?: string | null;
  supplierName?: string | null;
  dueDate: number;
  paymentConditionId: number;
  paymentCondition?: string | null;
  /** "DA DEFINIRE": payments are refused until a final condition is chosen. */
  isTemporaryCondition: boolean;
  paymentTypeId?: number | null;
  paymentType?: string | null;
  invoiceTotal: number;
  amount: number;
  prepaymentsAmount: number;
  /** 0 when paid. */
  remainingAmount: number;
  paidAt?: number | null;
  isOverdue: boolean;
  unsolved: boolean;
  notes?: string | null;
  communicationsCount: number;
}

export interface SupplierInvoiceInstallmentPrepayment {
  prepaymentId: number;
  amount: number;
  date?: number | null;
  paymentTypeId?: number | null;
}

export interface SupplierInvoiceInstallmentContact {
  id: number;
  date?: number | null;
  channelId?: number | null;
  channel?: string | null;
  notes?: string | null;
}

export interface SupplierInvoiceInstallmentDetail {
  installment: SupplierInvoiceInstallment;
  prepayments: SupplierInvoiceInstallmentPrepayment[];
  communications: SupplierInvoiceInstallmentContact[];
}

export type SupplierInvoiceInstallmentState = 'open' | 'overdue' | 'unsolved' | 'paid';

/** Dates (yyyy-MM-dd) on the due date. */
export interface SupplierInvoiceInstallmentSearchRequest {
  state?: SupplierInvoiceInstallmentState;
  search?: string;
  supplierId?: number;
  invoiceId?: number;
  invoiceYear?: number;
  paymentTypeId?: number;
  fromDate?: string;
  toDate?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface SupplierInvoiceInstallmentTotals {
  count: number;
  amount: number;
  remainingAmount: number;
  overdueAmount: number;
}

export interface SupplierInvoicePaymentChannel {
  id: number;
  name: string;
}

export interface SupplierInvoiceInstallmentStateRequest {
  unsolved?: boolean;
  reopen?: boolean;
}

export interface SupplierInvoicePrepaymentSaveRequest {
  amount: number;
  date: string;
  paymentTypeId: number;
}

export interface SupplierInvoiceContactSaveRequest {
  date: string;
  channelId: number;
  notes?: string;
}

/** Dates on the invoice date. status: 0 all, 1 paid, 2 to pay. */
export interface SupplierInvoicePaymentsPrintRequest {
  fromDate: string;
  toDate: string;
  supplier?: string;
  status: number;
  groupBy: 'payment_type' | 'month';
}
