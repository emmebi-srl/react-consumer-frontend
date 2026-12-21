import { useMemo, useRef, useState } from 'react';
import { Alert, Stack, TableCell, Tooltip } from '@mui/material';
import { MarkEmailReadOutlined } from '@mui/icons-material';
import { TableComponents, TableVirtuoso, TableVirtuosoHandle } from 'react-virtuoso';
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import PageContainer from '~/components/Layout/PageContainer';
import SplitLayout from '~/components/Layout/SplitLayout';
import SplitMain from '~/components/Layout/SplitMain';
import DataTable from '~/components/Table/DataTable';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTableHead from '~/components/Table/DataTableHead';
import ScrollToTopButton from '~/components/Table/ScrollToTopButton';
import { MainLabel, SecondaryLabel } from '~/components/Table/TableLabels';
import { useReportGroupsSearch } from '~/proxies/aries-proxy/report-groups';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { REPORT_GROUP_SENT_METHODS, ReportGroup } from '~/types/aries-proxy/report-groups';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import ReportGroupAside from './components/ReportGroupAside';
import ReportGroupBar from './components/ReportGroupBar';
import ReportGroupTableHeading from './components/ReportGroupTableHeading';
import ReportGroupTableRow from './components/ReportGroupTableRow';
import ReportGroupTabs from './components/ReportGroupTabs';
import ReportGroupTotalsCards from './components/ReportGroupTotalsCards';
import { toReportGroupSearchRequest, useFilterState, useIsSidebarOpen } from './state';
import { useOpenLinkedReportGroup } from './useOpenLinkedReportGroup';

const ReportGroupTableComponents: TableComponents<ReportGroup> = {
  Table: DataTable,
  TableHead: DataTableHead,
  TableBody: DataTableBody,
  TableRow: ({ item, ...props }) => <ReportGroupTableRow item={item} {...props} />,
};

const sentLabel = (sentMethod: number) => REPORT_GROUP_SENT_METHODS.find((method) => method.id === sentMethod)?.label;

const ReportGroupTableRowContent: React.FC<{ reportGroup: ReportGroup; showPrices: boolean }> = ({
  reportGroup,
  showPrices,
}) => (
  <>
    <TableCell align="right" width={80}>
      <MainLabel>{reportGroup.id}</MainLabel>
      <SecondaryLabel>{reportGroup.year}</SecondaryLabel>
    </TableCell>
    <TableCell width={140}>
      <DelphiColorChip
        label={reportGroup.status?.name ?? String(reportGroup.statusId)}
        delphiColor={reportGroup.status?.color}
      />
    </TableCell>
    <TableCell width={110}>
      <MainLabel>{getStringDateByUnixtimestamp(reportGroup.date) || '-'}</MainLabel>
    </TableCell>
    <TableCell sx={{ maxWidth: 0, minWidth: 220 }}>
      <MainLabel title={reportGroup.customerName ?? undefined}>{reportGroup.customerName ?? '-'}</MainLabel>
      {reportGroup.orderNumber ? <SecondaryLabel>Ordine {reportGroup.orderNumber}</SecondaryLabel> : null}
    </TableCell>
    <TableCell sx={{ maxWidth: 0, minWidth: 200 }}>
      <SecondaryLabel title={reportGroup.description ?? undefined}>{reportGroup.description || '-'}</SecondaryLabel>
    </TableCell>
    <TableCell width={110}>
      <SecondaryLabel>{reportGroup.type?.name ?? reportGroup.typeId}</SecondaryLabel>
      {reportGroup.invoiceId ? (
        <SecondaryLabel>
          Fattura {reportGroup.invoiceId}/{reportGroup.invoiceYear}
        </SecondaryLabel>
      ) : null}
    </TableCell>
    <TableCell align="right" width={90}>
      <MainLabel>{reportGroup.reportCount}</MainLabel>
    </TableCell>
    {showPrices ? (
      <TableCell align="right" width={130}>
        <MainLabel>{formatMoney(newMoney(reportGroup.totalPrice, 'EUR'))}</MainLabel>
        <SecondaryLabel>Costo {formatMoney(newMoney(reportGroup.totalCost, 'EUR'))}</SecondaryLabel>
      </TableCell>
    ) : null}
    <TableCell align="center" width={90}>
      {reportGroup.sentMethod ? (
        <Tooltip title={sentLabel(reportGroup.sentMethod) ?? 'Spedito'}>
          <MarkEmailReadOutlined color="success" fontSize="small" />
        </Tooltip>
      ) : null}
    </TableCell>
  </>
);

/**
 * Report groups (resoconti), like the Delphi "Resoconti" screen: a click on a row opens the aside, where the header
 * is edited and the reports are added or removed.
 */
const ReportGroupListView = () => {
  useOpenLinkedReportGroup();
  const filters = useFilterState();
  const isSidebarOpen = useIsSidebarOpen();
  const { permission } = useModulePermission(AriesModule.ReportGroups);
  const virtuoso = useRef<TableVirtuosoHandle>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [topReached, setTopReached] = useState(true);
  const showPrices = !!permission?.canPrices;

  const queryParams = useMemo(() => toReportGroupSearchRequest(filters), [filters]);
  const reportGroupsQuery = useReportGroupsSearch(queryParams);
  const reportGroups = reportGroupsQuery.data?.pages.flatMap((page) => page.reportGroups) ?? [];

  return (
    <SplitLayout>
      <SplitMain sidebarOpen={isSidebarOpen} ref={scrollerRef}>
        <PageContainer>
          <Stack spacing={3}>
            <ReportGroupTabs onRefresh={() => reportGroupsQuery.refetch()} refreshing={reportGroupsQuery.isFetching} />

            {permission?.canTotals ? <ReportGroupTotalsCards /> : null}

            {reportGroupsQuery.isError ? (
              <Alert severity="error">Non sono riuscito a caricare i resoconti.</Alert>
            ) : null}

            <ScrollToTopButton
              onClick={() => virtuoso.current?.scrollToIndex({ index: 0, align: 'start', behavior: 'smooth' })}
              visible={!topReached}
            />

            <DataTableContainer>
              <TableVirtuoso<ReportGroup>
                ref={virtuoso}
                atTopStateChange={setTopReached}
                customScrollParent={scrollerRef.current || undefined}
                data={reportGroups}
                components={ReportGroupTableComponents}
                endReached={() => {
                  if (!reportGroupsQuery.hasNextPage || reportGroupsQuery.isFetching) return;
                  reportGroupsQuery.fetchNextPage();
                }}
                fixedHeaderContent={() => (
                  <ReportGroupTableHeading showPrices={showPrices}>
                    <ReportGroupBar />
                  </ReportGroupTableHeading>
                )}
                computeItemKey={(_index, reportGroup) => `${reportGroup.year}-${reportGroup.id}`}
                itemContent={(_index, reportGroup) => (
                  <ReportGroupTableRowContent reportGroup={reportGroup} showPrices={showPrices} />
                )}
              />
            </DataTableContainer>
          </Stack>
        </PageContainer>
        <ReportGroupAside />
      </SplitMain>
    </SplitLayout>
  );
};

export default ReportGroupListView;
