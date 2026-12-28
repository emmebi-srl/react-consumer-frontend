import { useMemo, useRef, useState } from 'react';
import { PictureAsPdfOutlined, ReportProblemOutlined } from '@mui/icons-material';
import { Alert, Chip, Stack, TableCell, Tooltip } from '@mui/material';
import { TableComponents, TableVirtuoso, TableVirtuosoHandle } from 'react-virtuoso';
import PageContainer from '~/components/Layout/PageContainer';
import SplitLayout from '~/components/Layout/SplitLayout';
import SplitMain from '~/components/Layout/SplitMain';
import DataTable from '~/components/Table/DataTable';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTableHead from '~/components/Table/DataTableHead';
import ScrollToTopButton from '~/components/Table/ScrollToTopButton';
import { MainLabel, SecondaryLabel } from '~/components/Table/TableLabels';
import { useReceivedDdtsSearch } from '~/proxies/aries-proxy/received-ddts';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { ReceivedDdt } from '~/types/aries-proxy/received-ddts';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { decodeRtf } from '~/utils/rtf-utils';
import { RECEIVED_DDT_STATUSES, senderName } from '../receivedDdtHelpers';
import ReceivedDdtAside from './components/ReceivedDdtAside';
import ReceivedDdtBar from './components/ReceivedDdtBar';
import ReceivedDdtTableHeading from './components/ReceivedDdtTableHeading';
import ReceivedDdtTableRow from './components/ReceivedDdtTableRow';
import ReceivedDdtTabs from './components/ReceivedDdtTabs';
import ReceivedDdtTotalsCards from './components/ReceivedDdtTotalsCards';
import { useFilterState, useIsSidebarOpen } from './state';

const ReceivedDdtTableComponents: TableComponents<ReceivedDdt> = {
  Table: DataTable,
  TableHead: DataTableHead,
  TableBody: DataTableBody,
  TableRow: ({ item, ...props }) => <ReceivedDdtTableRow item={item} {...props} />,
};

const ReceivedDdtTableRowContent: React.FC<{ ddt: ReceivedDdt }> = ({ ddt }) => {
  const isSupplier = !!ddt.supplierId;
  const name = senderName(ddt);
  const destination = isSupplier ? ddt.supplierDestination : ddt.destination;
  const municipality = [destination?.postalCode, destination?.municipality].filter(Boolean).join(' - ');
  const municipalityLabel = destination?.province ? `${municipality} (${destination.province})` : municipality;
  const status = RECEIVED_DDT_STATUSES[ddt.status];
  const note = decodeRtf(ddt.description);

  return (
    <>
      <TableCell width={120}>
        <MainLabel title={ddt.number ?? undefined}>{ddt.number || '-'}</MainLabel>
        <SecondaryLabel title="Numero interno">
          Int. {ddt.id}/{ddt.year}
        </SecondaryLabel>
      </TableCell>
      <TableCell width={150}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <Chip size="small" label={status.label} color={status.color} />
          {ddt.isAnomalous ? (
            <Tooltip title="Ha righe problematiche">
              <ReportProblemOutlined color="error" fontSize="small" />
            </Tooltip>
          ) : null}
        </Stack>
      </TableCell>
      <TableCell width={110}>
        <MainLabel>{getStringDateByUnixtimestamp(ddt.documentDate) || '-'}</MainLabel>
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 220 }}>
        <MainLabel title={name}>{name || '-'}</MainLabel>
        <SecondaryLabel>{isSupplier ? 'Fornitore' : 'Cliente'}</SecondaryLabel>
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 150 }}>
        <SecondaryLabel title={ddt.causal?.name}>{ddt.causal?.name ?? ddt.causalId ?? '-'}</SecondaryLabel>
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 200 }}>
        <MainLabel title={municipalityLabel}>{municipalityLabel || '-'}</MainLabel>
        <SecondaryLabel title={destination?.street ?? undefined}>{destination?.street}</SecondaryLabel>
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 150 }}>
        <SecondaryLabel title={ddt.systemDescription ?? undefined}>{ddt.systemDescription ?? '-'}</SecondaryLabel>
      </TableCell>
      <TableCell sx={{ maxWidth: 0, minWidth: 150 }}>
        <SecondaryLabel title={note}>{note || '-'}</SecondaryLabel>
      </TableCell>
      <TableCell align="center" width={70}>
        {ddt.hasPdf ? (
          <Tooltip title="PDF allegato">
            <PictureAsPdfOutlined color="success" fontSize="small" />
          </Tooltip>
        ) : null}
      </TableCell>
    </>
  );
};

/** DDTs received from suppliers and customers, like the Delphi "Gestione DDT ricevuti" (UFReceivedDDTs). */
const ReceivedDdtListView = () => {
  const filters = useFilterState();
  const isSidebarOpen = useIsSidebarOpen();
  const { permission } = useModulePermission(AriesModule.ReceivedDdts);
  const virtuoso = useRef<TableVirtuosoHandle>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [topReached, setTopReached] = useState(true);

  const queryParams = useMemo(
    () => ({ ...filters, includes: 'customer,supplier,causal,destination,system' }),
    [filters],
  );
  const ddtsQuery = useReceivedDdtsSearch(queryParams);
  const ddts = ddtsQuery.data?.pages.flatMap((page) => page.receivedDdts) ?? [];

  return (
    <SplitLayout>
      <SplitMain sidebarOpen={isSidebarOpen} ref={scrollerRef}>
        <PageContainer>
          <Stack spacing={3}>
            <ReceivedDdtTabs onRefresh={() => ddtsQuery.refetch()} refreshing={ddtsQuery.isFetching} />

            {permission?.canTotals ? <ReceivedDdtTotalsCards /> : null}

            {ddtsQuery.isError ? <Alert severity="error">Non sono riuscito a caricare i DDT ricevuti.</Alert> : null}

            <ScrollToTopButton
              onClick={() => virtuoso.current?.scrollToIndex({ index: 0, align: 'start', behavior: 'smooth' })}
              visible={!topReached}
            />

            <DataTableContainer>
              <TableVirtuoso<ReceivedDdt>
                ref={virtuoso}
                atTopStateChange={setTopReached}
                customScrollParent={scrollerRef.current || undefined}
                data={ddts}
                components={ReceivedDdtTableComponents}
                endReached={() => {
                  if (!ddtsQuery.hasNextPage || ddtsQuery.isFetching) return;
                  ddtsQuery.fetchNextPage();
                }}
                fixedHeaderContent={() => (
                  <ReceivedDdtTableHeading>
                    <ReceivedDdtBar />
                  </ReceivedDdtTableHeading>
                )}
                computeItemKey={(_index, ddt) => `${ddt.year}-${ddt.id}`}
                itemContent={(_index, ddt) => <ReceivedDdtTableRowContent ddt={ddt} />}
              />
            </DataTableContainer>
          </Stack>
        </PageContainer>
        <ReceivedDdtAside />
      </SplitMain>
    </SplitLayout>
  );
};

export default ReceivedDdtListView;
