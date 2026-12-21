import { createTableState } from '~/state/table';
import { ReportSearchRequest } from '~/types/aries-proxy/reports';

export interface ReportFilters {
  search: string;
  year?: number;
  statusId?: number;
  customerId?: number;
  systemId?: number;
}

/** Search request of the list, metadata and totals. */
export const toReportSearchRequest = (filters: ReportFilters): ReportSearchRequest => ({ ...filters });

export const defaultValues: ReportFilters = {
  search: '',
  year: undefined,
  statusId: undefined,
  customerId: undefined,
  systemId: undefined,
};

const {
  useActiveId,
  useActivate,
  useDirtyState,
  useFilterState,
  useIsActive,
  useIsDirty,
  useIsSidebarOpen,
  useResetFilters,
  useResetSelection,
  useUpdateFilter,
} = createTableState<ReportFilters, 'id'>(defaultValues, { sort: 'id', direction: 'desc' });

export {
  useActiveId,
  useActivate,
  useDirtyState,
  useFilterState,
  useIsActive,
  useIsDirty,
  useIsSidebarOpen,
  useResetFilters,
  useResetSelection,
  useUpdateFilter,
};
