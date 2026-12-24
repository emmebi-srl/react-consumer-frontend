import { useState } from 'react';
import { Alert, Button, CircularProgress, FormControlLabel, Stack, Switch, TableCell } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import PageContainer from '~/components/Layout/PageContainer';
import DataTable from '~/components/Table/DataTable';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableHeading, { ColumnConfig } from '~/components/Table/DataTableHeading';
import DataTableRow from '~/components/Table/DataTableRow';
import { MainLabel, SecondaryLabel } from '~/components/Table/TableLabels';
import useSnackbar from '~/hooks/useSnackbar';
import {
  useReceivedSupplierEInvoices,
  useSetReceivedSupplierEInvoiceIgnored,
} from '~/proxies/aries-proxy/supplier-invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { AriesModule } from '~/types/aries-proxy/users';
import { SupplierInvoiceReceived } from '~/types/aries-proxy/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import { RECEIVED_ID_PARAM } from '../supplierInvoiceHelpers';
import SdICoopHealthBanner from '~/views/invoices/components/SdICoopHealthBanner';
import SupplierInvoiceTabs from '../list/components/SupplierInvoiceTabs';

const COLUMNS: ColumnConfig<'id'>[] = [
  { id: 'supplier', label: 'Fornitore', align: 'left' },
  { id: 'number', label: 'Numero', align: 'left' },
  { id: 'date', label: 'Data', align: 'left' },
  { id: 'received', label: 'Ricevuta', align: 'left' },
  { id: 'total', label: 'Totale', align: 'right' },
  { id: 'actions', label: 'Azioni', align: 'right' },
];

/**
 * "Da importare" tab of the supplier invoices: e-invoices received (SDICoop channel, Servizi massivi, Fatture e
 * Corrispettivi) whose file is not on an invoice yet. The ones that must not be imported can be ignored, and restored
 * from "Mostra ignorate".
 */
const SupplierInvoiceReceivedView = () => {
  const { permission } = useModulePermission(AriesModule.SupplierInvoices);
  const snackbar = useSnackbar();
  const [showIgnored, setShowIgnored] = useState(false);
  const query = useReceivedSupplierEInvoices({ ignored: showIgnored });
  const ignoreMutation = useSetReceivedSupplierEInvoiceIgnored();

  const setIgnored = async (invoice: SupplierInvoiceReceived, ignored: boolean) => {
    try {
      await ignoreMutation.mutateAsync({ id: invoice.id, ignored });
      snackbar.success(ignored ? 'Fattura ignorata: la ritrovi in "Mostra ignorate"' : 'Fattura ripristinata');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile aggiornare la fattura ricevuta.'));
    }
  };

  return (
    <PageContainer>
      <Stack spacing={3}>
        <SupplierInvoiceTabs receivedPage onRefresh={() => void query.refetch()} refreshing={query.isFetching} />

        <SdICoopHealthBanner scope="received" />
        <FormControlLabel
          control={<Switch checked={showIgnored} onChange={(event) => setShowIgnored(event.target.checked)} />}
          label="Mostra ignorate"
        />
        {query.isError ? <Alert severity="error">Non sono riuscito a leggere le fatture ricevute.</Alert> : null}
        {query.isLoading ? <CircularProgress /> : null}
        {query.data?.length === 0 ? (
          <Alert severity="info">
            {showIgnored ? 'Nessuna fattura ignorata.' : 'Nessuna fattura ricevuta da importare dal canale SDICoop.'}
          </Alert>
        ) : null}
        {query.data?.length ? (
          <DataTableContainer>
            <DataTable>
              <DataTableHead>
                <DataTableHeading
                  order="desc"
                  orderBy="id"
                  headLabel={COLUMNS}
                  numSelected={0}
                  rowCount={0}
                  onRequestSort={() => {}}
                  onSelectAllClick={() => {}}
                  select={false}
                />
              </DataTableHead>
              <DataTableBody>
                {query.data.map((invoice) => (
                  <DataTableRow key={invoice.id}>
                    <TableCell>
                      <MainLabel>{invoice.supplierName ?? invoice.fileName}</MainLabel>
                      <SecondaryLabel>{invoice.error ?? invoice.fileName}</SecondaryLabel>
                    </TableCell>
                    <TableCell>
                      <MainLabel>{invoice.number ?? '-'}</MainLabel>
                    </TableCell>
                    <TableCell>
                      <MainLabel>{getStringDateByUnixtimestamp(invoice.date)}</MainLabel>
                    </TableCell>
                    <TableCell>
                      <MainLabel>{getStringDateByUnixtimestamp(invoice.receivedAt)}</MainLabel>
                    </TableCell>
                    <TableCell align="right">
                      <MainLabel>
                        {invoice.totalAmount === null || invoice.totalAmount === undefined
                          ? '-'
                          : formatMoney(newMoney(invoice.totalAmount, 'EUR'))}
                      </MainLabel>
                    </TableCell>
                    <TableCell align="right">
                      {permission?.canInsert ? (
                        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                          <Button
                            size="small"
                            disabled={ignoreMutation.isPending}
                            onClick={() => void setIgnored(invoice, !showIgnored)}
                          >
                            {showIgnored ? 'Ripristina' : 'Ignora'}
                          </Button>
                          {!showIgnored && !invoice.error ? (
                            <Button
                              size="small"
                              variant="contained"
                              component={RouterLink}
                              to={`${RouteConfig.SupplierInvoiceNew.buildLink()}?${RECEIVED_ID_PARAM}=${invoice.id}`}
                            >
                              Importa
                            </Button>
                          ) : null}
                        </Stack>
                      ) : null}
                    </TableCell>
                  </DataTableRow>
                ))}
              </DataTableBody>
            </DataTable>
          </DataTableContainer>
        ) : null}
      </Stack>
    </PageContainer>
  );
};

export default SupplierInvoiceReceivedView;
