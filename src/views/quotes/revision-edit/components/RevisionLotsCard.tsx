import { Add, BookmarkBorder, DeleteOutlined, Insights } from '@mui/icons-material';
import {
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { QuoteLot } from '~/types/aries-proxy/quotes';
import QuoteTotalsSummary from '../../components/QuoteTotalsSummary';
import { formatEuro } from '../../components/quoteFormat';
import { computeItemsTotals, formatMinutes, profitTone, QuoteLotTotals, sumLotTotals } from '../../quoteCalculations';

interface Props {
  lots: QuoteLot[];
  readOnly: boolean;
  /** Disables the lot actions while the revision has unsaved changes. */
  blockedReason?: string;
  onOpen: (lot: QuoteLot) => void;
  onAdd: () => void;
  /** New lot from a default one. */
  onAddDefault: () => void;
  onDelete: (lot: QuoteLot) => void;
  onOpenAnalysis: (totals: QuoteLotTotals) => void;
}

/** Lots of the revision with their totals; a click opens the lot editor. */
const RevisionLotsCard: React.FC<Props> = ({
  lots,
  readOnly,
  blockedReason,
  onOpen,
  onAdd,
  onAddDefault,
  onDelete,
  onOpenAnalysis,
}) => {
  const lotTotals = lots.map((lot) => computeItemsTotals(lot.items));
  const totals = sumLotTotals(lotTotals);
  const optionalCount = lots.filter((lot) => lot.optional).length;
  const withoutOptional = sumLotTotals(lotTotals.filter((_, index) => !lots[index]?.optional));

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          Lotti{' '}
          <Typography component="span" color="text.secondary">
            ({lots.length})
          </Typography>
        </Typography>
        {readOnly ? null : (
          <Button startIcon={<BookmarkBorder />} size="small" onClick={onAddDefault} disabled={!!blockedReason}>
            Da predefinito
          </Button>
        )}
        {readOnly ? null : (
          <Tooltip title={blockedReason ?? ''}>
            <span>
              <Button startIcon={<Add />} variant="outlined" size="small" onClick={onAdd} disabled={!!blockedReason}>
                Nuovo lotto
              </Button>
            </span>
          </Tooltip>
        )}
      </Stack>

      {lots.length === 0 ? (
        <Box sx={{ py: 4, textAlign: 'center' }}>
          <Typography color="text.secondary" sx={{ mb: readOnly ? 0 : 1.5 }}>
            La revisione non ha ancora lotti.
          </Typography>
          {readOnly ? null : (
            <Button startIcon={<Add />} variant="contained" onClick={onAdd} disabled={!!blockedReason}>
              Crea il primo lotto
            </Button>
          )}
        </Box>
      ) : (
        <TableContainer>
          <Table size="small" sx={{ minWidth: 720 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 40 }}>#</TableCell>
                <TableCell>Lotto</TableCell>
                <TableCell align="right">Righe</TableCell>
                <TableCell align="right">Materiale</TableCell>
                <TableCell align="right">Manodopera</TableCell>
                <TableCell align="right">Ore</TableCell>
                <TableCell align="right">Totale</TableCell>
                <TableCell align="right">Utile</TableCell>
                <TableCell sx={{ width: 48 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {lots.map((lot, index) => {
                const lotTotal = lotTotals[index] as QuoteLotTotals;
                return (
                  <TableRow
                    key={lot.position}
                    hover
                    onClick={() => !blockedReason && onOpen(lot)}
                    sx={{ cursor: blockedReason ? 'default' : 'pointer' }}
                  >
                    <TableCell>{lot.position}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {lot.lotName || 'Senza nome'}
                        {lot.optional ? <Chip size="small" label="Optional" sx={{ ml: 1 }} /> : null}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{lot.items?.length ?? 0}</TableCell>
                    <TableCell align="right">{formatEuro(lotTotal.material.price)}</TableCell>
                    <TableCell align="right">{formatEuro(lotTotal.labor.price)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {formatMinutes(lotTotal.installationMinutes)}
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>
                      {formatEuro(lotTotal.total.price)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: `${profitTone(lotTotal.total.profit)}.main`, fontWeight: 600 }}
                    >
                      {formatEuro(lotTotal.total.profit)}
                    </TableCell>
                    <TableCell align="right" onClick={(event) => event.stopPropagation()}>
                      {readOnly ? null : (
                        <Tooltip title={blockedReason ?? 'Elimina lotto'}>
                          <span>
                            <IconButton
                              size="small"
                              aria-label={`Elimina lotto ${lot.position}`}
                              disabled={!!blockedReason}
                              onClick={() => onDelete(lot)}
                            >
                              <DeleteOutlined fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {lots.length ? (
        <>
          <Divider sx={{ my: 2 }} />
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' } }}>
            <Box sx={{ flex: 1 }}>
              <QuoteTotalsSummary totals={totals} />
              {optionalCount ? (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Il totale comprende {optionalCount} {optionalCount === 1 ? 'lotto optional' : 'lotti optional'}: senza
                  optional {formatEuro(withoutOptional.total.price)} (utile {formatEuro(withoutOptional.total.profit)}).
                </Typography>
              ) : null}
            </Box>
            <Button startIcon={<Insights />} variant="outlined" onClick={() => onOpenAnalysis(totals)}>
              Analisi margine
            </Button>
          </Stack>
        </>
      ) : null}
    </Paper>
  );
};

export default RevisionLotsCard;
