import { createTableState } from '~/state/table';
import { ReceivedDdtSenderType, ReceivedDdtStatus } from '~/types/aries-proxy/received-ddts';

/** The same names of the search request: list, metadata and totals send the filters as they are. */
export interface ReceivedDdtFilters {
  search: string;
  year?: number;
  status?: ReceivedDdtStatus;
  isAnomalous?: boolean;
  causalId?: string;
  personType?: ReceivedDdtSenderType;
  fromDate?: string;
  toDate?: string;
}

export const defaultValues: ReceivedDdtFilters = {
  search: '',
  year: undefined,
  status: undefined,
  isAnomalous: undefined,
  causalId: undefined,
  personType: undefined,
  fromDate: undefined,
  toDate: undefined,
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
} = createTableState<ReceivedDdtFilters, 'id'>(defaultValues, { sort: 'id', direction: 'desc' });

/** The aside selection is "year:id", the key of a DDT. */
export const toSelectionId = (ddt: { year: number; id: number }) => `${ddt.year}:${ddt.id}`;

export const parseSelectionId = (selectionId: string | null) => {
  if (!selectionId) return null;
  const [year, id] = selectionId.split(':').map(Number);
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
