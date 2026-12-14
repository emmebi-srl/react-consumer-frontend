import { Box, Typography } from '@mui/material';
import { formatMinutes, marginPercentage, profitTone, QuoteAmountsSummary, QuoteLotTotals } from '../quoteCalculations';
import { formatEuro, formatPercent } from './quoteFormat';

interface Props {
  totals: QuoteLotTotals;
  /** One line per group, for sticky bars and side panels. */
  compact?: boolean;
}

const toneColor = (profit: number) => `${profitTone(profit)}.main`;

const Group: React.FC<{ label: string; amounts: QuoteAmountsSummary; strong?: boolean; compact?: boolean }> = ({
  label,
  amounts,
  strong,
  compact,
}) => {
  const margin = marginPercentage(amounts);
  return (
    <Box sx={{ minWidth: compact ? 140 : 170 }}>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
        {label}
      </Typography>
      <Typography variant={strong ? 'h6' : 'subtitle1'} sx={{ fontWeight: 600, lineHeight: 1.3 }}>
        {formatEuro(amounts.price)}
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div">
        Costo {formatEuro(amounts.cost)}
      </Typography>
      <Typography variant="caption" component="div" sx={{ color: toneColor(amounts.profit), fontWeight: 600 }}>
        Utile {formatEuro(amounts.profit)}
        {margin !== null ? ` · ${formatPercent(margin)}` : ''}
      </Typography>
    </Box>
  );
};

/** Material, labour and total with cost and profit, coloured like Delphi (red loss, yellow break-even, green). */
const QuoteTotalsSummary: React.FC<Props> = ({ totals, compact }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: compact ? 3 : 4, rowGap: 1.5, alignItems: 'flex-start' }}>
    <Group label="Materiale" amounts={totals.material} compact={compact} />
    <Group label="Manodopera" amounts={totals.labor} compact={compact} />
    <Group label="Totale" amounts={totals.total} strong compact={compact} />
    <Box sx={{ minWidth: 110 }}>
      <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
        Ore lavoro
      </Typography>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
        {formatMinutes(totals.installationMinutes)}
      </Typography>
      {totals.discount > 0 ? (
        <Typography variant="caption" color="text.secondary" component="div">
          Sconto {formatEuro(totals.discount)}
        </Typography>
      ) : null}
    </Box>
  </Box>
);

export default QuoteTotalsSummary;
