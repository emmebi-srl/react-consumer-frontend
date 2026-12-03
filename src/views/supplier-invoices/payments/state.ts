import { createTableState } from '~/state/table';
import {
  SupplierInvoiceInstallmentSearchRequest,
  SupplierInvoiceInstallmentState,
} from '~/types/aries-proxy/supplier-invoice-installments';

export interface SupplierInvoicePaymentFilters {
  search: string;
  /** Tab; none = "Tutte". */
  state?: SupplierInvoiceInstallmentState;
  paymentTypeId?: number;
  invoiceYear?: number;
  /** On the due date. */
  fromDate?: string;
  toDate?: string;
}

export const defaultValues: SupplierInvoicePaymentFilters = {
  search: '',
  state: 'open',
  paymentTypeId: undefined,
  invoiceYear: undefined,
  fromDate: undefined,
  toDate: undefined,
};

export const toInstallmentSearchRequest = (
  filters: SupplierInvoicePaymentFilters,
): SupplierInvoiceInstallmentSearchRequest => ({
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
} = createTableState<SupplierInvoicePaymentFilters, 'id'>(defaultValues, { sort: 'id', direction: 'desc' });
