import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import SplitAside from '~/components/Layout/SplitAside';
import { AsideContentView } from '~/components/Layout/SplitAside/AsideContentView';
import { AsideSummaryView } from '~/components/Layout/SplitAside/AsideSummaryView';
import { useReceivedDdtById, useReceivedDdtLookups } from '~/proxies/aries-proxy/received-ddts';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { DDT_ASPECTS } from '~/types/aries-proxy/ddts';
import { ReceivedDdt, ReceivedDdtRow } from '~/types/aries-proxy/received-ddts';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateByUnixtimestamp, getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';
import { decodeRtf } from '~/utils/rtf-utils';
import ReceivedDdtActions from '../../components/ReceivedDdtActions';
import {
  documentLabel,
  formatDestination,
  RECEIVED_DDT_STATUSES,
  receivedDdtLabel,
  senderName,
  toEuro,
} from '../../receivedDdtHelpers';
import { parseSelectionId, useActiveId, useIsSidebarOpen, useResetSelection } from '../state';

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
      {value || '-'}
    </Typography>
  </Box>
);

const DetailGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>{children}</Box>
);

const rowCost = (row: ReceivedDdtRow) => (row.quantity ?? 0) * row.price * (1 - row.discount / 100);

const RowsTable: React.FC<{ rows: ReceivedDdtRow[]; showPrices: boolean }> = ({ rows, showPrices }) => {
  if (!rows.length)
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Nessuna riga
      </Typography>
    );
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Articolo</TableCell>
          <TableCell align="right">Q.tà</TableCell>
          {showPrices ? <TableCell align="right">Costo</TableCell> : null}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow key={row.position ?? index}>
            <TableCell sx={{ maxWidth: 0, width: '100%' }}>
              {row.productCode ? (
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {row.productCode}
                  {row.serialNumber ? ` · S/N ${row.serialNumber}` : ''}
                </Typography>
              ) : null}
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {decodeRtf(row.description) || '-'}
              </Typography>
              {row.isAnomalous || row.isRepair ? (
                <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                  {row.isAnomalous ? <Chip size="small" color="error" variant="outlined" label="Problematico" /> : null}
                  {row.isRepair ? <Chip size="small" variant="outlined" label="Riparazione" /> : null}
                </Stack>
              ) : null}
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
              {row.quantity ?? ''} {row.quantity != null ? (row.measureUnit ?? '') : ''}
            </TableCell>
            {showPrices ? (
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {row.productCode || row.price ? toEuro(rowCost(row)) : ''}
              </TableCell>
            ) : null}
          </TableRow>
        ))}
        {showPrices ? (
          <TableRow>
            <TableCell colSpan={2} align="right">
              <Typography variant="subtitle2">Totale</Typography>
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
              <Typography variant="subtitle2">{toEuro(rows.reduce((sum, row) => sum + rowCost(row), 0))}</Typography>
            </TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
};

const ReceivedDdtDetails: React.FC<{ ddt: ReceivedDdt }> = ({ ddt }) => {
  const { permission } = useModulePermission(AriesModule.ReceivedDdts);
  const { data: lookups } = useReceivedDdtLookups();
  const isSupplier = !!ddt.supplierId;
  const status = RECEIVED_DDT_STATUSES[ddt.status];
  const carrier = lookups?.carriers.find((item) => item.id === ddt.carrierId)?.name;
  const aspects = DDT_ASPECTS.filter((aspect) => (ddt.aspects & aspect.bit) !== 0).map((aspect) => aspect.label);
  const documents = ddt.documents ?? [];

  return (
    <>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Chip size="small" label={status.label} color={status.color} />
        {ddt.isAnomalous ? <Chip size="small" color="error" variant="outlined" label="Anomalo" /> : null}
        {ddt.invoiceId ? (
          <Chip size="small" variant="outlined" label={`Fattura ${ddt.invoiceId}/${ddt.invoiceYear}`} />
        ) : null}
        {ddt.hasPdf ? <Chip size="small" color="success" variant="outlined" label="PDF allegato" /> : null}
      </Stack>

      <DetailGrid>
        <DetailRow label={isSupplier ? 'Fornitore' : 'Cliente'} value={senderName(ddt)} />
        <DetailRow label="Data" value={getStringDateByUnixtimestamp(ddt.documentDate)} />
        <DetailRow
          label="Destinazione"
          value={formatDestination(isSupplier ? ddt.supplierDestination : ddt.destination)}
        />
        <DetailRow label="Causale" value={ddt.causal?.name ?? ddt.causalId} />
        {isSupplier ? null : <DetailRow label="Impianto" value={ddt.systemDescription} />}
        <DetailRow
          label="Condizione di pagamento"
          value={lookups?.paymentConditions.find((item) => item.id === ddt.paymentConditionId)?.name}
        />
      </DetailGrid>

      <Divider />

      <Typography variant="subtitle2">Righe</Typography>
      <RowsTable rows={ddt.rows ?? []} showPrices={!!permission?.canPrices} />

      {documents.length ? (
        <>
          <Divider />
          <Typography variant="subtitle2">Documenti collegati</Typography>
          <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
            {documents.map((document) => (
              <Chip
                key={`${document.type}-${document.year}-${document.id}`}
                size="small"
                variant="outlined"
                label={documentLabel(document)}
              />
            ))}
          </Stack>
        </>
      ) : null}

      <Divider />

      <Typography variant="subtitle2">Trasporto</Typography>
      <DetailGrid>
        <DetailRow
          label="Trasporto a cura"
          value={lookups?.deliveryCares.find((item) => item.id === ddt.deliveryCareId)?.name}
        />
        <DetailRow
          label="Porto"
          value={lookups?.deliveryMethods.find((item) => item.id === ddt.deliveryMethodId)?.name}
        />
        {carrier ? <DetailRow label="Vettore" value={carrier} /> : null}
        {ddt.transportStart ? (
          <DetailRow label="Inizio trasporto" value={getStringDateTimeByUnixtimestamp(ddt.transportStart)} />
        ) : null}
        {ddt.pickupDateTime ? (
          <DetailRow label="Ritiro" value={getStringDateTimeByUnixtimestamp(ddt.pickupDateTime)} />
        ) : null}
        <DetailRow label="Colli" value={ddt.packages ? String(ddt.packages) : ''} />
        <DetailRow label="Peso" value={ddt.weight ? `${ddt.weight} kg` : ''} />
        <DetailRow label="Aspetto dei beni" value={aspects.join(', ')} />
      </DetailGrid>

      <Divider />

      <DetailRow label="Note interne" value={decodeRtf(ddt.description)} />
      <DetailRow label="Note piè DDT" value={decodeRtf(ddt.footerNote)} />
    </>
  );
};

const ReceivedDdtAsideContent: React.FC<{ year: number; id: number }> = ({ year, id }) => {
  const ddtQuery = useReceivedDdtById(year, id);
  const reset = useResetSelection();
  const ddt = ddtQuery.data;

  return (
    <>
      <AsideSummaryView
        title={ddt ? receivedDdtLabel(ddt) : `DDT ${id}/${year}`}
        subtitle={ddt ? `${senderName(ddt)} · interno ${id}/${year}` : 'Caricamento...'}
      />
      <AsideContentView sx={{ gap: 2.5, overflowY: 'auto' }}>
        {ddtQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', justifyContent: 'center', minHeight: 180 }}>
            <CircularProgress />
          </Stack>
        ) : null}
        {ddtQuery.isError ? <Alert severity="error">Non sono riuscito a caricare il DDT.</Alert> : null}
        {ddtQuery.isSuccess && !ddt ? <Alert severity="warning">DDT non trovato.</Alert> : null}
        {ddt ? (
          <>
            <ReceivedDdtActions ddt={ddt} showEdit onDeleted={reset} />
            <Divider />
            <ReceivedDdtDetails ddt={ddt} />
          </>
        ) : null}
      </AsideContentView>
    </>
  );
};

/** Read-only summary of the selected DDT, with the commands of the Delphi list. */
const ReceivedDdtAside = () => {
  const activeId = useActiveId();
  const isSidebarOpen = useIsSidebarOpen();
  const reset = useResetSelection();
  const selection = parseSelectionId(activeId);

  return (
    <SplitAside open={isSidebarOpen} onClose={reset} width={620}>
      {selection ? <ReceivedDdtAsideContent key={activeId} year={selection.year} id={selection.id} /> : null}
    </SplitAside>
  );
};

export default ReceivedDdtAside;
