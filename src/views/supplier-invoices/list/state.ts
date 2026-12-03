import { createTableState } from '~/state/table';

export interface SupplierInvoiceFilters {
  search: string;
  year?: number;
  statusId?: number;
  /** "Aperti" tab. */
  open?: boolean;
  typeId?: number;
  causalId?: number;
}

export const defaultValues: SupplierInvoiceFilters = {
  search: '',
  year: undefined,
  statusId: undefined,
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
