import { useMemo, useState } from 'react';
import { Stack } from '@mui/system';
import useVirtuosoStateRestoration from '~/hooks/useVirtuosoStateRestoration';
import PageContainer from '~/components/Layout/PageContainer';
import { useSupplierList } from '~/proxies/aries-proxy/suppliers';
import DataTableContainer from '~/components/Table/DataTableContainer';
import { TableComponents, TableVirtuoso } from 'react-virtuoso';
import { Supplier } from '~/types/aries-proxy/suppliers';
import ScrollToTopButton from '~/components/Table/ScrollToTopButton';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTable from '~/components/Table/DataTable';
import { useFilterState } from './state';
import SupplierTableRowContent from './components/SupplierTableRowContent';
import SupplierTableHeading from './components/SupplierTableHeading';
import SupplierBar from './components/SupplierBar';
import SupplierTableRow from './components/SupplierTableRow';
import SupplierTabs from './components/SupplierTabs';

const SuppliersTableComponents: TableComponents<Supplier> = {
  Table: DataTable,
  TableHead: DataTableHead,
  TableBody: DataTableBody,
  TableRow: ({ item, ...props }) => <SupplierTableRow entity={item} {...props} />,
};

const SupplierListView = () => {
  const [topReached, setTopReached] = useState<boolean>(true);
  const filters = useFilterState();

  const queryParams = useMemo(
    () => ({
      search: filters.search,
      statusId: filters.statusId,
      supplierTypeId: filters.supplierTypeId,
      includes: 'destinations',
    }),
    [filters.search, filters.statusId, filters.supplierTypeId],
  );

  const suppliersQuery = useSupplierList(queryParams);
  const suppliers = suppliersQuery.data?.pages.flatMap((page) => page.suppliers) ?? [];
  const {
    ref: virtuoso,
    restoreStateFrom,
    isScrolling,
  } = useVirtuosoStateRestoration(`suppliers:${JSON.stringify(queryParams)}`, suppliers.length > 0);

  return (
    <PageContainer>
      <Stack
        spacing={3}
        direction="column"
        sx={{
          flexGrow: 1,
          // Without this the flex item grows to the full list height and the page scrolls instead of the table.
          minHeight: 0,
        }}
      >
        <SupplierTabs />
        <ScrollToTopButton
          onClick={() => {
            virtuoso.current?.scrollToIndex({
              index: 0,
              align: 'start',
              behavior: 'smooth',
            });
          }}
          visible={!topReached}
        />
        <DataTableContainer sx={{ minHeight: 0 }}>
          <TableVirtuoso<Supplier>
            ref={virtuoso}
            restoreStateFrom={restoreStateFrom}
            isScrolling={isScrolling}
            atTopStateChange={setTopReached}
            atTopThreshold={100}
            overscan={{
              main: 1000,
              reverse: 1000,
            }}
            components={SuppliersTableComponents}
            data={suppliers}
            endReached={() => {
              if (!suppliersQuery.hasNextPage || suppliersQuery.isFetching) return;
              suppliersQuery.fetchNextPage();
            }}
            fixedHeaderContent={() => (
              <SupplierTableHeading>
                <SupplierBar />
              </SupplierTableHeading>
            )}
            computeItemKey={(_index: number, supplier: Supplier) => supplier.id}
            itemContent={(_index: number, supplier: Supplier) => {
              return <SupplierTableRowContent supplier={supplier} />;
            }}
          />
        </DataTableContainer>
      </Stack>
    </PageContainer>
  );
};
export default SupplierListView;
