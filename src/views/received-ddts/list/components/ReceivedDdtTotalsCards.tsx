import { Box, Card, CardContent, Skeleton, Stack, Typography } from '@mui/material';
import { useReceivedDdtsTotals } from '~/proxies/aries-proxy/received-ddts';
import { toEuro } from '../../receivedDdtHelpers';
import { useFilterState } from '../state';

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

/** Price and cost (price less the discount) of the Delphi screen, on the DDTs that match the current filters. */
const ReceivedDdtTotalsCards: React.FC = () => {
  const { data, isError } = useReceivedDdtsTotals(useFilterState());

  if (isError) return null;

  return (
    <Stack spacing={0.5}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <TotalCard title="Totale" price={data?.totalPrice} cost={data?.totalCost} />
        <TotalCard title="Non fatturato" price={data?.notInvoicedPrice} cost={data?.notInvoicedCost} />
        <TotalCard title="Fatturato" price={data?.invoicedPrice} cost={data?.invoicedCost} />
      </Box>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Calcolati sui DDT filtrati, IVA esclusa. Il costo è il prezzo meno lo sconto di riga.
      </Typography>
    </Stack>
  );
};

export default ReceivedDdtTotalsCards;
