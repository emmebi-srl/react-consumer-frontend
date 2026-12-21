import { useMemo, useRef, useState } from 'react';
import { Button, Chip, Stack, TableCell } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { TableComponents, TableVirtuoso, TableVirtuosoHandle } from 'react-virtuoso';
import QuoteTabs from './components/QuoteTabs';
import PageContainer from '~/components/Layout/PageContainer';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTable from '~/components/Table/DataTable';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableBody from '~/components/Table/DataTableBody';
import ScrollToTopButton from '~/components/Table/ScrollToTopButton';
import { MainLabel, SecondaryLabel } from '~/components/Table/TableLabels';
import QuoteStatusChip from '../components/QuoteStatusChip';
import { QuoteQueryKeys, useQuotesSearch } from '~/proxies/aries-proxy/quotes';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { Quote } from '~/types/aries-proxy/quotes';
import SplitLayout from '~/components/Layout/SplitLayout';
import SplitMain from '~/components/Layout/SplitMain';
import { AriesModule } from '~/types/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { Link as RouterLink } from 'react-router-dom';
import QuoteTableHeading from './components/QuoteTableHeading';
import QuoteBar from './components/QuoteBar';
import QuoteTotalsCards from './components/QuoteTotalsCards';
import { toQuoteSearchRequest, useFilterState } from './state';
import QuoteTableRow from './components/QuoteTableRow';
import QuoteAside from './components/QuoteAside';

const QuoteTableComponents: TableComponents<Quote> = {
  Table: DataTable,
  TableHead: DataTableHead,
  TableBody: DataTableBody,
  TableRow: ({ item, ...props }) => <QuoteTableRow entity={item} {...props} />,
};

const QuoteTableRowContent: React.FC<{ quote: Quote }> = ({ quote }) => {
  const revisions = quote.revisions ?? [];
  const latestRevision = revisions[0];
  const customerName = latestRevision?.customer?.companyName ?? '';
  const destination = latestRevision?.destination
    ? `${latestRevision.destination.municipality} ${latestRevision.destination.province ?? ''}`.trim()
    : '';

  return (
    <>
      <TableCell align="right" width={80}>
        <MainLabel>{quote.id}</MainLabel>
        <SecondaryLabel>{quote.year}</SecondaryLabel>
      </TableCell>
      <TableCell width={150}>
        <QuoteStatusChip status={quote.status} statusId={quote.statusId} sx={{ maxWidth: 140 }} />
      </TableCell>
      <TableCell width={120}>
        <Chip size="small" label={quote.quoteType?.name ?? quote.quoteTypeId} sx={{ maxWidth: 110 }} />
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 220 }}>
        <MainLabel title={customerName}>{customerName || '—'}</MainLabel>
        <SecondaryLabel title={destination}>{destination || '—'}</SecondaryLabel>
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 220 }}>
        <SecondaryLabel title={quote.note ?? undefined}>{quote.note || '—'}</SecondaryLabel>
      </TableCell>
      <TableCell align="center" width={70}>
        <Chip size="small" label={revisions.length} />
      </TableCell>
      <TableCell align="right" width={120}>
        {latestRevision ? (
          <Button
            component={RouterLink}
            to={RouteConfig.QuoteRevisionEdit.buildLink({
              year: String(quote.year),
              quoteId: String(quote.id),
              revisionId: String(quote.revisionId ?? latestRevision.id),
            })}
            size="small"
            variant="outlined"
            onClick={(event) => event.stopPropagation()}
          >
            Revisione
          </Button>
        ) : null}
      </TableCell>
    </>
  );
};

const QuoteListView = () => {
  const filters = useFilterState();
  const queryClient = useQueryClient();
  const { permission } = useModulePermission(AriesModule.Quotes);
  const virtuoso = useRef<TableVirtuosoHandle>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [topReached, setTopReached] = useState(true);

  const queryParams = useMemo(
    () => ({
      ...toQuoteSearchRequest(filters),
      includes: 'revisions,revisions.customer,revisions.destination,status,type',
    }),
    [filters],
  );

  const quotesQuery = useQuotesSearch(queryParams);
  const quotes = quotesQuery.data?.pages.flatMap((page) => page.quotes) ?? [];

  return (
    <SplitLayout>
      <SplitMain ref={scrollerRef}>
        <PageContainer>
          <Stack spacing={3}>
            <QuoteTabs
              onRefresh={() => queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.all })}
              refreshing={quotesQuery.isFetching}
            />

            {permission?.canTotals ? <QuoteTotalsCards /> : null}

            <ScrollToTopButton
              onClick={() =>
                virtuoso.current?.scrollToIndex({
                  index: 0,
                  align: 'start',
                  behavior: 'smooth',
                })
              }
              visible={!topReached}
            />

            <DataTableContainer>
              <TableVirtuoso<Quote>
                ref={virtuoso}
                atTopStateChange={setTopReached}
                customScrollParent={scrollerRef.current || undefined}
                data={quotes}
                components={QuoteTableComponents}
                endReached={() => {
                  if (!quotesQuery.hasNextPage || quotesQuery.isFetching) return;
                  quotesQuery.fetchNextPage();
                }}
                fixedHeaderContent={() => (
                  <QuoteTableHeading>
                    <QuoteBar />
                  </QuoteTableHeading>
                )}
                computeItemKey={(_index, quote) => `${quote.year}-${quote.id}`}
                itemContent={(_index, quote) => <QuoteTableRowContent quote={quote} />}
              />
            </DataTableContainer>
          </Stack>
        </PageContainer>
        <QuoteAside />
      </SplitMain>
    </SplitLayout>
  );
};

export default QuoteListView;
