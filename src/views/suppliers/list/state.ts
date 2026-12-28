import { createTableState } from '~/state/table';

export interface SuppliersFilters {
  search: string;
  statusId?: string;
  supplierTypeId?: number;
}

export const defaultValues: SuppliersFilters = {
  search: '',
  statusId: undefined,
  supplierTypeId: undefined,
};

const { useFilterState, useIsDirty, useResetFilters, useSetFilterState, useUpdateFilter, useDirtyState } =
  createTableState<SuppliersFilters, 'id'>(defaultValues, { sort: 'id', direction: 'asc' });

export { useFilterState, useIsDirty, useResetFilters, useSetFilterState, useUpdateFilter, useDirtyState };
