import { forwardRef, useMemo, useRef, useState } from 'react';
import { Alert, Stack, TableCell } from '@mui/material';
import { TableComponents, TableVirtuoso, TableVirtuosoHandle } from 'react-virtuoso';
import PageContainer from '~/components/Layout/PageContainer';
import SplitLayout from '~/components/Layout/SplitLayout';
import SplitMain from '~/components/Layout/SplitMain';
import DataTable from '~/components/Table/DataTable';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableHeading, { ColumnConfig } from '~/components/Table/DataTableHeading';
import DataTableRow, { DataTableRowProps } from '~/components/Table/DataTableRow';
import ScrollToTopButton from '~/components/Table/ScrollToTopButton';
import { MainLabel, SecondaryLabel } from '~/components/Table/TableLabels';
import { useSupplierInvoiceInstallmentsSearch } from '~/proxies/aries-proxy/supplier-invoice-installments';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { SupplierInvoiceInstallment } from '~/types/aries-proxy/supplier-invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import InstallmentStatusChip from './components/InstallmentStatusChip';
import SupplierInvoicePaymentsAside from './components/SupplierInvoicePaymentsAside';
import SupplierInvoicePaymentsBar from './components/SupplierInvoicePaymentsBar';
import SupplierInvoicePaymentsTabs from './components/SupplierInvoicePaymentsTabs';
import SupplierInvoicePaymentsTotalsCards from './components/SupplierInvoicePaymentsTotalsCards';
import { toEuro, toInstallmentId } from './installmentHelpers';
import { toInstallmentSearchRequest, useActivate, useFilterState, useIsActive, useIsSidebarOpen } from './state';

const COLUMNS: ColumnConfig<'id'>[] = [
  { id: 'due', label: 'Scadenza', align: 'left' },
  { id: 'invoice', label: 'Fattura', align: 'left' },
  { id: 'supplier', label: 'Fornitore', align: 'left' },
  { id: 'status', label: 'Stato', align: 'left' },
  { id: 'payment', label: 'Pagamento', align: 'left' },
  { id: 'amount', label: 'Importo', align: 'right' },
  { id: 'remaining', label: 'Residuo', align: 'right' },
];

const InstallmentTableRow = forwardRef<HTMLTableRowElement, DataTableRowProps & { item: SupplierInvoiceInstallment }>(
  ({ item, ...props }, ref) => {
    const activate = useActivate();
    const isActive = useIsActive();
    const id = toInstallmentId(item);
    return <DataTableRow {...props} ref={ref} active={isActive(id)} onClick={() => activate(id)} />;
  },
);

const InstallmentTableComponents: TableComponents<SupplierInvoiceInstallment> = {
  Table: DataTable,
  TableHead: DataTableHead,
  TableBody: DataTableBody,
  TableRow: ({ item, ...props }) => <InstallmentTableRow item={item} {...props} />,
};

const InstallmentRowContent: React.FC<{ installment: SupplierInvoiceInstallment }> = ({ installment }) => (
  <>
    <TableCell width={110}>
      <MainLabel>{getStringDateByUnixtimestamp(installment.dueDate)}</MainLabel>
    </TableCell>
    <TableCell width={190}>
      <MainLabel>
        {installment.invoiceId}/{installment.invoiceYear}
      </MainLabel>
      <SecondaryLabel>
        {installment.supplierInvoiceCode} del {getStringDateByUnixtimestamp(installment.invoiceDate)}
      </SecondaryLabel>
    </TableCell>
    <TableCell sx={{ maxWidth: 0, minWidth: 220 }}>
      <MainLabel title={installment.supplierName ?? undefined}>{installment.supplierName ?? '-'}</MainLabel>
      {installment.notes ? <SecondaryLabel title={installment.notes}>{installment.notes}</SecondaryLabel> : null}
    </TableCell>
    <TableCell width={190}>
      <InstallmentStatusChip installment={installment} />
    </TableCell>
    <TableCell sx={{ maxWidth: 0, minWidth: 160 }}>
      <MainLabel>{installment.paymentType ?? '-'}</MainLabel>
      <SecondaryLabel title={installment.paymentCondition ?? undefined}>
        {installment.paymentCondition ?? '-'}
      </SecondaryLabel>
    </TableCell>
    <TableCell align="right" width={120}>
      <MainLabel>{toEuro(installment.amount)}</MainLabel>
    </TableCell>
    <TableCell align="right" width={120}>
      <MainLabel>{toEuro(installment.remainingAmount)}</MainLabel>
    </TableCell>
  </>
);

/** Schedule of the supplier invoice installments: to pay, overdue, unsolved, paid. A click opens the aside. */
const SupplierInvoicePaymentsView = () => {
  const filters = useFilterState();
  const isSidebarOpen = useIsSidebarOpen();
  const { permission } = useModulePermission(AriesModule.SupplierInvoices);
  const virtuoso = useRef<TableVirtuosoHandle>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [topReached, setTopReached] = useState(true);
  const query = useSupplierInvoiceInstallmentsSearch(useMemo(() => toInstallmentSearchRequest(filters), [filters]));
  const installments = query.data?.pages.flatMap((page) => page.installments) ?? [];

  return (
    <SplitLayout>
      <SplitMain sidebarOpen={isSidebarOpen} ref={scrollerRef}>
        <PageContainer>
          <Stack spacing={3}>
            <SupplierInvoicePaymentsTabs onRefresh={() => void query.refetch()} refreshing={query.isFetching} />

            {permission?.canTotals ? <SupplierInvoicePaymentsTotalsCards /> : null}

            {query.isError ? <Alert severity="error">Non sono riuscito a caricare i pagamenti.</Alert> : null}

            <ScrollToTopButton
              onClick={() => virtuoso.current?.scrollToIndex({ index: 0, align: 'start', behavior: 'smooth' })}
              visible={!topReached}
            />

            <DataTableContainer>
              <TableVirtuoso<SupplierInvoiceInstallment>
                ref={virtuoso}
                atTopStateChange={setTopReached}
                customScrollParent={scrollerRef.current || undefined}
                data={installments}
                components={InstallmentTableComponents}
                endReached={() => {
                  if (!query.hasNextPage || query.isFetching) return;
                  void query.fetchNextPage();
                }}
                fixedHeaderContent={() => (
                  <DataTableHeading
                    order="desc"
                    orderBy="id"
                    headLabel={COLUMNS}
                    numSelected={0}
                    rowCount={0}
                    onRequestSort={() => {}}
                    onSelectAllClick={() => {}}
                    select={false}
                  >
                    <SupplierInvoicePaymentsBar />
                  </DataTableHeading>
                )}
                computeItemKey={(_index, installment) => toInstallmentId(installment)}
                itemContent={(_index, installment) => <InstallmentRowContent installment={installment} />}
              />
            </DataTableContainer>
          </Stack>
        </PageContainer>
        <SupplierInvoicePaymentsAside />
      </SplitMain>
    </SplitLayout>
  );
};

export default SupplierInvoicePaymentsView;
