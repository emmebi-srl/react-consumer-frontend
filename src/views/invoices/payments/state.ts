import { createTableState } from '~/state/table';
import { InvoiceInstallmentSearchRequest, InvoiceInstallmentState } from '~/types/aries-proxy/invoice-installments';

export interface InvoicePaymentFilters {
  search: string;
  /** Tab; none = "Tutte". */
  state?: InvoiceInstallmentState;
  paymentTypeId?: number;
  invoiceYear?: number;
  /** On the due date. */
  fromDate?: string;
  toDate?: string;
}

export const defaultValues: InvoicePaymentFilters = {
  search: '',
  state: 'open',
  paymentTypeId: undefined,
  invoiceYear: undefined,
  fromDate: undefined,
  toDate: undefined,
};

export const toInstallmentSearchRequest = (filters: InvoicePaymentFilters): InvoiceInstallmentSearchRequest => ({
  ...filters,
  search: filters.search.trim() || undefined,
});

export const {
  useFilterState,
  useIsDirty,
  useResetFilters,
  useUpdateFilter,
  useDirtyState,
  useActiveId,
  useIsSidebarOpen,
  useIsActive,
  useActivate,
  useResetSelection,
} = createTableState<InvoicePaymentFilters, 'id'>(defaultValues, { sort: 'id', direction: 'desc' });
