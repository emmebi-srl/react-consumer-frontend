import { useState } from 'react';
import { Delete, MarkEmailRead, MarkEmailUnread, Print } from '@mui/icons-material';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Divider,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { isAxiosError } from 'axios';
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import SplitAside from '~/components/Layout/SplitAside';
import { AsideContentView } from '~/components/Layout/SplitAside/AsideContentView';
import { AsideSummaryView } from '~/components/Layout/SplitAside/AsideSummaryView';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import PdfPreviewModal from '~/components/Modals/PdfPreviewModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getReportGroupPdf, printReportGroup, ReportGroupPrintKind } from '~/proxies/aries-proxy/api/report-groups';
import { useDeleteReportGroup, useReportGroupById, useReportGroupLookups } from '~/proxies/aries-proxy/report-groups';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { ReportGroup } from '~/types/aries-proxy/report-groups';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import {
  NEW_REPORT_GROUP_SELECTION,
  parseReportGroupSelectionId,
  toReportGroupSelectionId,
  useActivate,
  useActiveId,
  useIsSidebarOpen,
  useResetSelection,
} from '../state';
import ReportGroupForm from './ReportGroupForm';
import ReportGroupReportsSection from './ReportGroupReportsSection';

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

const Loading = () => (
  <Stack sx={{ alignItems: 'center', justifyContent: 'center', minHeight: 180 }}>
    <CircularProgress />
  </Stack>
);

/** Same rows as the totals of the Delphi print: the triggers keep them in resoconto_totali. */
const TotalsTable: React.FC<{ reportGroup: ReportGroup }> = ({ reportGroup }) => {
  const rows = [
    { label: 'Manutenzione', cost: reportGroup.maintenanceCost, price: reportGroup.maintenancePrice },
    { label: 'Diritto di chiamata', cost: reportGroup.rightCallCost, price: reportGroup.rightCallPrice },
    { label: 'Lavoro', cost: reportGroup.workCost, price: reportGroup.workPrice },
    {
      label: reportGroup.includeExpenses ? 'Viaggi' : 'Viaggi (non addebitati)',
      cost: reportGroup.travelCost,
      price: reportGroup.travelPrice,
    },
    { label: 'Materiale', cost: reportGroup.productsCost, price: reportGroup.productsPrice },
    { label: 'Extra', cost: reportGroup.extraCost, price: reportGroup.extraPrice },
  ].filter((row) => row.cost || row.price);
  const margin = reportGroup.totalPrice - reportGroup.totalCost;

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Voce</TableCell>
          <TableCell align="right">Costo</TableCell>
          <TableCell align="right">Prezzo</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.label}>
            <TableCell>{row.label}</TableCell>
            <TableCell align="right">{toEuro(row.cost)}</TableCell>
            <TableCell align="right">{toEuro(row.price)}</TableCell>
          </TableRow>
        ))}
        <TableRow>
          <TableCell>
            <Typography variant="subtitle2">Totale</Typography>
          </TableCell>
          <TableCell align="right">
            <Typography variant="subtitle2">{toEuro(reportGroup.totalCost)}</Typography>
          </TableCell>
          <TableCell align="right">
            <Typography variant="subtitle2">{toEuro(reportGroup.totalPrice)}</Typography>
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell colSpan={2}>Margine</TableCell>
          <TableCell align="right" sx={{ color: margin < 0 ? 'error.main' : undefined }}>
            {toEuro(margin)}
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
};

