import { Box, MenuItem, TextField, useTheme } from '@mui/material';
import CollapsibleFilters, { AdditionalFilters, PrimaryFilters } from '~/components/Filters/CollapsibleFilters';
import InlineSearchFilter from '~/components/Filters/InlineSearchFilter';
import Metadata from '~/components/Table/Metadata';
import { useReceivedDdtLookups, useReceivedDdtsMetadata } from '~/proxies/aries-proxy/received-ddts';
import { ReceivedDdtSenderType, ReceivedDdtStatus } from '~/types/aries-proxy/received-ddts';
import { RECEIVED_DDT_STATUSES } from '../../receivedDdtHelpers';
import { useDirtyState, useFilterState, useIsDirty, useResetFilters, useUpdateFilter } from '../state';

const ReceivedDdtBar: React.FC = () => {
  const theme = useTheme();
  const filters = useFilterState();
  const isDirty = useIsDirty();
  const resetFilters = useResetFilters();
  const dirtyState = useDirtyState();
  const updateFilter = useUpdateFilter();
  const { data: lookups } = useReceivedDdtLookups();
  const { data } = useReceivedDdtsMetadata(filters);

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
          additionalFilters={['year', 'personType', 'status', 'causalId', 'fromDate', 'toDate']}
        >
          <InlineSearchFilter
            name="search"
            value={filters.search}
            onChange={updateFilter}
            customLabel="Cerca numero, mittente, impianto, note o articolo"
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
            label="Mittente"
            value={filters.personType ?? ''}
            onChange={(event) =>
              updateFilter('personType', (event.target.value || undefined) as ReceivedDdtSenderType | undefined)
            }
            sx={{ width: 170 }}
          >
            <MenuItem value="">Clienti e fornitori</MenuItem>
            <MenuItem value="supplier">Fornitori</MenuItem>
            <MenuItem value="customer">Clienti</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Stato"
            value={filters.status ?? ''}
            onChange={(event) =>
              updateFilter('status', (event.target.value || undefined) as ReceivedDdtStatus | undefined)
            }
            sx={{ width: 160 }}
          >
            <MenuItem value="">Tutti</MenuItem>
            {Object.entries(RECEIVED_DDT_STATUSES).map(([value, status]) => (
              <MenuItem key={value} value={value}>
                {status.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Causale"
            value={filters.causalId ?? ''}
            onChange={(event) => updateFilter('causalId', event.target.value || undefined)}
            sx={{ width: 220 }}
          >
            <MenuItem value="">Tutte</MenuItem>
            {(lookups?.causals ?? []).map((causal) => (
              <MenuItem key={causal.id} value={causal.id}>
                {causal.name}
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

export default ReceivedDdtBar;
