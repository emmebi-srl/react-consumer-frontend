/** One installment of a customer invoice; `paymentId` is the due date as yyyyMMdd. */
export interface InvoiceInstallmentKey {
  invoiceId: number;
  invoiceYear: number;
  paymentId: number;
}

export interface InvoiceInstallment extends InvoiceInstallmentKey {
  invoiceDate: number;
  customerId: number;
  customerName?: string | null;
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
  remindersCount: number;
  communicationsCount: number;
}

export interface InvoiceInstallmentPrepayment {
  prepaymentId: number;
  amount: number;
  date?: number | null;
  paymentTypeId?: number | null;
}

/** Communication, or reminder (without notes). */
export interface InvoiceInstallmentContact {
  id: number;
  date?: number | null;
  channelId?: number | null;
  channel?: string | null;
  notes?: string | null;
}

export interface InvoiceInstallmentDetail {
  installment: InvoiceInstallment;
  prepayments: InvoiceInstallmentPrepayment[];
  communications: InvoiceInstallmentContact[];
  reminders: InvoiceInstallmentContact[];
}

export type InvoiceInstallmentState = 'open' | 'overdue' | 'unsolved' | 'paid';

/** Dates (yyyy-MM-dd) on the due date. */
export interface InvoiceInstallmentSearchRequest {
  state?: InvoiceInstallmentState;
  search?: string;
  customerId?: number;
  invoiceId?: number;
  invoiceYear?: number;
  paymentTypeId?: number;
  fromDate?: string;
  toDate?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface InvoiceInstallmentTotals {
  count: number;
  amount: number;
  remainingAmount: number;
  overdueAmount: number;
}

export interface InvoicePaymentChannel {
  id: number;
  name: string;
}

/** Channel "MAIL" (pervenuta_per). */
export const MAIL_CHANNEL_ID = 2;

export interface InvoiceInstallmentStateRequest {
  unsolved?: boolean;
  reopen?: boolean;
}

export interface InvoicePrepaymentSaveRequest {
  amount: number;
  date: string;
  paymentTypeId: number;
}

export interface InvoiceContactSaveRequest {
  date: string;
  channelId: number;
  notes?: string;
}

export interface InvoiceReminderRequest {
  installments: InvoiceInstallmentKey[];
  includeCommunications: boolean;
  /** Only to record the reminder. */
  date?: string;
  channelId?: number;
  archivePdf?: boolean;
}

/** Dates on the invoice date. status: 0 all, 1 paid, 2 to pay. */
export interface InvoicePaymentsPrintRequest {
  fromDate: string;
  toDate: string;
  customer?: string;
  status: number;
  groupBy: 'payment_type' | 'month';
}
