import ariesServicesClient from '~/clients/aries-services-client';
import {
  InvoiceContactSaveRequest,
  InvoiceInstallment,
  InvoiceInstallmentDetail,
  InvoiceInstallmentKey,
  InvoiceInstallmentSearchRequest,
  InvoiceInstallmentStateRequest,
  InvoiceInstallmentTotals,
  InvoicePaymentChannel,
  InvoicePaymentsPrintRequest,
  InvoicePrepaymentSaveRequest,
  InvoiceReminderRequest,
} from '~/types/aries-proxy/invoice-installments';
import { SearchMetadata } from '~/types/aries-proxy/shared';

const BASE = 'invoice-installment';

const toPath = (key: InvoiceInstallmentKey) => `${BASE}/${key.invoiceYear}/${key.invoiceId}/${key.paymentId}`;

export type InstallmentContactKind = 'communications' | 'reminders';

/** Open states: oldest due date first; paid and all: newest first. */
export const searchInvoiceInstallments = (params: InvoiceInstallmentSearchRequest) =>
  ariesServicesClient.get<{ installments: InvoiceInstallment[] }>(BASE, { params });

export const getInvoiceInstallmentsMetadata = (params: InvoiceInstallmentSearchRequest) =>
  ariesServicesClient.get<SearchMetadata>(`${BASE}/metadata`, { params });

/** Requires the totals permission of the invoices module. */
export const getInvoiceInstallmentsTotals = (params: InvoiceInstallmentSearchRequest) =>
  ariesServicesClient.get<InvoiceInstallmentTotals>(`${BASE}/totals`, { params });

export const getInvoicePaymentChannels = () =>
  ariesServicesClient.get<{ channels: InvoicePaymentChannel[] }>(`${BASE}/channels`);

export const getInvoiceInstallment = (key: InvoiceInstallmentKey) =>
  ariesServicesClient.get<InvoiceInstallmentDetail>(toPath(key));

export const setInvoiceInstallmentState = (key: InvoiceInstallmentKey, data: InvoiceInstallmentStateRequest) =>
  ariesServicesClient.patch<InvoiceInstallmentDetail>(toPath(key), data);

export const setInvoicePaymentCondition = (year: number, id: number, paymentConditionId: number) =>
  ariesServicesClient.put(`${BASE}/${year}/${id}/payment-condition`, { paymentConditionId });

/** Id 0 adds. */
export const saveInvoicePrepayment = (key: InvoiceInstallmentKey, id: number, data: InvoicePrepaymentSaveRequest) =>
  ariesServicesClient.put<InvoiceInstallmentDetail>(`${toPath(key)}/prepayments/${id}`, data);

export const deleteInvoicePrepayment = (key: InvoiceInstallmentKey, id: number) =>
  ariesServicesClient.delete<InvoiceInstallmentDetail>(`${toPath(key)}/prepayments/${id}`);

/** Id 0 adds a communication; the reminders are added by recordInvoiceReminder. */
export const saveInstallmentContact = (
  key: InvoiceInstallmentKey,
  kind: InstallmentContactKind,
  id: number,
  data: InvoiceContactSaveRequest,
) => ariesServicesClient.put<InvoiceInstallmentDetail>(`${toPath(key)}/${kind}/${id}`, data);

export const deleteInstallmentContact = (key: InvoiceInstallmentKey, kind: InstallmentContactKind, id: number) =>
  ariesServicesClient.delete<InvoiceInstallmentDetail>(`${toPath(key)}/${kind}/${id}`);

export const printInvoiceReminder = (data: InvoiceReminderRequest) =>
  ariesServicesClient.post<ArrayBuffer>(`${BASE}/reminder/pdf`, data, { responseType: 'arraybuffer' });

export const recordInvoiceReminder = (data: InvoiceReminderRequest) =>
  ariesServicesClient.post(`${BASE}/reminder`, data);

export const printInvoicePayments = (params: InvoicePaymentsPrintRequest) =>
  ariesServicesClient.get<ArrayBuffer>(`${BASE}/print`, { params, responseType: 'arraybuffer' });
