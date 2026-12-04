import {
  Box,
  Divider,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { format, isValid, parseISO } from 'date-fns';
import { formatMoney, newMoney } from '~/utils/money';
import { FATTURA_PA_DOCUMENT_TYPES, FATTURA_PA_PAYMENT_METHODS, FatturaPa, FatturaPaParty } from './fatturaPa';

/** FatturaPA dates are yyyy-MM-dd. */
const formatXmlDate = (value?: string) => {
  if (!value) return '';
  const date = parseISO(value);
  return isValid(date) ? format(date, 'dd/MM/yyyy') : value;
};

const formatAmount = (value?: string) => (value ? formatMoney(newMoney(value)) : '');

const PartyBox: React.FC<{ title: string; party: FatturaPaParty }> = ({ title, party }) => (
  <Paper variant="outlined" sx={{ p: 1.5, height: '100%' }}>
    <Typography variant="overline" color="text.secondary">
      {title}
    </Typography>
    <Typography variant="subtitle1">{party.name}</Typography>
    {party.vatNumber ? <Typography variant="body2">P.IVA {party.vatNumber}</Typography> : null}
    {party.taxCode ? <Typography variant="body2">Codice fiscale {party.taxCode}</Typography> : null}
    {party.address ? <Typography variant="body2">{party.address}</Typography> : null}
  </Paper>
);

/**
 * Readable FatturaPA (the parts the SdI and the customer see). The tables are small fixed grids: plain MUI tables are
 * fine here, they are not lists.
 */
const FatturaPaView: React.FC<{ invoice: FatturaPa }> = ({ invoice }) => (
  <Stack spacing={2}>
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 6 }}>
        <PartyBox title="Cedente / prestatore" party={invoice.seller} />
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <PartyBox title="Cessionario / committente" party={invoice.buyer} />
      </Grid>
    </Grid>
    <Typography variant="body2">
      Formato {invoice.format ?? '-'} · Codice destinatario <strong>{invoice.recipientCode ?? '-'}</strong>
      {invoice.recipientPec ? ` · PEC ${invoice.recipientPec}` : ''}
    </Typography>

    {invoice.bodies.map((body, bodyIndex) => (
      <Stack key={`${body.number}-${bodyIndex}`} spacing={1.5}>
        <Divider />
        <Typography variant="h6">
          {FATTURA_PA_DOCUMENT_TYPES[body.documentType] ?? body.documentType} n. {body.number} del{' '}
          {formatXmlDate(body.date)}
        </Typography>
        {body.causals.map((causal, index) => (
          <Typography key={index} variant="body2" color="text.secondary">
            {causal}
          </Typography>
        ))}

        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Descrizione</TableCell>
                <TableCell align="right">Quantità</TableCell>
                <TableCell align="right">Prezzo</TableCell>
                <TableCell align="right">Sconto</TableCell>
                <TableCell align="right">Totale</TableCell>
                <TableCell align="right">IVA</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {body.lines.map((line) => (
                <TableRow key={line.number}>
                  <TableCell sx={{ whiteSpace: 'pre-line' }}>{line.description}</TableCell>
                  <TableCell align="right">
                    {line.quantity ?? ''} {line.unit ?? ''}
                  </TableCell>
                  <TableCell align="right">{formatAmount(line.unitPrice)}</TableCell>
                  <TableCell align="right">{line.discounts.join(' ')}</TableCell>
                  <TableCell align="right">{formatAmount(line.total)}</TableCell>
                  <TableCell align="right">
                    {line.vatRate}%{line.nature ? ` ${line.nature}` : ''}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Riepilogo IVA</TableCell>
                <TableCell align="right">Imponibile</TableCell>
                <TableCell align="right">Imposta</TableCell>
                <TableCell>Esigibilità</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {body.summaries.map((summary, index) => (
                <TableRow key={index}>
                  <TableCell>
                    {summary.vatRate}%{summary.nature ? ` ${summary.nature}` : ''}
                    {summary.legalReference ? (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        {summary.legalReference}
                      </Typography>
                    ) : null}
                  </TableCell>
                  <TableCell align="right">{formatAmount(summary.taxableAmount)}</TableCell>
                  <TableCell align="right">{formatAmount(summary.tax)}</TableCell>
                  <TableCell>{summary.vatChargeability ?? ''}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 3, flexWrap: 'wrap' }}>
          {body.stampDuty ? <Typography>Bollo {formatAmount(body.stampDuty)}</Typography> : null}
          <Typography variant="h6">Totale documento {formatAmount(body.total)}</Typography>
        </Box>

        {body.payments.length ? (
          <Stack spacing={0.5}>
            <Typography variant="subtitle2">Pagamento {body.paymentCondition ?? ''}</Typography>
            {body.payments.map((payment, index) => (
              <Typography key={index} variant="body2">
                {payment.method ? (FATTURA_PA_PAYMENT_METHODS[payment.method] ?? payment.method) : ''}
                {payment.dueDate ? ` · scadenza ${formatXmlDate(payment.dueDate)}` : ''}
                {payment.amount ? ` · ${formatAmount(payment.amount)}` : ''}
                {payment.iban ? ` · IBAN ${payment.iban}` : ''}
              </Typography>
            ))}
          </Stack>
        ) : null}

        {body.attachments.length ? (
          <Typography variant="body2" color="text.secondary">
            Allegati: {body.attachments.join(', ')}
          </Typography>
        ) : null}
      </Stack>
    ))}
  </Stack>
);

export default FatturaPaView;
