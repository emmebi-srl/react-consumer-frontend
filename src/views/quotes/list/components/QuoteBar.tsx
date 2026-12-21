import { Box, useTheme } from '@mui/material';
import Metadata from '~/components/Table/Metadata';
import { useQuotesMetadata } from '~/proxies/aries-proxy/quotes';
import QuoteFilters from './QuoteFilters';
import { toQuoteSearchRequest, useFilterState } from '../state';

const QuoteBar: React.FC = () => {
  const theme = useTheme();
  const filters = useFilterState();

  const { data } = useQuotesMetadata(toQuoteSearchRequest(filters));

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
      <QuoteFilters />
      <Metadata filteredCount={filteredCount} totalCount={totalCount} />
    </Box>
  );
};

export default QuoteBar;
