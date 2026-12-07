import { useMemo, useRef, useState } from 'react';
import { Chip, Stack, TableCell } from '@mui/material';
import { TableComponents, TableVirtuoso, TableVirtuosoHandle } from 'react-virtuoso';
import SupplierInvoiceTabs from './components/SupplierInvoiceTabs';
import PageContainer from '~/components/Layout/PageContainer';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTable from '~/components/Table/DataTable';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableBody from '~/components/Table/DataTableBody';
import ScrollToTopButton from '~/components/Table/ScrollToTopButton';
import { MainLabel, SecondaryLabel } from '~/components/Table/TableLabels';
import SplitLayout from '~/components/Layout/SplitLayout';
import SplitMain from '~/components/Layout/SplitMain';
import { useSupplierInvoicesSearch } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoice, SUPPLIER_INVOICE_OPEN_STATUS_IDS } from '~/types/aries-proxy/supplier-invoices';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney } from '~/utils/money';
import SdICoopHealthBanner from '~/views/invoices/components/SdICoopHealthBanner';
import SupplierInvoiceBar from './components/SupplierInvoiceBar';
import SupplierInvoiceAside from './components/SupplierInvoiceAside';
import SupplierInvoiceTableHeading from './components/SupplierInvoiceTableHeading';
import SupplierInvoiceTableRow from './components/SupplierInvoiceTableRow';
import { useFilterState, useIsSidebarOpen } from './state';

const SupplierInvoiceTableComponents: TableComponents<SupplierInvoice> = {
  Table: DataTable,
  TableHead: DataTableHead,
  TableBody: DataTableBody,
  TableRow: ({ item, ...props }) => <SupplierInvoiceTableRow item={item} {...props} />,
};

const formatCurrency = (value: number) => formatMoney({ amount: value.toString(), currency: 'EUR' });

const SupplierInvoiceTableRowContent: React.FC<{ invoice: SupplierInvoice }> = ({ invoice }) => {
  const productCount = invoice.products?.length ?? 0;

  return (
    <>
      <TableCell align="right">
        <MainLabel>{invoice.id}</MainLabel>
        <SecondaryLabel>{invoice.year}</SecondaryLabel>
      </TableCell>
      <TableCell>
        <MainLabel>{getStringDateByUnixtimestamp(invoice.invoiceDate)}</MainLabel>
        <SecondaryLabel>{invoice.supplierInvoiceCode || '-'}</SecondaryLabel>
      </TableCell>
      <TableCell>
        <MainLabel>{invoice.supplier?.companyName ?? `#${invoice.supplierId}`}</MainLabel>
        <SecondaryLabel>{invoice.supplier?.vatNumber ?? invoice.supplier?.supplierCode ?? '-'}</SecondaryLabel>
      </TableCell>
      <TableCell>
        <Chip size="small" label={invoice.status?.name ?? invoice.statusId} />
      </TableCell>
      <TableCell>
        <SecondaryLabel>{invoice.type?.name ?? invoice.typeId}</SecondaryLabel>
      </TableCell>
      <TableCell>
        <SecondaryLabel>{invoice.causal?.name ?? invoice.causalId}</SecondaryLabel>
      </TableCell>
      <TableCell align="center">
        <Chip size="small" label={productCount} />
      </TableCell>
      <TableCell align="right">
        <MainLabel>{formatCurrency(invoice.totalAmount)}</MainLabel>
        <SecondaryLabel>{invoice.paymentCondition?.name ?? '-'}</SecondaryLabel>
      </TableCell>
    </>
  );
};

const SupplierInvoiceListView = () => {
  const filters = useFilterState();
  const isSidebarOpen = useIsSidebarOpen();
  const virtuoso = useRef<TableVirtuosoHandle>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [topReached, setTopReached] = useState(true);

  const queryParams = useMemo(
    () => ({
      search: filters.search,
      year: filters.year,
      statusId: filters.statusId,
      statusIds: filters.open ? SUPPLIER_INVOICE_OPEN_STATUS_IDS : undefined,
      typeId: filters.typeId,
      causalId: filters.causalId,
      includes: 'supplier,status,type,causal,products,payment_condition,activity',
    }),
    [filters.causalId, filters.search, filters.statusId, filters.open, filters.typeId, filters.year],
  );

  const invoicesQuery = useSupplierInvoicesSearch(queryParams);
  const invoices = invoicesQuery.data?.pages.flatMap((page) => page.supplierInvoices) ?? [];

  return (
    <SplitLayout>
      <SplitMain sidebarOpen={isSidebarOpen} ref={scrollerRef}>
        <PageContainer>
          <Stack spacing={3}>
            <SupplierInvoiceTabs onRefresh={() => invoicesQuery.refetch()} refreshing={invoicesQuery.isFetching} />

            <SdICoopHealthBanner scope="received" />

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
              <TableVirtuoso<SupplierInvoice>
                ref={virtuoso}
                atTopStateChange={setTopReached}
                customScrollParent={scrollerRef.current || undefined}
                data={invoices}
                components={SupplierInvoiceTableComponents}
                endReached={() => {
                  if (!invoicesQuery.hasNextPage || invoicesQuery.isFetching) return;
                  invoicesQuery.fetchNextPage();
                }}
                fixedHeaderContent={() => (
                  <SupplierInvoiceTableHeading>
                    <SupplierInvoiceBar />
                  </SupplierInvoiceTableHeading>
                )}
                computeItemKey={(_index, invoice) => `${invoice.year}-${invoice.id}`}
                itemContent={(_index, invoice) => <SupplierInvoiceTableRowContent invoice={invoice} />}
              />
            </DataTableContainer>
          </Stack>
        </PageContainer>
        <SupplierInvoiceAside />
      </SplitMain>
    </SplitLayout>
  );
};

export default SupplierInvoiceListView;
