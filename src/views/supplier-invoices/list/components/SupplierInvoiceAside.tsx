import {
  Alert,
  Box,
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
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import SplitAside from '~/components/Layout/SplitAside';
import { AsideContentView } from '~/components/Layout/SplitAside/AsideContentView';
import { AsideSummaryView } from '~/components/Layout/SplitAside/AsideSummaryView';
import { useSupplierInvoiceById } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoice } from '~/types/aries-proxy/supplier-invoices';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import { decodeRtf } from '~/utils/rtf-utils';
import SupplierInvoiceActions from '../../components/SupplierInvoiceActions';
import SupplierInvoiceAttachments from '../../components/SupplierInvoiceAttachments';
import SupplierInvoiceInstallmentsSection from '../../payments/components/SupplierInvoiceInstallmentsSection';
import { SUPPLIER_INVOICE_DETAIL_INCLUDES } from '../../supplierInvoiceHelpers';
import { parseSupplierInvoiceSelectionId, useActiveId, useIsSidebarOpen, useResetSelection } from '../state';

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

const InvoiceDetails: React.FC<{ invoice: SupplierInvoice }> = ({ invoice }) => {
  const reset = useResetSelection();
  return (
    <>
      <SupplierInvoiceActions invoice={invoice} showEdit onDeleted={reset} />
      <Box>
        <DelphiColorChip label={invoice.status?.name ?? String(invoice.statusId)} delphiColor={invoice.status?.color} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        {[
          ['N. fornitore', invoice.supplierInvoiceCode],
          ['Data', getStringDateByUnixtimestamp(invoice.invoiceDate)],
          ['Tipo', invoice.type?.name],
          ['Causale', invoice.causal?.name],
          ['Condizione', invoice.paymentCondition?.name],
          ['Tipo attività', invoice.activity?.name],
          ['Imponibile righe', toEuro(invoice.bodyNetAmount)],
          [
            'Spese (incasso, bollo, trasporto)',
            toEuro(invoice.collectionCosts + invoice.stampDuty + invoice.transportCosts),
          ],
          ['Totale', toEuro(invoice.totalAmount)],
          ['Note interne', invoice.internalNote],
        ].map(([label, value]) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {label}
            </Typography>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {value || '-'}
            </Typography>
          </Box>
        ))}
      </Box>
      {invoice.annotations ? (
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {invoice.annotations}
        </Typography>
      ) : null}
      <Divider />
      <SupplierInvoiceInstallmentsSection year={invoice.year} id={invoice.id} />
      <Divider />
      <Typography variant="subtitle2">Righe</Typography>
      {invoice.products?.length ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Descrizione</TableCell>
              <TableCell align="right">Q.tà</TableCell>
              <TableCell align="right">Prezzo netto</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {invoice.products.map((product) => (
              <TableRow key={product.tabId}>
                <TableCell sx={{ width: '100%' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {[product.materialId, product.supplierCode].filter(Boolean).join(' · ')}
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {decodeRtf(product.description ?? '')}
                  </Typography>
                </TableCell>
                <TableCell align="right">{product.quantity ?? ''}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {product.unitPrice === null || product.unitPrice === undefined
                    ? ''
                    : toEuro((product.unitPrice * (100 - (product.discount ?? 0))) / 100)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Nessuna riga
        </Typography>
      )}
      {invoice.documents?.length ? (
        <Typography variant="body2">
          DDT collegati:{' '}
          {invoice.documents
            .map(
              (document) =>
                `${document.type === 'ddt' ? 'nostro ' : ''}${document.number ?? document.id}/${document.year}`,
            )
            .join(', ')}
        </Typography>
      ) : null}
      <SupplierInvoiceAttachments year={invoice.year} id={invoice.id} />
    </>
  );
};

const AsideContent: React.FC<{ year: number; id: number }> = ({ year, id }) => {
  const query = useSupplierInvoiceById(year, id, { includes: SUPPLIER_INVOICE_DETAIL_INCLUDES });
  const invoice = query.data?.supplierInvoices.at(0);
  return (
    <>
      <AsideSummaryView
        title={`Fattura ${id}/${year}`}
        subtitle={invoice?.supplier?.companyName ?? (query.isLoading ? 'Caricamento...' : '')}
      />
      <AsideContentView sx={{ gap: 2.5, overflowY: 'auto' }}>
        {query.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 6 }}>
            <CircularProgress />
          </Stack>
        ) : null}
        {query.isError ? <Alert severity="error">Non sono riuscito a caricare la fattura.</Alert> : null}
        {query.isSuccess && !invoice ? <Alert severity="warning">Fattura non trovata.</Alert> : null}
        {invoice ? <InvoiceDetails invoice={invoice} /> : null}
      </AsideContentView>
    </>
  );
};

const SupplierInvoiceAside = () => {
  const activeId = useActiveId();
  const isSidebarOpen = useIsSidebarOpen();
  const reset = useResetSelection();
  const key = parseSupplierInvoiceSelectionId(activeId);

  return (
    <SplitAside open={isSidebarOpen} onClose={reset} width={560}>
      {key ? <AsideContent key={activeId} year={key.year} id={key.id} /> : null}
    </SplitAside>
  );
};

export default SupplierInvoiceAside;
