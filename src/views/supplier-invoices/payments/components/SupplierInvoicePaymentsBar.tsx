import { Box, MenuItem, TextField, useTheme } from '@mui/material';
import CollapsibleFilters, { AdditionalFilters, PrimaryFilters } from '~/components/Filters/CollapsibleFilters';
import InlineSearchFilter from '~/components/Filters/InlineSearchFilter';
import Metadata from '~/components/Table/Metadata';
import { useSupplierInvoiceInstallmentsMetadata } from '~/proxies/aries-proxy/supplier-invoice-installments';
import { usePaymentTypes } from '~/proxies/aries-proxy/payment-types';
import {
  toInstallmentSearchRequest,
  useDirtyState,
  useFilterState,
  useIsDirty,
  useResetFilters,
  useUpdateFilter,
} from '../state';

const toNumber = (value: string) => (value ? Number(value) : undefined);

const SupplierInvoicePaymentsBar: React.FC = () => {
  const theme = useTheme();
  const filters = useFilterState();
  const isDirty = useIsDirty();
  const resetFilters = useResetFilters();
  // The tab is not a filter of "Più filtri".
  const dirtyState = useDirtyState(['state']);
  const updateFilter = useUpdateFilter();
  const { data: paymentTypes } = usePaymentTypes();
  const { data } = useSupplierInvoiceInstallmentsMetadata(toInstallmentSearchRequest(filters));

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
          additionalFilters={['paymentTypeId', 'invoiceYear', 'fromDate', 'toDate']}
        >
          <InlineSearchFilter
            name="search"
            value={filters.search}
            onChange={updateFilter}
            customLabel="Cerca fornitore, numero fattura o note"
            sx={{ maxWidth: 480 }}
          />
        </PrimaryFilters>
        <AdditionalFilters>
          <TextField
            select
            size="small"
            label="Tipo pagamento"
            value={filters.paymentTypeId ?? ''}
            onChange={(event) => updateFilter('paymentTypeId', toNumber(event.target.value))}
            sx={{ width: 200 }}
          >
            <MenuItem value="">Tutti</MenuItem>
            {(paymentTypes?.paymentTypes ?? []).map((type) => (
              <MenuItem key={type.id} value={type.id}>
                {type.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Anno fattura"
            type="number"
            value={filters.invoiceYear ?? ''}
            onChange={(event) => updateFilter('invoiceYear', toNumber(event.target.value))}
            sx={{ width: 130 }}
          />
          <TextField
            size="small"
            label="Scadenza dal"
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

export default SupplierInvoicePaymentsBar;
