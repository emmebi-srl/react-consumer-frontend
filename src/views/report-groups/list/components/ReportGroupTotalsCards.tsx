import { Box, Card, CardContent, Skeleton, Stack, Typography } from '@mui/material';
import { useReportGroupsTotals } from '~/proxies/aries-proxy/report-groups';
import { formatMoney, newMoney } from '~/utils/money';
import { toReportGroupSearchRequest, useFilterState } from '../state';

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

const TotalCard: React.FC<{ title: string; price?: number; cost?: number }> = ({ title, price, cost }) => (
  <Card variant="outlined">
    <CardContent>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {title}
      </Typography>
      <Typography variant="h5">{price === undefined ? <Skeleton width={140} /> : toEuro(price)}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {cost === undefined ? <Skeleton width={100} /> : `Costo ${toEuro(cost)}`}
      </Typography>
    </CardContent>
  </Card>
);

/** Totals of the report groups that match the current filters (resoconto_totali). */
const ReportGroupTotalsCards: React.FC = () => {
  const filters = useFilterState();
  const { data, isError } = useReportGroupsTotals(toReportGroupSearchRequest(filters));

  if (isError) {
    return null;
  }

  return (
    <Stack spacing={0.5}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <TotalCard title="Totale" price={data?.totalPrice} cost={data?.totalCost} />
        <TotalCard title="Aperti" price={data?.openPrice} cost={data?.openCost} />
        <TotalCard title="Fatturati" price={data?.invoicedPrice} cost={data?.invoicedCost} />
      </Box>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Calcolati sui resoconti filtrati, esclusi quelli annullati. Aperti: da fatturare e presentati.
      </Typography>
    </Stack>
  );
};

export default ReportGroupTotalsCards;
