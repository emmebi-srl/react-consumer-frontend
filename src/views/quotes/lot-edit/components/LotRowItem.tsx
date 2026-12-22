import { memo } from 'react';
import {
  CheckCircle,
  DragIndicator,
  ErrorOutlined,
  ExpandLess,
  ExpandMore,
  Lock,
  MoreVert,
  WarningAmber,
} from '@mui/icons-material';
import {
  Box,
  Checkbox,
  Chip,
  Collapse,
  FormControlLabel,
  IconButton,
  Link,
  Switch,
  TableCell,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { QuoteItemType, QuoteProductInfo } from '~/types/aries-proxy/quotes';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';
import { buildProductDetailLink } from '~/views/products/productHelpers';
import DecimalField from '../../components/DecimalField';
import { formatEuro, formatQuoteDate } from '../../components/quoteFormat';
import { computeRow, getRowWarnings } from '../../quoteCalculations';
import { descriptionHtml, LotRow, toRowAmounts } from '../lotEditorState';
import ProductThumbnail from './ProductThumbnail';

export const LOT_TABLE_COLUMNS = 12;

/** List prices older than this are shown in red, as the Delphi "DATA PR." column. */
const OLD_PRICE_DAYS = 730;

export type DropPosition = 'before' | 'after';

interface Props {
  row: LotRow;
  index: number;
  info?: QuoteProductInfo;
  readOnly: boolean;
  expanded: boolean;
  dragging: boolean;
  /** The handle of this row is pressed: only then the row can be dragged (text selection keeps working). */
  dragArmed: boolean;
  dropPosition: DropPosition | null;
  onChange: (key: string, patch: Partial<LotRow>) => void;
  onToggleExpand: (key: string) => void;
  /** Opens the description editor (double click, Enter, row menu). */
  onEditDescription: (key: string) => void;
  onOpenMenu: (key: string, anchor: HTMLElement | { top: number; left: number }) => void;
  onHandlePointerDown: (key: string) => void;
  onDragStart: (index: number, event: React.DragEvent) => void;
  onDragOver: (index: number, event: React.DragEvent<HTMLTableRowElement>) => void;
  onDrop: (index: number, event: React.DragEvent) => void;
  onDragEnd: () => void;
}

const isOldPrice = (unix?: number | null) => {
  if (!unix) return false;
  const date = getDateByUnixtimestamp({ unixTimestamp: unix });
  return Date.now() - date.getTime() > OLD_PRICE_DAYS * 24 * 60 * 60 * 1000;
};

const TYPE_LABELS: Record<string, string> = {
  [QuoteItemType.Note]: 'Nota',
  [QuoteItemType.NoteWithAmount]: 'Nota con importo',
};

const cellSx = { verticalAlign: 'top', py: 1, px: 0.75 } as const;

const LotRowItem: React.FC<Props> = ({
  row,
  index,
  info,
  readOnly,
  expanded,
  dragging,
  dragArmed,
  dropPosition,
  onChange,
  onToggleExpand,
  onEditDescription,
  onOpenMenu,
  onHandlePointerDown,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
  const amounts = toRowAmounts(row);
  const totals = computeRow(amounts);
  const warnings = getRowWarnings(amounts, totals);
  const isNote = row.type === QuoteItemType.Note;
  const isProduct = row.type === QuoteItemType.Product;
  const set = (patch: Partial<LotRow>) => onChange(row.key, patch);

  const errors = [
    warnings.soldBelowCost && 'Riga venduta sotto costo',
    warnings.priceBelowCost && 'Prezzo unitario sotto il costo',
    warnings.hourCostNotBelowPrice && 'Costo orario uguale o superiore al prezzo orario',
    warnings.mountedWithoutTime && 'Manodopera attiva ma tempo di posa a 0',
  ].filter((item): item is string => !!item);
  const notices = warnings.soldAtCost && !warnings.soldBelowCost ? ['Riga venduta a costo: utile zero'] : [];
  const accent = errors.length ? 'error.main' : notices.length ? 'warning.main' : 'transparent';

  const dropShadow =
    dropPosition === 'before'
      ? 'inset 0 3px 0 0 var(--mui-palette-primary-main, #1976d2)'
      : dropPosition === 'after'
        ? 'inset 0 -3px 0 0 var(--mui-palette-primary-main, #1976d2)'
        : undefined;

  return (
    <>
      <TableRow
        hover
        data-row-key={row.key}
        draggable={!readOnly && dragArmed}
        onDragStart={(event) => onDragStart(index, event)}
        onDragOver={(event) => onDragOver(index, event)}
        onDrop={(event) => onDrop(index, event)}
        onDragEnd={onDragEnd}
        onContextMenu={(event) => {
          if (readOnly) return;
          // Keep the browser menu inside text fields (copy, paste, spelling).
          const target = event.target as HTMLElement;
          if (target.closest('input, textarea')) return;
          event.preventDefault();
          onOpenMenu(row.key, { top: event.clientY, left: event.clientX });
        }}
        sx={{
          opacity: dragging ? 0.4 : 1,
          boxShadow: dropShadow,
          bgcolor: isNote ? 'action.hover' : undefined,
          '& > td': { borderBottom: expanded ? 'none' : undefined },
        }}
      >
        <TableCell sx={{ ...cellSx, px: 0, borderLeft: 4, borderLeftColor: accent, width: 28 }}>
          {readOnly ? null : (
            <Tooltip title="Trascina per spostare" placement="left">
              <Box
                onPointerDown={() => onHandlePointerDown(row.key)}
                sx={{
                  cursor: 'grab',
                  color: 'text.disabled',
                  display: 'flex',
                  pt: 0.75,
                  '&:hover': { color: 'text.primary' },
                }}
              >
                <DragIndicator fontSize="small" />
              </Box>
            </Tooltip>
          )}
        </TableCell>
        <TableCell sx={{ ...cellSx, width: 36, color: 'text.secondary' }} align="right">
          <Typography variant="body2" sx={{ pt: 0.75 }}>
            {index + 1}
          </Typography>
          {row.checked ? (
            <Tooltip title="Riga controllata">
              <CheckCircle color="success" sx={{ fontSize: 16 }} />
            </Tooltip>
          ) : null}
          {row.locked ? (
            <Tooltip title="Riga bloccata: esclusa dalle operazioni su tutte le righe">
              <Lock color="action" sx={{ fontSize: 16 }} />
            </Tooltip>
          ) : null}
        </TableCell>
        <TableCell sx={{ ...cellSx, width: 150 }}>
          {isProduct ? (
            <Box sx={{ pt: 0.5 }}>
              <Box sx={{ mb: 0.75 }}>
                <ProductThumbnail productCode={row.articleId} />
              </Box>
              <Link
                href={buildProductDetailLink(row.articleId)}
                target="_blank"
                rel="noopener"
                underline="hover"
                sx={{ fontWeight: 600, wordBreak: 'break-all' }}
              >
                {row.articleId}
              </Link>
              {row.supplierCode ? (
                <Typography variant="caption" color="text.secondary" component="div" sx={{ wordBreak: 'break-all' }}>
                  {row.supplierCode}
                </Typography>
              ) : null}
              {info ? (
                <Tooltip
                  title={`Prezzo interno (listino 2) ${formatEuro(info.internalPrice)} del ${formatQuoteDate(
                    info.internalPriceDate,
                  )} · Costo interno (listino 1) ${formatEuro(info.internalCost)}`}
                >
                  <Typography variant="caption" component="div" color="text.secondary" sx={{ mt: 0.5 }}>
                    List. {formatEuro(info.internalPrice)}
                    <Box
                      component="span"
                      sx={{
                        display: 'block',
                        color: isOldPrice(info.internalPriceDate) ? 'error.main' : undefined,
                        fontWeight: isOldPrice(info.internalPriceDate) ? 600 : undefined,
                      }}
                    >
                      {formatQuoteDate(info.internalPriceDate)}
                    </Box>
                  </Typography>
                </Tooltip>
              ) : null}
            </Box>
          ) : (
            <Chip size="small" label={TYPE_LABELS[row.type] ?? row.type} sx={{ mt: 0.5 }} />
          )}
        </TableCell>
        <TableCell sx={{ ...cellSx, minWidth: 260 }}>
          <Box
            role={readOnly ? undefined : 'button'}
            tabIndex={readOnly ? undefined : 0}
            aria-label={readOnly ? undefined : `Descrizione riga ${index + 1}, doppio clic per modificare`}
            title={readOnly ? undefined : 'Doppio clic per modificare'}
            onDoubleClick={readOnly ? undefined : () => onEditDescription(row.key)}
            onKeyDown={(event) => {
              if (readOnly || event.key !== 'Enter') return;
              event.preventDefault();
              onEditDescription(row.key);
            }}
            sx={{
              px: 1.5,
              py: 1,
              minHeight: 40,
              maxHeight: 176,
              overflowY: 'auto',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              typography: 'body2',
              lineHeight: 1.5,
              overflowWrap: 'anywhere',
              userSelect: 'text',
              cursor: readOnly ? 'default' : 'pointer',
              bgcolor: readOnly ? undefined : 'background.paper',
              '&:hover': readOnly ? undefined : { borderColor: 'text.primary' },
              '&:focus-visible': { outline: 2, outlineColor: 'primary.main', outlineOffset: -1 },
            }}
          >
            {row.description.trim() ? (
              <Box component="span" dangerouslySetInnerHTML={{ __html: descriptionHtml(row) }} />
            ) : (
              <Box component="span" sx={{ color: 'text.disabled' }}>
                {isNote ? 'Nota vuota' : 'Senza descrizione'}
              </Box>
            )}
          </Box>
        </TableCell>
        {isNote ? (
          <TableCell colSpan={6} sx={cellSx} />
        ) : (
          <>
            <TableCell sx={{ ...cellSx, width: 92 }}>
              <DecimalField
                value={row.quantity}
                onValueChange={(quantity) => set({ quantity })}
                disabled={readOnly}
                slotProps={{ htmlInput: { 'aria-label': `Quantità riga ${index + 1}` } }}
              />
              {row.unitOfMeasure ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', textAlign: 'right', pr: 1 }}
                >
                  {row.unitOfMeasure}
                </Typography>
              ) : null}
            </TableCell>
            <TableCell sx={{ ...cellSx, width: 112 }}>
              <DecimalField
                value={row.price}
                onValueChange={(price) => set({ price })}
                disabled={readOnly}
                warning={warnings.priceBelowCost}
                slotProps={{ htmlInput: { 'aria-label': `Prezzo riga ${index + 1}` } }}
              />
            </TableCell>
            <TableCell sx={{ ...cellSx, width: 112 }}>
              <DecimalField
                value={row.cost}
                onValueChange={(cost) => set({ cost })}
                disabled={readOnly}
                slotProps={{ htmlInput: { 'aria-label': `Costo riga ${index + 1}` } }}
              />
            </TableCell>
            <TableCell sx={{ ...cellSx, width: 76 }}>
              <DecimalField
                value={row.rowDiscount}
                onValueChange={(rowDiscount) => set({ rowDiscount })}
                disabled={readOnly}
                slotProps={{ htmlInput: { 'aria-label': `Sconto riga ${index + 1}` } }}
              />
            </TableCell>
            <TableCell sx={{ ...cellSx, width: 80 }}>
              <DecimalField
                value={row.installationTime}
                onValueChange={(installationTime) => set({ installationTime })}
                disabled={readOnly}
                warning={warnings.mountedWithoutTime}
                slotProps={{ htmlInput: { 'aria-label': `Tempo di posa riga ${index + 1} in minuti` } }}
              />
            </TableCell>
            <TableCell sx={{ ...cellSx, width: 44, px: 0 }} align="center">
              <Checkbox
                size="small"
                checked={row.mounted}
                disabled={readOnly}
                onChange={(event) => set({ mounted: event.target.checked })}
                slotProps={{ input: { 'aria-label': `Manodopera riga ${index + 1}` } }}
              />
            </TableCell>
          </>
        )}
        <TableCell sx={{ ...cellSx, width: 120 }} align="right">
          {isNote ? null : (
            <Tooltip
              title={
                <Box>
                  <div>Materiale {formatEuro(totals.productTotal)}</div>
                  <div>Manodopera {formatEuro(totals.workTotal)}</div>
                  <div>Costo {formatEuro(totals.totalCost)}</div>
                  <div>Utile {formatEuro(totals.profit)}</div>
                  {totals.totalDiscount > 0 ? <div>Sconto {formatEuro(totals.totalDiscount)}</div> : null}
                </Box>
              }
            >
              <Box sx={{ pt: 0.75 }}>
                <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {formatEuro(totals.total)}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                  {formatEuro(totals.unitTotal)} cad.
                </Typography>
              </Box>
            </Tooltip>
          )}
          {errors.length || notices.length ? (
            <Tooltip title={[...errors, ...notices].join(' · ')}>
              {errors.length ? (
                <ErrorOutlined color="error" sx={{ fontSize: 18, mt: 0.5 }} />
              ) : (
                <WarningAmber color="warning" sx={{ fontSize: 18, mt: 0.5 }} />
              )}
            </Tooltip>
          ) : null}
        </TableCell>
        <TableCell sx={{ ...cellSx, width: 76, px: 0, whiteSpace: 'nowrap' }} align="right">
          {isNote ? null : (
            <Tooltip title={expanded ? 'Chiudi dettagli' : 'Dettagli riga: prezzi orari, sconti, U.M.'}>
              <IconButton size="small" onClick={() => onToggleExpand(row.key)} aria-expanded={expanded}>
                {expanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
              </IconButton>
            </Tooltip>
          )}
          {readOnly ? null : (
            <Tooltip title="Azioni riga (anche con il tasto destro)">
              <IconButton
                size="small"
                aria-label={`Azioni riga ${index + 1}`}
                onClick={(event) => onOpenMenu(row.key, event.currentTarget)}
              >
                <MoreVert fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </TableCell>
      </TableRow>
      {isNote ? null : (
        <TableRow sx={{ bgcolor: 'action.hover' }}>
          <TableCell colSpan={LOT_TABLE_COLUMNS} sx={{ p: 0, borderBottom: expanded ? undefined : 'none' }}>
            <Collapse in={expanded} unmountOnExit>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 1.5,
                  px: 2,
                  py: 1.5,
                  pl: 10,
                }}
              >
                <DecimalField
                  label="Prezzo orario"
                  suffix="€/h"
                  value={row.hourPrice}
                  onValueChange={(hourPrice) => set({ hourPrice })}
                  disabled={readOnly}
                  warning={warnings.hourCostNotBelowPrice}
                />
                <DecimalField
                  label="Costo orario"
                  suffix="€/h"
                  value={row.hourCost}
                  onValueChange={(hourCost) => set({ hourCost })}
                  disabled={readOnly}
                  warning={warnings.hourCostNotBelowPrice}
                />
                <DecimalField
                  label="Sconto articolo"
                  suffix="%"
                  value={row.discount}
                  onValueChange={(discount) => set({ discount })}
                  disabled={readOnly}
                />
                <DecimalField
                  label="Sconto manodopera"
                  suffix="%"
                  value={row.laborDiscount}
                  onValueChange={(laborDiscount) => set({ laborDiscount })}
                  disabled={readOnly}
                />
                <TextField
                  size="small"
                  label="U.M."
                  value={row.unitOfMeasure}
                  disabled={readOnly}
                  onChange={(event) => set({ unitOfMeasure: event.target.value })}
                />
                <TextField
                  size="small"
                  label="Codice fornitore"
                  value={row.supplierCode}
                  disabled={readOnly}
                  onChange={(event) => set({ supplierCode: event.target.value })}
                />
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={row.locked}
                      disabled={readOnly}
                      onChange={(event) => set({ locked: event.target.checked })}
                    />
                  }
                  label={<Typography variant="body2">Bloccata</Typography>}
                />
                <Box sx={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    Materiale netto {formatEuro(totals.unitProductNet)} cad. · Manodopera{' '}
                    {formatEuro(totals.unitWorkNet)} cad. ({formatEuro(totals.unitWorkPrice)} di listino)
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Costo riga {formatEuro(totals.totalCost)} · Utile riga{' '}
                    <Box
                      component="span"
                      sx={{
                        color: totals.profit < 0 ? 'error.main' : totals.profit > 0 ? 'success.main' : 'warning.main',
                      }}
                    >
                      {formatEuro(totals.profit)}
                    </Box>
                  </Typography>
                </Box>
              </Box>
            </Collapse>
          </TableCell>
        </TableRow>
      )}
    </>
  );
};

export default memo(LotRowItem);
