import { Box, useTheme } from '@mui/material';
import Metadata from '~/components/Table/Metadata';
import { useSuppliersMetadata } from '~/proxies/aries-proxy/suppliers';
import { useFilterState } from '../state';
import SupplierFilters from './SupplierFilters';

const SupplierBar: React.FC = () => {
  const theme = useTheme();
  const filters = useFilterState();

  const { data } = useSuppliersMetadata({
    search: filters.search,
    statusId: filters.statusId,
    supplierTypeId: filters.supplierTypeId,
  });

  const filteredCount = data?.metadata.filteredCount ?? 0;
  const totalCount = data?.metadata.totalCount ?? 0;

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
      <SupplierFilters />
      <Metadata filteredCount={filteredCount} totalCount={totalCount} />
    </Box>
  );
};

export default SupplierBar;
