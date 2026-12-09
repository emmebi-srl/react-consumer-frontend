import { createTableState } from '~/state/table';
import { REPORT_GROUP_OPEN_STATUS_IDS, ReportGroupSearchRequest } from '~/types/aries-proxy/report-groups';

export interface ReportGroupFilters {
  search: string;
  year?: number;
  statusId?: number;
  /** "Aperti" tab. */
  open?: boolean;
  typeId?: number;
  fromDate?: string;
  toDate?: string;
}

/** Search request of the list, metadata and totals: the "Aperti" tab becomes the list of open statuses. */
export const toReportGroupSearchRequest = ({ open, ...filters }: ReportGroupFilters): ReportGroupSearchRequest => ({
  ...filters,
  statusIds: open ? REPORT_GROUP_OPEN_STATUS_IDS : undefined,
});

export const defaultValues: ReportGroupFilters = {
  search: '',
  year: undefined,
  statusId: undefined,
  typeId: undefined,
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
} = createTableState<ReportGroupFilters, 'id'>(defaultValues, { sort: 'id', direction: 'desc' });

/** Aside selection of a new report group. */
export const NEW_REPORT_GROUP_SELECTION = 'new';

/** The aside selection is "year:id", the key of a report group. */
export const toReportGroupSelectionId = (reportGroup: { year: number; id: number }) =>
  `${reportGroup.year}:${reportGroup.id}`;

export const parseReportGroupSelectionId = (selectionId: string | null) => {
  if (!selectionId || selectionId === NEW_REPORT_GROUP_SELECTION) return null;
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
