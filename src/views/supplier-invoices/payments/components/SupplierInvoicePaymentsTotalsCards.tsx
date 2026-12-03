import { Box, Card, CardContent, Skeleton, Typography } from '@mui/material';
import { useSupplierInvoiceInstallmentsTotals } from '~/proxies/aries-proxy/supplier-invoice-installments';
import { toEuro } from '../installmentHelpers';
import { toInstallmentSearchRequest, useFilterState } from '../state';

/** Totals of the installments matching the filters. */
const SupplierInvoicePaymentsTotalsCards: React.FC = () => {
  const { data, isError } = useSupplierInvoiceInstallmentsTotals(toInstallmentSearchRequest(useFilterState()));
  if (isError) return null;

  const cards = [
    { title: 'Totale rate', value: data?.amount, caption: data ? `${data.count} rate` : '' },
    { title: 'Da pagare', value: data?.remainingAmount, caption: 'Al netto degli acconti' },
    { title: 'Scaduto', value: data?.overdueAmount, caption: '' },
  ];
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
      {cards.map((card) => (
        <Card key={card.title} variant="outlined">
          <CardContent>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {card.title}
            </Typography>
            <Typography variant="h5">
              {card.value === undefined ? <Skeleton width={140} /> : toEuro(card.value)}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {card.caption}
            </Typography>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
};

export default SupplierInvoicePaymentsTotalsCards;
