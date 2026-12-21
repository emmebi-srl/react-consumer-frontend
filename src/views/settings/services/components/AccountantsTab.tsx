import { Add, Delete, Edit, Refresh, Replay } from '@mui/icons-material';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  Chip,
  IconButton,
  Stack,
  TableCell,
  Tooltip,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import DataTable from '~/components/Table/DataTable';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableHeading from '~/components/Table/DataTableHeading';
import DataTableRow from '~/components/Table/DataTableRow';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import {
  useAccountantSendings,
  useAccountants,
  useMutateAccountant,
  useResendAccountantSending,
} from '~/proxies/aries-proxy/service-settings';
import { RouteConfig } from '~/routes/routeConfig';
import { Accountant, AccountantSending, AccountantSendingStatus } from '~/types/aries-proxy/service-settings';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp, getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import AccountantModal from './AccountantModal';

const statusChips: Record<AccountantSendingStatus, { label: string; color: 'success' | 'warning' | 'error' }> = {
  sent: { label: 'Inviata', color: 'success' },
  retrying: { label: 'Da ritentare', color: 'warning' },
  failed: { label: 'Non inviata', color: 'error' },
};

const heading = (labels: { label: string; align?: 'right' }[], rowCount: number) => (
  <DataTableHead>
    <DataTableHeading
      order="asc"
      orderBy=""
      rowCount={rowCount}
      headLabel={labels}
      numSelected={0}
      onRequestSort={() => {}}
      onSelectAllClick={() => {}}
      select={false}
      small
    />
  </DataTableHead>
);

const emptyRow = (colSpan: number, text: string) => (
  <DataTableRow sx={{ cursor: 'default' }}>
    <TableCell colSpan={colSpan}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {text}
      </Typography>
    </TableCell>
  </DataTableRow>
);

/**
 * Accountants that receive the new supplier invoices (inserted or imported, from the web app or Delphi) as a PDF with
 * the production costs; the ones without any production cost are not sent. The PeriodicReportsService sends them every hour with the SMTP of the internal alerts.
 */
