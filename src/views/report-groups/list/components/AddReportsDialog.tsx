import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useDebounce } from 'use-debounce';
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import useSnackbar from '~/hooks/useSnackbar';
import { useLinkReportGroupReport, useReportGroupAvailableReports } from '~/proxies/aries-proxy/report-groups';
import { ReportGroup, ReportGroupLinkedReport } from '~/types/aries-proxy/report-groups';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';

interface Props {
  reportGroup: ReportGroup;
  showPrices: boolean;
  onClose: () => void;
}

const reportKey = (report: { reportYear: number; reportId: number }) => `${report.reportYear}:${report.reportId}`;

/**
 * The available reports of the Delphi screen: of the customer, not in another report group (economy type: the
 * reports with economy rows). The chosen ones become A RESOCONTO.
 */
const AddReportsDialog: React.FC<Props> = ({ reportGroup, showPrices, onClose }) => {
  const snackbar = useSnackbar();
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText.trim(), 300);
  const [includeInvoiced, setIncludeInvoiced] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const linkMutation = useLinkReportGroupReport();
  const isEconomy = !!reportGroup.type?.isEconomy;

  const availableQuery = useReportGroupAvailableReports(reportGroup.year, reportGroup.id, includeInvoiced, search);
  const reports = availableQuery.data ?? [];
  const allSelected = reports.length > 0 && reports.every((report) => selected.includes(reportKey(report)));

  const toggle = (report: ReportGroupLinkedReport) => {
    const key = reportKey(report);
    setSelected((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));
  };

  const add = async () => {
    const chosen = reports.filter((report) => selected.includes(reportKey(report)));
    setAdding(true);
    let added = 0;
    const errors: string[] = [];
    // One at a time: each one is checked by the server (status, other report groups).
    for (const report of chosen) {
      try {
        await linkMutation.mutateAsync({
          year: reportGroup.year,
          id: reportGroup.id,
          reportId: report.reportId,
          reportYear: report.reportYear,
        });
        added++;
      } catch (error) {
        errors.push(`${report.number}/${report.reportYear}: ${getApiErrorMessage(error, 'non aggiunto')}`);
      }
    }
    setAdding(false);
    setSelected([]);
    if (added) snackbar.success(added === 1 ? 'Rapporto aggiunto' : `${added} rapporti aggiunti`);
    if (errors.length) snackbar.error(errors.join('\n'));
    if (!errors.length) onClose();
  };

  return (
    <Dialog open fullWidth maxWidth="md" onClose={adding ? undefined : onClose}>
      <DialogTitle>
        Aggiungi rapporti al resoconto {reportGroup.id}/{reportGroup.year}
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {reportGroup.customerName}
          {isEconomy ? ' · rapporti in economia' : ''}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <TextField
              size="small"
              label="Cerca numero, impianto o relazione"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              sx={{ flex: 1 }}
              autoFocus
            />
            {!isEconomy ? (
              <FormControlLabel
                control={
                  <Checkbox checked={includeInvoiced} onChange={(event) => setIncludeInvoiced(event.target.checked)} />
                }
                label="Mostra anche fatturati"
              />
            ) : null}
          </Stack>

          {availableQuery.isError ? <Alert severity="error">Non sono riuscito a caricare i rapporti.</Alert> : null}
          {availableQuery.isLoading ? (
            <Stack sx={{ alignItems: 'center', py: 4 }}>
              <CircularProgress />
            </Stack>
          ) : null}
          {availableQuery.isSuccess && !reports.length ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Nessun rapporto da aggiungere per questo cliente.
            </Typography>
          ) : null}

          {reports.length ? (
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={allSelected}
                      indeterminate={!allSelected && selected.length > 0}
                      onChange={() => setSelected(allSelected ? [] : reports.map(reportKey))}
                    />
                  </TableCell>
                  <TableCell>Rapporto</TableCell>
                  <TableCell>Impianto</TableCell>
                  <TableCell>Intervento</TableCell>
                  <TableCell>Stato</TableCell>
                  {showPrices ? <TableCell align="right">Totale</TableCell> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {reports.map((report) => (
                  <TableRow
                    key={reportKey(report)}
                    hover
                    onClick={() => toggle(report)}
                    selected={selected.includes(reportKey(report))}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell padding="checkbox">
                      <Checkbox checked={selected.includes(reportKey(report))} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Typography variant="body2">
                        {report.number}/{report.reportYear}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {getStringDateByUnixtimestamp(report.executionDate) || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="body2" noWrap title={report.systemDescription ?? undefined}>
                        {report.systemDescription || '-'}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary', display: 'block' }}
                        noWrap
                        title={report.relation ?? undefined}
                      >
                        {report.relation}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{report.interventionType || '-'}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {report.reportType}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <DelphiColorChip
                        label={report.statusName?.trim() || String(report.statusId)}
                        delphiColor={report.statusColor}
                      />
                    </TableCell>
                    {showPrices ? (
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {formatMoney(newMoney(report.totalPrice, 'EUR'))}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
          {reports.length >= 200 ? (
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Sono mostrati i 200 rapporti più recenti: usa la ricerca per trovarne altri.
            </Typography>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={adding}>
          Chiudi
        </Button>
        <Button variant="contained" onClick={() => void add()} disabled={!selected.length} loading={adding}>
          {selected.length > 1 ? `Aggiungi ${selected.length} rapporti` : 'Aggiungi'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddReportsDialog;
