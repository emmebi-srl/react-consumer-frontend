import { Box, Card, CardContent, Skeleton, Stack, Typography } from '@mui/material';
import { formatMoney, newMoney } from '~/utils/money';

export const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

export interface ListTotal {
  title: string;
  /** Undefined while loading. */
  value?: number;
  caption?: string;
}

interface Props {
  totals: ListTotal[];
  /** Line under the cards: what the totals include. */
  note?: string;
}

/** Cards with the totals of a list, between its tabs and the table. */
const ListTotals: React.FC<Props> = ({ totals, note }) => (
  <Stack spacing={0.5}>
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
      {totals.map(({ title, value, caption }) => (
        <Card key={title} variant="outlined">
          <CardContent>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {title}
            </Typography>
            <Typography variant="h5">{value === undefined ? <Skeleton width={140} /> : toEuro(value)}</Typography>
            {caption ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {caption}
              </Typography>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </Box>
    {note ? (
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {note}
      </Typography>
    ) : null}
  </Stack>
);

export default ListTotals;
