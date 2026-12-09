import { Box, MenuItem, TextField, useTheme } from '@mui/material';
import CollapsibleFilters, { AdditionalFilters, PrimaryFilters } from '~/components/Filters/CollapsibleFilters';
import InlineSearchFilter from '~/components/Filters/InlineSearchFilter';
import Metadata from '~/components/Table/Metadata';
import { useReportGroupLookups, useReportGroupsMetadata } from '~/proxies/aries-proxy/report-groups';
import {
  toReportGroupSearchRequest,
  useDirtyState,
  useFilterState,
  useIsDirty,
  useResetFilters,
  useUpdateFilter,
} from '../state';

const ReportGroupBar: React.FC = () => {
  const theme = useTheme();
  const filters = useFilterState();
  const isDirty = useIsDirty();
  const resetFilters = useResetFilters();
  const dirtyState = useDirtyState();
  const updateFilter = useUpdateFilter();

  const { data: lookups } = useReportGroupLookups();
  const { data } = useReportGroupsMetadata(toReportGroupSearchRequest(filters));

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        pt: 1.5,
        bgcolor: 'white',
        borderBottom: '1px solid',
        borderColor: theme.palette.grey[300],
      }}
    >
      <CollapsibleFilters onClearFilters={resetFilters} isDirty={isDirty}>
        <PrimaryFilters
          dirtyState={dirtyState}
          additionalFilters={['year', 'statusId', 'typeId', 'fromDate', 'toDate']}
        >
          <InlineSearchFilter
            name="search"
            value={filters.search}
            onChange={updateFilter}
            customLabel="Cerca numero, cliente, descrizione, n. ordine o articolo"
            sx={{ maxWidth: 480 }}
          />
        </PrimaryFilters>
        <AdditionalFilters>
          <TextField
            size="small"
            label="Anno"
            value={filters.year ?? ''}
            onChange={(event) => updateFilter('year', event.target.value ? Number(event.target.value) : undefined)}
            type="number"
            sx={{ width: 120 }}
          />
          <TextField
            select
            size="small"
            label="Stato"
            value={filters.statusId ?? ''}
            onChange={(event) => updateFilter('statusId', event.target.value ? Number(event.target.value) : undefined)}
            sx={{ width: 170 }}
          >
            <MenuItem value="">Tutti</MenuItem>
            {(lookups?.statuses ?? []).map((status) => (
              <MenuItem key={status.id} value={status.id}>
                {status.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Tipo"
            value={filters.typeId ?? ''}
            onChange={(event) => updateFilter('typeId', event.target.value ? Number(event.target.value) : undefined)}
            sx={{ width: 160 }}
          >
            <MenuItem value="">Tutti</MenuItem>
            {(lookups?.types ?? []).map((type) => (
              <MenuItem key={type.id} value={type.id}>
                {type.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Dal"
            type="date"
            value={filters.fromDate ?? ''}
            onChange={(event) => updateFilter('fromDate', event.target.value || undefined)}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ width: 160 }}
          />
          <TextField
            size="small"
            label="Al"
            type="date"
            value={filters.toDate ?? ''}
            onChange={(event) => updateFilter('toDate', event.target.value || undefined)}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ width: 160 }}
          />
        </AdditionalFilters>
      </CollapsibleFilters>
      <Metadata filteredCount={data?.metadata.filteredCount ?? 0} totalCount={data?.metadata.totalCount ?? 0} />
    </Box>
  );
};

export default ReportGroupBar;
