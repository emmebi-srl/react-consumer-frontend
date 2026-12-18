import { Add, ChevronRight, DeleteOutlined, Edit, Lock, Visibility } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import SplitAside from '~/components/Layout/SplitAside';
import { AsideContentView } from '~/components/Layout/SplitAside/AsideContentView';
import { AsideSummaryView } from '~/components/Layout/SplitAside/AsideSummaryView';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useCreateNextQuoteRevision, useDeleteQuoteLot, useQuoteById } from '~/proxies/aries-proxy/quotes';
import { RouteConfig } from '~/routes/routeConfig';
import { QuoteLot } from '~/types/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import QuoteTotalsSummary from '../../components/QuoteTotalsSummary';
import { formatEuro, formatQuoteDate } from '../../components/quoteFormat';
import { computeItemsTotals, profitTone, sumLotTotals } from '../../quoteCalculations';
import { useActiveId, useIsSidebarOpen, useResetSelection } from '../state';
import QuoteStatusChip from '../../components/QuoteStatusChip';

const ASIDE_INCLUDES =
  'revisions,revisions.customer,revisions.destination,revisions.lots,revisions.lots.items,revisions.locked,status,type';

const parseQuoteSelectionId = (activeId: string | null) => {
  if (!activeId) return null;
  const [year, quoteId] = activeId.split(':').map(Number);
  if (!year || !quoteId) return null;
  return { quoteId, year };
};

interface LotRowsProps {
  quoteId: number;
  year: number;
  revisionId: number;
  lots: QuoteLot[];
  locked: boolean;
}