const EmailsList: React.FC<{ reportGroup: ReportGroup }> = ({ reportGroup }) => {
  const emails = reportGroup.emails ?? [];
  if (!emails.length) return null;
  return (
    <>
      <Divider />
      <Typography variant="subtitle2">Email</Typography>
      <Stack spacing={1}>
        {emails.map((email) => (
          <Stack key={email.id} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
            {email.isRead ? (
              <MarkEmailRead fontSize="small" color="success" titleAccess="Letta" />
            ) : (
              <MarkEmailUnread fontSize="small" color="disabled" titleAccess="Non letta" />
            )}
            <Stack sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap title={email.subject ?? undefined}>
                {email.documentType === 'sollecito_resoconto' ? 'Sollecito · ' : ''}
                {email.subject || '(senza oggetto)'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                {getStringDateTimeByUnixtimestamp(email.sentAt)} · {email.recipients}
              </Typography>
            </Stack>
          </Stack>
        ))}
      </Stack>
    </>
  );
};

const ReportGroupActions: React.FC<{ reportGroup: ReportGroup }> = ({ reportGroup }) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const resetSelection = useResetSelection();
  const { permission } = useModulePermission(AriesModule.ReportGroups);
  const deleteMutation = useDeleteReportGroup();
  const [printMenu, setPrintMenu] = useState<HTMLElement | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const openPdf = async (load: () => Promise<{ data: Blob }>, title: string, notFound: string) => {
    setPrintMenu(null);
    setLoadingPdf(true);
    try {
      const pdf = new Blob([(await load()).data], { type: 'application/pdf' });
      modal.showModal({ component: PdfPreviewModal, props: { pdf, title } });
    } catch (error) {
      snackbar.error(
        isAxiosError(error) && error.response?.status === 404
          ? notFound
          : getApiErrorMessage(error, 'Non Ã¨ stato possibile aprire il PDF.'),
      );
    } finally {
      setLoadingPdf(false);
    }
  };

  const name = `${reportGroup.id}/${reportGroup.year}`;
  // As the Delphi print dialog: for the customer (report1), with the order number request, internal (report2).
  const print = (kind: ReportGroupPrintKind) =>
    openPdf(
      () => printReportGroup(reportGroup.year, reportGroup.id, kind),
      kind === 'internal' ? `Resoconto interno ${name}` : `Resoconto ${name}`,
      'Resoconto non trovato.',
    );
  // The PDF archived when Aries printed the report group, the one sent by mail.
  const showArchived = () =>
    openPdf(
      () => getReportGroupPdf(reportGroup.year, reportGroup.id),
      `Resoconto ${name} (archiviato)`,
      'Nessun PDF archiviato: il resoconto non Ã¨ mai stato stampato da Aries.',
    );
  const remove = async () => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina resoconto',
        text: `Eliminare il resoconto ${reportGroup.id}/${reportGroup.year}? I rapporti associati tornano da fatturare.`,
        alertText: reportGroup.invoiceId
          ? `Il resoconto è collegato alla fattura ${reportGroup.invoiceId}/${reportGroup.invoiceYear}.`
          : undefined,
        alertSeverity: 'warning',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await deleteMutation.mutateAsync({ year: reportGroup.year, id: reportGroup.id });
      snackbar.success('Resoconto eliminato');
      resetSelection();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il resoconto.'));
    }
  };

  if (!permission?.canPrint && !permission?.canDelete) return null;

  return (
    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
      {permission.canPrint ? (
        <>
          <Button
            variant="outlined"
            startIcon={loadingPdf ? <CircularProgress size={16} /> : <Print />}
            onClick={(event) => setPrintMenu(event.currentTarget)}
            disabled={loadingPdf}
          >
            Stampa
          </Button>
          <Menu anchorEl={printMenu} open={!!printMenu} onClose={() => setPrintMenu(null)}>
            <MenuItem onClick={() => void print('customer')}>
              <ListItemText primary="Per il cliente" />
            </MenuItem>
            <MenuItem onClick={() => void print('order')}>
              <ListItemText
                primary="Per il cliente, con numero d'ordine"
                secondary="Chiede il numero d'ordine per fatturare"
              />
            </MenuItem>
            {permission.canPrices ? (
              <MenuItem onClick={() => void print('internal')}>
                <ListItemText primary="Interna" secondary="Codici, costi, margine e ore" />
              </MenuItem>
            ) : null}
            <Divider />
            <MenuItem onClick={() => void showArchived()}>
              <ListItemText primary="PDF archiviato" secondary="L'ultimo stampato da Aries" />
            </MenuItem>
          </Menu>
        </>
      ) : null}
      {permission.canDelete ? (
        <Button
          color="error"
          variant="text"
          startIcon={<Delete />}
          onClick={() => void remove()}
          loading={deleteMutation.isPending}
        >
          Elimina
        </Button>
      ) : null}
    </Stack>
  );
};

