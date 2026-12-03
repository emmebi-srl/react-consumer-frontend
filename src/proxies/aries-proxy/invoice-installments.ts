import { QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  InvoiceContactSaveRequest,
  InvoiceInstallmentKey,
  InvoiceInstallmentSearchRequest,
  InvoiceInstallmentStateRequest,
  InvoicePrepaymentSaveRequest,
} from '~/types/aries-proxy/invoice-installments';
import {
  deleteInstallmentContact,
  deleteInvoicePrepayment,
  getInvoiceInstallment,
  getInvoiceInstallmentsMetadata,
  getInvoiceInstallmentsTotals,
  getInvoicePaymentChannels,
  InstallmentContactKind,
  recordInvoiceReminder,
  saveInstallmentContact,
  saveInvoicePrepayment,
  searchInvoiceInstallments,
  setInvoiceInstallmentState,
  setInvoicePaymentCondition,
} from './api/invoice-installments';
import { DashboardQueryKeys } from './dashboard';
import { InvoiceQueryKeys } from './invoices';

const PageSize = 50;
/** Limit of the API: enough for one invoice or one customer. */
const MaxPageSize = 500;

export const InvoiceInstallmentQueryKeys = {
  all: ['InvoiceInstallments'] as const,
  search: (params: InvoiceInstallmentSearchRequest) => ['InvoiceInstallments', 'search', params] as const,
  list: (params: InvoiceInstallmentSearchRequest) => ['InvoiceInstallments', 'list', params] as const,
  metadata: (params: InvoiceInstallmentSearchRequest) => ['InvoiceInstallments', 'metadata', params] as const,
  totals: (params: InvoiceInstallmentSearchRequest) => ['InvoiceInstallments', 'totals', params] as const,
  detail: (key: InvoiceInstallmentKey) =>
    ['InvoiceInstallments', 'detail', key.invoiceYear, key.invoiceId, key.paymentId] as const,
  channels: ['InvoicePaymentChannels'] as const,
};

/**
 * A payment also changes the invoice status (database triggers), the payment read by InvoicePaymentModal and the
 * dashboard. The invoice editor resets its form on the new invoice: it blocks the payments while it has changes.
 */
export const invalidateInvoicePayments = (queryClient: QueryClient) =>
  Promise.all(
    [InvoiceInstallmentQueryKeys.all, InvoiceQueryKeys.all, ['InvoicePayments'], DashboardQueryKeys.all].map(
      (queryKey) => queryClient.invalidateQueries({ queryKey }),
    ),
  );

export const useInvoiceInstallmentsSearch = (params: InvoiceInstallmentSearchRequest) =>
  useInfiniteQuery({
    queryKey: InvoiceInstallmentQueryKeys.search(params),
    queryFn: async ({ pageParam }) => {
      const res = await searchInvoiceInstallments({ ...params, pageIndex: pageParam, pageSize: PageSize });
      return { ...res.data, pageIndex: pageParam };
    },
    initialPageParam: 1,
    getNextPageParam: (data) => (data.installments.length < PageSize ? undefined : data.pageIndex + 1),
  });

/** Every installment of one invoice or one customer. */
export const useInvoiceInstallments = (params: InvoiceInstallmentSearchRequest) =>
  useQuery({
    queryKey: InvoiceInstallmentQueryKeys.list(params),
    queryFn: async () => (await searchInvoiceInstallments({ ...params, pageSize: MaxPageSize })).data.installments,
  });

export const useInvoiceInstallmentsMetadata = (params: InvoiceInstallmentSearchRequest) =>
  useQuery({
    queryKey: InvoiceInstallmentQueryKeys.metadata(params),
    queryFn: async () => (await getInvoiceInstallmentsMetadata(params)).data,
  });

export const useInvoiceInstallmentsTotals = (params: InvoiceInstallmentSearchRequest) =>
  useQuery({
    queryKey: InvoiceInstallmentQueryKeys.totals(params),
    queryFn: async () => (await getInvoiceInstallmentsTotals(params)).data,
  });

export const useInvoiceInstallment = (key: InvoiceInstallmentKey) =>
  useQuery({
    queryKey: InvoiceInstallmentQueryKeys.detail(key),
    queryFn: async () => (await getInvoiceInstallment(key)).data,
  });

export const useInvoicePaymentChannels = () =>
  useQuery({
    queryKey: InvoiceInstallmentQueryKeys.channels,
    queryFn: async () => (await getInvoicePaymentChannels()).data.channels,
    staleTime: 5 * 60 * 1000,
  });

const useInstallmentMutation = <T>(mutationFn: (args: T) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => invalidateInvoicePayments(queryClient) });
};

export const useSetInvoiceInstallmentState = () =>
  useInstallmentMutation(({ key, data }: { key: InvoiceInstallmentKey; data: InvoiceInstallmentStateRequest }) =>
    setInvoiceInstallmentState(key, data),
  );

export const useSetInvoicePaymentCondition = () =>
  useInstallmentMutation(({ year, id, paymentConditionId }: { year: number; id: number; paymentConditionId: number }) =>
    setInvoicePaymentCondition(year, id, paymentConditionId),
  );

export const useSaveInvoicePrepayment = (key: InvoiceInstallmentKey) =>
  useInstallmentMutation(({ id, data }: { id: number; data: InvoicePrepaymentSaveRequest }) =>
    saveInvoicePrepayment(key, id, data),
  );

export const useDeleteInvoicePrepayment = (key: InvoiceInstallmentKey) =>
  useInstallmentMutation((id: number) => deleteInvoicePrepayment(key, id));

export const useSaveInstallmentContact = (key: InvoiceInstallmentKey, kind: InstallmentContactKind) =>
  useInstallmentMutation(({ id, data }: { id: number; data: InvoiceContactSaveRequest }) =>
    saveInstallmentContact(key, kind, id, data),
  );

export const useDeleteInstallmentContact = (key: InvoiceInstallmentKey, kind: InstallmentContactKind) =>
  useInstallmentMutation((id: number) => deleteInstallmentContact(key, kind, id));

export const useRecordInvoiceReminder = () => useInstallmentMutation(recordInvoiceReminder);
