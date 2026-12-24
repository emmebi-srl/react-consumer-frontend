import { createTableState } from '~/state/table';
import { SUPPLIER_INVOICE_OPEN_STATUS_IDS, SupplierInvoiceSearchRequest } from '~/types/aries-proxy/supplier-invoices';

export interface SupplierInvoiceFilters {
  search: string;
  year?: number;
  statusId?: number;
  /** "Aperti" tab. */
  open?: boolean;
  typeId?: number;
  causalId?: number;
}

/** Search request of the list, metadata and totals: the "Aperti" tab becomes the list of open statuses. */
export const toSupplierInvoiceSearchRequest = ({
  open,
  ...filters
}: SupplierInvoiceFilters): SupplierInvoiceSearchRequest => ({
  ...filters,
  statusIds: open ? SUPPLIER_INVOICE_OPEN_STATUS_IDS : undefined,
});

export const defaultValues: SupplierInvoiceFilters = {
  search: '',
  year: undefined,
  statusId: undefined,
  open: undefined,
  typeId: undefined,
  causalId: undefined,
};

const {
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
} = createTableState<SupplierInvoiceFilters, 'id'>(defaultValues, { sort: 'id', direction: 'desc' });

/** The aside selection is "year:id", the key of an invoice. */
export const toSupplierInvoiceSelectionId = (invoice: { year: number; id: number }) => `${invoice.year}:${invoice.id}`;

export const parseSupplierInvoiceSelectionId = (selectionId: string | null) => {
  const [year, id] = (selectionId ?? '').split(':').map(Number);
  return year && id ? { year, id } : null;
};

export {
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
};
