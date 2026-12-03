import { QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  SupplierInvoiceContactSaveRequest,
  SupplierInvoiceInstallmentKey,
  SupplierInvoiceInstallmentSearchRequest,
  SupplierInvoiceInstallmentStateRequest,
  SupplierInvoicePrepaymentSaveRequest,
} from '~/types/aries-proxy/supplier-invoice-installments';
import {
  deleteSupplierInvoiceCommunication,
  deleteSupplierInvoicePrepayment,
  getSupplierInvoiceInstallment,
  getSupplierInvoiceInstallmentsMetadata,
  getSupplierInvoiceInstallmentsTotals,
  getSupplierInvoicePaymentChannels,
  saveSupplierInvoiceCommunication,
  saveSupplierInvoicePrepayment,
  searchSupplierInvoiceInstallments,
  setSupplierInvoiceInstallmentState,
  setSupplierInvoicePaymentCondition,
} from './api/supplier-invoice-installments';
import { DashboardQueryKeys } from './dashboard';
import { SupplierInvoiceQueryKeys } from './supplier-invoices';

const PageSize = 50;
/** Limit of the API: enough for one invoice or one supplier. */
const MaxPageSize = 500;

export const SupplierInvoiceInstallmentQueryKeys = {
  all: ['SupplierInvoiceInstallments'] as const,
  search: (params: SupplierInvoiceInstallmentSearchRequest) =>
    ['SupplierInvoiceInstallments', 'search', params] as const,
  list: (params: SupplierInvoiceInstallmentSearchRequest) => ['SupplierInvoiceInstallments', 'list', params] as const,
  metadata: (params: SupplierInvoiceInstallmentSearchRequest) =>
    ['SupplierInvoiceInstallments', 'metadata', params] as const,
  totals: (params: SupplierInvoiceInstallmentSearchRequest) =>
    ['SupplierInvoiceInstallments', 'totals', params] as const,
  detail: (key: SupplierInvoiceInstallmentKey) =>
    ['SupplierInvoiceInstallments', 'detail', key.invoiceYear, key.invoiceId, key.paymentId] as const,
  channels: ['SupplierInvoicePaymentChannels'] as const,
};

/**
 * A payment also changes the invoice status (database triggers), the payment read by SupplierInvoicePaymentModal and the
 * dashboard. The invoice editor resets its form on the new invoice: it blocks the payments while it has changes.
 */
export const invalidateSupplierInvoicePayments = (queryClient: QueryClient) =>
  Promise.all(
    [
      SupplierInvoiceInstallmentQueryKeys.all,
      SupplierInvoiceQueryKeys.all,
      ['SupplierInvoice'],
      ['SupplierInvoicePayments'],
      DashboardQueryKeys.all,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );

export const useSupplierInvoiceInstallmentsSearch = (params: SupplierInvoiceInstallmentSearchRequest) =>
  useInfiniteQuery({
    queryKey: SupplierInvoiceInstallmentQueryKeys.search(params),
    queryFn: async ({ pageParam }) => {
      const res = await searchSupplierInvoiceInstallments({ ...params, pageIndex: pageParam, pageSize: PageSize });
      return { ...res.data, pageIndex: pageParam };
    },
    initialPageParam: 1,
    getNextPageParam: (data) => (data.installments.length < PageSize ? undefined : data.pageIndex + 1),
  });

/** Every installment of one invoice or one supplier. */
export const useSupplierInvoiceInstallments = (params: SupplierInvoiceInstallmentSearchRequest) =>
  useQuery({
    queryKey: SupplierInvoiceInstallmentQueryKeys.list(params),
    queryFn: async () =>
      (await searchSupplierInvoiceInstallments({ ...params, pageSize: MaxPageSize })).data.installments,
  });

export const useSupplierInvoiceInstallmentsMetadata = (params: SupplierInvoiceInstallmentSearchRequest) =>
  useQuery({
    queryKey: SupplierInvoiceInstallmentQueryKeys.metadata(params),
    queryFn: async () => (await getSupplierInvoiceInstallmentsMetadata(params)).data,
  });

export const useSupplierInvoiceInstallmentsTotals = (params: SupplierInvoiceInstallmentSearchRequest) =>
  useQuery({
    queryKey: SupplierInvoiceInstallmentQueryKeys.totals(params),
    queryFn: async () => (await getSupplierInvoiceInstallmentsTotals(params)).data,
  });

export const useSupplierInvoiceInstallment = (key: SupplierInvoiceInstallmentKey) =>
  useQuery({
    queryKey: SupplierInvoiceInstallmentQueryKeys.detail(key),
    queryFn: async () => (await getSupplierInvoiceInstallment(key)).data,
  });

export const useSupplierInvoicePaymentChannels = () =>
  useQuery({
    queryKey: SupplierInvoiceInstallmentQueryKeys.channels,
    queryFn: async () => (await getSupplierInvoicePaymentChannels()).data.channels,
    staleTime: 5 * 60 * 1000,
  });

const useInstallmentMutation = <T>(mutationFn: (args: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => invalidateSupplierInvoicePayments(queryClient) });
};

export const useSetSupplierInvoiceInstallmentState = () =>
  useInstallmentMutation(
    ({ key, data }: { key: SupplierInvoiceInstallmentKey; data: SupplierInvoiceInstallmentStateRequest }) =>
      setSupplierInvoiceInstallmentState(key, data),
  );

export const useSetSupplierInvoicePaymentCondition = () =>
  useInstallmentMutation(({ year, id, paymentConditionId }: { year: number; id: number; paymentConditionId: number }) =>
    setSupplierInvoicePaymentCondition(year, id, paymentConditionId),
  );

export const useSaveSupplierInvoicePrepayment = (key: SupplierInvoiceInstallmentKey) =>
  useInstallmentMutation(({ id, data }: { id: number; data: SupplierInvoicePrepaymentSaveRequest }) =>
    saveSupplierInvoicePrepayment(key, id, data),
  );

export const useDeleteSupplierInvoicePrepayment = (key: SupplierInvoiceInstallmentKey) =>
  useInstallmentMutation((id: number) => deleteSupplierInvoicePrepayment(key, id));

export const useSaveSupplierInvoiceCommunication = (key: SupplierInvoiceInstallmentKey) =>
  useInstallmentMutation(({ id, data }: { id: number; data: SupplierInvoiceContactSaveRequest }) =>
    saveSupplierInvoiceCommunication(key, id, data),
  );

export const useDeleteSupplierInvoiceCommunication = (key: SupplierInvoiceInstallmentKey) =>
  useInstallmentMutation((id: number) => deleteSupplierInvoiceCommunication(key, id));