const LotRows: React.FC<LotRowsProps> = ({ lots, quoteId, revisionId, year, locked }) => {
  const deleteLot = useDeleteQuoteLot();
  const modal = useModal();
  const snackbar = useSnackbar();
  const navigate = useNavigate();

  const handleDelete = async (lot: QuoteLot) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina lotto',
        text: `Eliminare il lotto ${lot.position} «${lot.lotName || 'senza nome'}» con le sue ${lot.items?.length ?? 0} righe?`,
        alertText: 'I lotti successivi scalano di una posizione.',
        alertSeverity: 'warning',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await deleteLot.mutateAsync({ id: quoteId, position: lot.position, revisionId, year });
      snackbar.success('Lotto eliminato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il lotto.'));
    }
  };

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell sx={{ width: 32 }}>#</TableCell>
          <TableCell>Lotto</TableCell>
          <TableCell align="right">Totale</TableCell>
          <TableCell align="right">Utile</TableCell>
          <TableCell sx={{ width: 40 }} />
        </TableRow>
      </TableHead>
      <TableBody>
        {lots.map((lot) => {
          const totals = computeItemsTotals(lot.items);
          return (
            <TableRow
              key={lot.position}
              hover
              sx={{ cursor: 'pointer' }}
              onClick={() =>
                navigate(
                  RouteConfig.QuoteLotEdit.buildLink({
                    lotPosition: String(lot.position),
                    quoteId: String(quoteId),
                    revisionId: String(revisionId),
                    year: String(year),
                  }),
                )
              }
            >
              <TableCell>{lot.position}</TableCell>
              <TableCell>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {lot.lotName || 'Senza nome'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {lot.items?.length ?? 0} righe
                  {lot.optional ? ' · optional' : ''}
                </Typography>
              </TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {formatEuro(totals.total.price)}
              </TableCell>
              <TableCell
                align="right"
                sx={{ whiteSpace: 'nowrap', color: `${profitTone(totals.total.profit)}.main`, fontWeight: 600 }}
              >
                {formatEuro(totals.total.profit)}
              </TableCell>
              <TableCell align="right" onClick={(event) => event.stopPropagation()}>
                {locked ? (
                  <ChevronRight fontSize="small" color="action" />
                ) : (
                  <Tooltip title="Elimina lotto">
                    <IconButton
                      size="small"
                      aria-label={`Elimina lotto ${lot.position}`}
                      onClick={() => void handleDelete(lot)}
                      disabled={deleteLot.isPending}
                    >
                      <DeleteOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

/** Side panel of the quote list: current revision with its lots and totals, the other revisions. */
const QuoteAside = () => {
  const activeId = useActiveId();
  const isSidebarOpen = useIsSidebarOpen();
  const reset = useResetSelection();
  const selection = parseQuoteSelectionId(activeId);
  const createRevision = useCreateNextQuoteRevision();
  const modal = useModal();
  const snackbar = useSnackbar();
  const navigate = useNavigate();

  const quoteQuery = useQuoteById(selection?.year ?? 0, selection?.quoteId ?? 0, { includes: ASIDE_INCLUDES });

  const quote = quoteQuery.data?.quotes[0];
  const revisions = [...(quote?.revisions ?? [])].sort((a, b) => b.id - a.id);
  const currentRevision = revisions.find((revision) => revision.id === quote?.revisionId) ?? revisions[0];
  const lots = [...(currentRevision?.lots ?? [])].sort((a, b) => a.position - b.position);
  const locked = !!currentRevision?.locked;
  const totals = sumLotTotals(lots.map((lot) => computeItemsTotals(lot.items)));

  const revisionLink = (revisionId: number) =>
    quote
      ? RouteConfig.QuoteRevisionEdit.buildLink({
          quoteId: String(quote.id),
          revisionId: String(revisionId),
          year: String(quote.year),
        })
      : '';

  const handleNewRevision = async () => {
    if (!selection || !currentRevision) return;
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Nuova revisione',
        text: `Creare una nuova revisione copiando la revisione ${currentRevision.id} con i suoi lotti?`,
        alertText: 'La revisione attuale diventa di sola lettura.',
        alertSeverity: 'info',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      const created = await createRevision.mutateAsync({ id: selection.quoteId, year: selection.year });
      const next = created.revisions.at(0);
      snackbar.success(next ? `Revisione ${next.id} creata` : 'Revisione creata');
      if (next) navigate(revisionLink(next.id));
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare la revisione.'));
    }
  };

  const destination = currentRevision?.destination;

  return (
    <SplitAside open={isSidebarOpen} onClose={reset} width={680}>
      <AsideSummaryView
        title={quote ? `Preventivo ${quote.id}/${quote.year}` : 'Preventivo'}
        subtitle={quote ? (currentRevision?.customer?.companyName ?? 'Cliente non indicato') : 'Caricamento...'}
      />
      <AsideContentView sx={{ flexDirection: 'column', gap: 3, overflowY: 'auto' }}>
        {quoteQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', justifyContent: 'center', minHeight: 180 }}>
            <CircularProgress />
          </Stack>
        ) : null}

        {quoteQuery.isError ? <Alert severity="error">Impossibile caricare il preventivo.</Alert> : null}

        {quote && currentRevision ? (
          <>
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              <QuoteStatusChip status={quote.status} statusId={quote.statusId} />
              {quote.quoteType?.name ? <Chip variant="outlined" label={quote.quoteType.name} /> : null}
              <Chip variant="outlined" label={`Revisione ${currentRevision.id}`} />
              {locked ? <Chip color="warning" icon={<Lock />} label="Sola lettura" /> : null}
            </Stack>

            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Oggetto
                </Typography>
                <Typography variant="body2">{currentRevision.subject || '—'}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Destinazione
                </Typography>
                <Typography variant="body2">
                  {destination
                    ? `${destination.street} · ${destination.municipality}${destination.province ? ` (${destination.province})` : ''}`
                    : '—'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Data revisione
                </Typography>
                <Typography variant="body2">
                  {formatQuoteDate(currentRevision.revisionDate ?? currentRevision.createdAt)}
                </Typography>
              </Box>
              {quote.note ? (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Nota interna
                  </Typography>
                  <Typography variant="body2">{quote.note}</Typography>
                </Box>
              ) : null}
            </Box>

            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              <Button
                component={RouterLink}
                to={revisionLink(currentRevision.id)}
                startIcon={locked ? <Visibility /> : <Edit />}
                variant="contained"
              >
                {locked ? 'Apri revisione' : 'Modifica revisione'}
              </Button>
              <Button onClick={() => void handleNewRevision()} disabled={createRevision.isPending} variant="outlined">
                Nuova revisione
              </Button>
            </Stack>

            <Divider />

            <Stack spacing={1.5}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6">Lotti</Typography>
                {locked ? null : (
                  <Button
                    component={RouterLink}
                    to={RouteConfig.QuoteLotNew.buildLink({
                      quoteId: String(quote.id),
                      revisionId: String(currentRevision.id),
                      year: String(quote.year),
                    })}
                    startIcon={<Add />}
                    size="small"
                    variant="outlined"
                  >
                    Nuovo lotto
                  </Button>
                )}
              </Stack>
              {lots.length > 0 ? (
                <>
                  <LotRows
                    lots={lots}
                    quoteId={quote.id}
                    revisionId={currentRevision.id}
                    year={quote.year}
                    locked={locked}
                  />
                  <QuoteTotalsSummary totals={totals} compact />
                </>
              ) : (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Nessun lotto presente.
                </Typography>
              )}
            </Stack>

            {revisions.length > 1 ? (
              <>
                <Divider />
                <Stack spacing={0.5}>
                  <Typography variant="h6">Revisioni</Typography>
                  <List dense disablePadding>
                    {revisions.map((revision) => {
                      const revisionTotals = sumLotTotals(
                        (revision.lots ?? []).map((lot) => computeItemsTotals(lot.items)),
                      );
                      return (
                        <ListItemButton
                          key={revision.id}
                          component={RouterLink}
                          to={revisionLink(revision.id)}
                          selected={revision.id === currentRevision.id}
                        >
                          <ListItemText
                            primary={`Revisione ${revision.id}${revision.id === currentRevision.id ? ' · corrente' : ''}`}
                            secondary={`${formatQuoteDate(revision.revisionDate ?? revision.createdAt)} · ${
                              revision.lots?.length ?? 0
                            } lotti`}
                          />
                          <Typography variant="body2" sx={{ fontWeight: 600, ml: 2 }}>
                            {formatEuro(revisionTotals.total.price)}
                          </Typography>
                        </ListItemButton>
                      );
                    })}
                  </List>
                </Stack>
              </>
            ) : null}
          </>
        ) : null}
      </AsideContentView>
    </SplitAside>
  );
};

export default QuoteAside;
