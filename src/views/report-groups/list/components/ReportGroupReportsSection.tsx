import { useState } from 'react';
import { Add, LinkOff, OpenInNew } from '@mui/icons-material';
import {
  Alert,
  Button,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import useSnackbar from '~/hooks/useSnackbar';
import { useUnlinkReportGroupReport } from '~/proxies/aries-proxy/report-groups';
import { RouteConfig } from '~/routes/routeConfig';
import { ReportGroup, ReportGroupLinkedReport } from '~/types/aries-proxy/report-groups';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import AddReportsDialog from './AddReportsDialog';

interface Props {
  reportGroup: ReportGroup;
  canEdit: boolean;
  showPrices: boolean;
}

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

/** Linked reports: "Aggiungi rapporti" opens the available ones, the link icon takes one out (DA FATTURARE again). */
const ReportGroupReportsSection: React.FC<Props> = ({ reportGroup, canEdit, showPrices }) => {
  const snackbar = useSnackbar();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const unlinkMutation = useUnlinkReportGroupReport();
  const reports = reportGroup.reports ?? [];
  const isGhost = !!reportGroup.type?.isGhost;

  const remove = async (report: ReportGroupLinkedReport) => {
    setRemoving(`${report.reportYear}:${report.reportId}`);
    try {
      await unlinkMutation.mutateAsync({
        year: reportGroup.year,
        id: reportGroup.id,
        reportId: report.reportId,
        reportYear: report.reportYear,
      });
      snackbar.success(`Rapporto ${report.number}/${report.reportYear} tolto: torna da fatturare`);
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile togliere il rapporto.'));
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle2">Rapporti ({reports.length})</Typography>
        {canEdit && !isGhost ? (
          <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => setAdding(true)}>
            Aggiungi rapporti
          </Button>
        ) : null}
      </Stack>

      {isGhost ? (
        <Alert severity="info">Ai resoconti di tipo {reportGroup.type?.name} non si associano rapporti.</Alert>
      ) : null}

      {!reports.length && !isGhost ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Nessun rapporto associato.
        </Typography>
      ) : null}

      {reports.length ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Rapporto</TableCell>
              <TableCell>Impianto / intervento</TableCell>
              {showPrices ? <TableCell align="right">Totale</TableCell> : null}
              <TableCell align="right" />
            </TableRow>
          </TableHead>
          <TableBody>
            {reports.map((report) => {
              const key = `${report.reportYear}:${report.reportId}`;
              const link = RouteConfig.ReportEdit.buildLink({
                year: String(report.reportYear),
                reportId: String(report.reportId),
              });
              return (
                <TableRow key={key}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    <Typography variant="body2">
                      {report.number}/{report.reportYear}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {getStringDateByUnixtimestamp(report.executionDate) || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ maxWidth: 0, width: '100%' }}>
                    <Typography variant="body2" noWrap title={report.systemDescription ?? undefined}>
                      {report.systemDescription || '-'}
                    </Typography>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                        {report.interventionType}
                      </Typography>
                      <DelphiColorChip
                        label={report.statusName?.trim() || String(report.statusId)}
                        delphiColor={report.statusColor}
                        sx={{ height: 18, fontSize: 11 }}
                      />
                    </Stack>
                  </TableCell>
                  {showPrices ? (
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {toEuro(report.totalPrice)}
                    </TableCell>
                  ) : null}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Apri il rapporto">
                      <IconButton size="small" onClick={() => window.open(link, '_blank', 'noopener')}>
                        <OpenInNew fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {canEdit ? (
                      <Tooltip title="Togli dal resoconto">
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={!!removing}
                            onClick={() => void remove(report)}
                          >
                            <LinkOff fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : null}

      {adding ? (
        <AddReportsDialog reportGroup={reportGroup} showPrices={showPrices} onClose={() => setAdding(false)} />
      ) : null}
    </Stack>
  );
};

export default ReportGroupReportsSection;
