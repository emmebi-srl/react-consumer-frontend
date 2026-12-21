import { createTableState } from '~/state/table';
import { QUOTE_OPEN_STATUS_IDS, QuoteSearchRequest } from '~/types/aries-proxy/quotes';

export interface QuoteFilters {
  search: string;
  year?: number;
  statusId?: number;
  /** "Aperti" tab. */
  open?: boolean;
  typeId?: number;
}

/** Search request of the list, metadata and totals: the "Aperti" tab becomes the list of open statuses. */
export const toQuoteSearchRequest = ({ open, ...filters }: QuoteFilters): QuoteSearchRequest => ({
  ...filters,
  statusIds: open ? QUOTE_OPEN_STATUS_IDS : undefined,
});

export const defaultValues: QuoteFilters = {
  search: '',
  year: undefined,
  statusId: undefined,
  typeId: undefined,
};

const {
  useFilterState,
  useIsDirty,
  useResetFilters,
  useSetFilterState,
  useUpdateFilter,
  useDirtyState,
  useActiveId,
  useIsSidebarOpen,
  useIsActive,
  useActivate,
  useResetSelection,
} = createTableState<QuoteFilters, 'id'>(defaultValues, { sort: 'id', direction: 'asc' });

export {
  useFilterState,
  useIsDirty,
  useResetFilters,
  useSetFilterState,
  useUpdateFilter,
  useDirtyState,
  useActiveId,
  useIsActive,
  useActivate,
  useIsSidebarOpen,
  useResetSelection,
};
