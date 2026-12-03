import ariesServicesClient from '~/clients/aries-services-client';
import {
  SupplierInvoiceContactSaveRequest,
  SupplierInvoiceInstallment,
  SupplierInvoiceInstallmentDetail,
  SupplierInvoiceInstallmentKey,
  SupplierInvoiceInstallmentSearchRequest,
  SupplierInvoiceInstallmentStateRequest,
  SupplierInvoiceInstallmentTotals,
  SupplierInvoicePaymentChannel,
  SupplierInvoicePaymentsPrintRequest,
  SupplierInvoicePrepaymentSaveRequest,
} from '~/types/aries-proxy/supplier-invoice-installments';
import { SearchMetadata } from '~/types/aries-proxy/shared';

const BASE = 'supplier-invoice-installment';

const toPath = (key: SupplierInvoiceInstallmentKey) => `${BASE}/${key.invoiceYear}/${key.invoiceId}/${key.paymentId}`;

/** Open states: oldest due date first; paid and all: newest first. */
export const searchSupplierInvoiceInstallments = (params: SupplierInvoiceInstallmentSearchRequest) =>
  ariesServicesClient.get<{ installments: SupplierInvoiceInstallment[] }>(BASE, { params });

export const getSupplierInvoiceInstallmentsMetadata = (params: SupplierInvoiceInstallmentSearchRequest) =>
  ariesServicesClient.get<SearchMetadata>(`${BASE}/metadata`, { params });

/** Requires the totals permission of the invoices module. */
export const getSupplierInvoiceInstallmentsTotals = (params: SupplierInvoiceInstallmentSearchRequest) =>
  ariesServicesClient.get<SupplierInvoiceInstallmentTotals>(`${BASE}/totals`, { params });

export const getSupplierInvoicePaymentChannels = () =>
  ariesServicesClient.get<{ channels: SupplierInvoicePaymentChannel[] }>(`${BASE}/channels`);

export const getSupplierInvoiceInstallment = (key: SupplierInvoiceInstallmentKey) =>
  ariesServicesClient.get<SupplierInvoiceInstallmentDetail>(toPath(key));

export const setSupplierInvoiceInstallmentState = (
  key: SupplierInvoiceInstallmentKey,
  data: SupplierInvoiceInstallmentStateRequest,
) => ariesServicesClient.patch<SupplierInvoiceInstallmentDetail>(toPath(key), data);

export const setSupplierInvoicePaymentCondition = (year: number, id: number, paymentConditionId: number) =>
  ariesServicesClient.put(`${BASE}/${year}/${id}/payment-condition`, { paymentConditionId });

/** Id 0 adds. */
export const saveSupplierInvoicePrepayment = (
  key: SupplierInvoiceInstallmentKey,
  id: number,
  data: SupplierInvoicePrepaymentSaveRequest,
) => ariesServicesClient.put<SupplierInvoiceInstallmentDetail>(`${toPath(key)}/prepayments/${id}`, data);

export const deleteSupplierInvoicePrepayment = (key: SupplierInvoiceInstallmentKey, id: number) =>
  ariesServicesClient.delete<SupplierInvoiceInstallmentDetail>(`${toPath(key)}/prepayments/${id}`);

/** Id 0 adds. */
export const saveSupplierInvoiceCommunication = (
  key: SupplierInvoiceInstallmentKey,
  id: number,
  data: SupplierInvoiceContactSaveRequest,
) => ariesServicesClient.put<SupplierInvoiceInstallmentDetail>(`${toPath(key)}/communications/${id}`, data);

export const deleteSupplierInvoiceCommunication = (key: SupplierInvoiceInstallmentKey, id: number) =>
  ariesServicesClient.delete<SupplierInvoiceInstallmentDetail>(`${toPath(key)}/communications/${id}`);

export const printSupplierInvoicePayments = (params: SupplierInvoicePaymentsPrintRequest) =>
  ariesServicesClient.get<ArrayBuffer>(`${BASE}/print`, { params, responseType: 'arraybuffer' });