const ExistingReportGroupContent: React.FC<{ year: number; id: number }> = ({ year, id }) => {
  const query = useReportGroupById(year, id);
  const { permission } = useModulePermission(AriesModule.ReportGroups);
  const reportGroup = query.data;
  const canEdit = !!permission?.canEdit;
  const showPrices = !!permission?.canPrices;

  return (
    <>
      <AsideSummaryView
        title={`Resoconto ${id}/${year}`}
        subtitle={reportGroup ? (reportGroup.customerName ?? '') : 'Caricamento...'}
      />
      <AsideContentView sx={{ gap: 2.5, overflowY: 'auto' }}>
        {query.isLoading ? <Loading /> : null}
        {query.isError ? <Alert severity="error">Non sono riuscito a caricare il resoconto.</Alert> : null}
        {query.isSuccess && !reportGroup ? <Alert severity="warning">Resoconto non trovato.</Alert> : null}
        {reportGroup ? (
          <>
            <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
              <DelphiColorChip
                label={reportGroup.status?.name ?? String(reportGroup.statusId)}
                delphiColor={reportGroup.status?.color}
              />
              <Chip size="small" variant="outlined" label={reportGroup.type?.name ?? `Tipo ${reportGroup.typeId}`} />
              {reportGroup.invoiceId ? (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Fattura ${reportGroup.invoiceId}/${reportGroup.invoiceYear}`}
                />
              ) : null}
              {reportGroup.isPrinted ? <Chip size="small" color="success" variant="outlined" label="Stampato" /> : null}
              {reportGroup.sentAt ? (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Inviato il ${getStringDateTimeByUnixtimestamp(reportGroup.sentAt)}`}
                />
              ) : null}
            </Stack>
            <ReportGroupActions reportGroup={reportGroup} />
            <Divider />
            <ReportGroupForm reportGroup={reportGroup} canSave={canEdit} />
            <Divider />
            <ReportGroupReportsSection reportGroup={reportGroup} canEdit={canEdit} showPrices={showPrices} />
            {showPrices ? (
              <>
                <Divider />
                <Typography variant="subtitle2">Totali</Typography>
                <TotalsTable reportGroup={reportGroup} />
              </>
            ) : null}
            <EmailsList reportGroup={reportGroup} />
          </>
        ) : null}
      </AsideContentView>
    </>
  );
};

const NewReportGroupContent: React.FC = () => {
  const activate = useActivate();
  const { permission } = useModulePermission(AriesModule.ReportGroups);
  const lookupsQuery = useReportGroupLookups();

  return (
    <>
      <AsideSummaryView title="Nuovo resoconto" subtitle="Dopo la creazione aggiungi i rapporti" />
      <AsideContentView sx={{ gap: 2.5, overflowY: 'auto' }}>
        {lookupsQuery.isLoading ? <Loading /> : null}
        {lookupsQuery.isError ? <Alert severity="error">Non sono riuscito a caricare stati e tipi.</Alert> : null}
        {lookupsQuery.data ? (
          <ReportGroupForm
            canSave={!!permission?.canInsert}
            // The aside moves to the new report group, where the reports are added.
            onCreated={(created) => activate(toReportGroupSelectionId(created))}
          />
        ) : null}
      </AsideContentView>
    </>
  );
};

/** The aside edits the selected report group (or a new one): there is no detail page. */
const ReportGroupAside = () => {
  const activeId = useActiveId();
  const isSidebarOpen = useIsSidebarOpen();
  const reset = useResetSelection();
  const selection = parseReportGroupSelectionId(activeId);

  return (
    <SplitAside open={isSidebarOpen} onClose={reset} width={640}>
      {activeId === NEW_REPORT_GROUP_SELECTION ? <NewReportGroupContent key={activeId} /> : null}
      {selection ? <ExistingReportGroupContent key={activeId} year={selection.year} id={selection.id} /> : null}
    </SplitAside>
  );
};

export default ReportGroupAside;