const AccountantsTab = () => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const { data, isLoading, error } = useAccountants();
  const sendingsQuery = useAccountantSendings();
  const mutateAccountant = useMutateAccountant();
  const resendMutation = useResendAccountantSending();
  const accountants = data?.accountants ?? [];
  const sendings = sendingsQuery.data?.sendings ?? [];

  const run = async (mutation: Parameters<typeof mutateAccountant.mutateAsync>[0], successText: string) => {
    try {
      await mutateAccountant.mutateAsync(mutation);
      snackbar.success(successText);
    } catch (err) {
      snackbar.error(getApiErrorMessage(err, 'Operazione non riuscita.'));
    }
  };

  const edit = async (accountant?: Accountant) => {
    const answer = await modal.showModal({ component: AccountantModal, props: { accountant } });
    if (answer.action !== 'SAVE' || !('model' in answer)) return;
    await (accountant
      ? run({ action: 'edit', id: accountant.id, model: answer.model }, 'Commercialista salvato')
      : run({ action: 'add', model: answer.model }, 'Commercialista aggiunto'));
  };

  const remove = async (accountant: Accountant) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina commercialista',
        text: `Eliminare "${accountant.name}"?`,
        alertText: 'Viene eliminato anche lo storico dei suoi invii. Per sospendere gli invii disattivalo.',
        alertSeverity: 'warning',
      },
    });
    if (answer.action === 'YES') await run({ action: 'delete', id: accountant.id }, 'Commercialista eliminato');
  };

  const resend = async (sending: AccountantSending) => {
    try {
      await resendMutation.mutateAsync(sending.id);
      snackbar.success("La fattura verrà inviata di nuovo al prossimo giro del servizio (entro un'ora).");
    } catch (err) {
      snackbar.error(getApiErrorMessage(err, 'Operazione non riuscita.'));
    }
  };

  return (
    <Stack spacing={2.5}>
      {data && !data.isSmtpConfigured ? (
        <Alert severity="warning">
          Il server email degli alert interni non è configurato (scheda &quot;Alert interni&quot;): le fatture non
          vengono inviate finché non lo configuri.
        </Alert>
      ) : null}

      <Card variant="outlined">
        <CardHeader
          title="Commercialisti"
          subheader="Ricevono per email le nuove fatture fornitore, inserite o importate, con il dettaglio dei costi di produzione. Quelle senza alcun costo di produzione non vengono inviate. L'invio parte entro un'ora, quando la fattura non viene modificata da 15 minuti."
          slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 700 } } }}
          action={
            <Button startIcon={<Add />} onClick={() => void edit()} disabled={mutateAccountant.isPending}>
              Aggiungi
            </Button>
          }
        />
        {error ? <Alert severity="error">Non è stato possibile caricare i commercialisti.</Alert> : null}
        <DataTableContainer>
          <DataTable size="small">
            {heading(
              [
                { label: 'Nome' },
                { label: 'Email' },
                { label: 'Fatture dal' },
                { label: 'Stato' },
                { label: 'Azioni', align: 'right' },
              ],
              accountants.length,
            )}
            <DataTableBody>
              {accountants.map((accountant, index) => (
                <DataTableRow key={accountant.id} data-index={index} sx={{ cursor: 'default' }}>
                  <TableCell>
                    <Typography variant="body2">{accountant.name}</Typography>
                    {accountant.notes ? (
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {accountant.notes}
                      </Typography>
                    ) : null}
                  </TableCell>
                  <TableCell sx={{ wordBreak: 'break-all' }}>{accountant.email.split(';').join('; ')}</TableCell>
                  <TableCell>{getStringDateByUnixtimestamp(accountant.sendFromDate)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={accountant.isActive ? 'success' : 'default'}
                      label={accountant.isActive ? 'Attivo' : 'Disattivo'}
                    />
                  </TableCell>
                  <TableCell align="right" width={110}>
                    <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
                      <Tooltip title="Modifica">
                        <IconButton size="small" onClick={() => void edit(accountant)} aria-label="Modifica">
                          <Edit fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Elimina">
                        <IconButton size="small" onClick={() => void remove(accountant)} aria-label="Elimina">
                          <Delete fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </DataTableRow>
              ))}
              {!isLoading && accountants.length === 0
                ? emptyRow(5, 'Nessun commercialista: le fatture fornitore non vengono inviate.')
                : null}
            </DataTableBody>
          </DataTable>
        </DataTableContainer>
      </Card>

      <Card variant="outlined">
        <CardHeader
          title="Ultimi invii"
          subheader="Un invio non riuscito viene ritentato a ogni giro del servizio, fino a 5 tentativi."
          slotProps={{ title: { variant: 'subtitle1', sx: { fontWeight: 700 } } }}
          action={
            <Button
              startIcon={<Refresh />}
              onClick={() => void sendingsQuery.refetch()}
              disabled={sendingsQuery.isFetching}
            >
              Aggiorna
            </Button>
          }
        />
        {sendingsQuery.error ? <Alert severity="error">Non è stato possibile caricare gli invii.</Alert> : null}
        <DataTableContainer>
          <DataTable size="small">
            {heading(
              [
                { label: 'Fattura' },
                { label: 'Commercialista' },
                { label: 'Stato' },
                { label: 'Ultimo tentativo' },
                { label: '', align: 'right' },
              ],
              sendings.length,
            )}
            <DataTableBody>
              {sendings.map((sending, index) => {
                const chip = statusChips[sending.status];
                return (
                  <DataTableRow key={sending.id} data-index={index} sx={{ cursor: 'default' }}>
                    <TableCell>
                      <Typography
                        variant="body2"
                        component={RouterLink}
                        to={RouteConfig.SupplierInvoiceDetail.buildLink({
                          year: String(sending.invoiceYear),
                          invoiceId: String(sending.invoiceId),
                        })}
                        sx={{ color: 'inherit' }}
                      >
                        {sending.supplierInvoiceCode ?? `${sending.invoiceId}/${sending.invoiceYear}`}
                      </Typography>
                      <Typography variant="caption" component="div" sx={{ color: 'text.secondary' }}>
                        {sending.supplierName}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{sending.accountantName}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', wordBreak: 'break-all' }}>
                        {sending.recipients}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" color={chip.color} label={chip.label} />
                      {sending.lastError ? (
                        <Typography variant="caption" component="div" sx={{ color: 'error.main', mt: 0.5 }}>
                          {sending.lastError}
                        </Typography>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {sending.lastAttemptAt ? getStringDateTimeByUnixtimestamp(sending.lastAttemptAt) : '—'}
                      {sending.attempts > 1 ? (
                        <Typography variant="caption" component="div" sx={{ color: 'text.secondary' }}>
                          {sending.attempts} tentativi
                        </Typography>
                      ) : null}
                    </TableCell>
                    <TableCell align="right" width={60}>
                      <Tooltip title={sending.status === 'sent' ? 'Invia di nuovo' : 'Riprova'}>
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => void resend(sending)}
                            disabled={resendMutation.isPending}
                            aria-label="Invia di nuovo"
                          >
                            <Replay fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </DataTableRow>
                );
              })}
              {!sendingsQuery.isLoading && sendings.length === 0 ? emptyRow(5, 'Nessun invio.') : null}
            </DataTableBody>
          </DataTable>
        </DataTableContainer>
      </Card>
    </Stack>
  );
};

export default AccountantsTab;
