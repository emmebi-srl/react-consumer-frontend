import { Insights } from '@mui/icons-material';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import QuoteTotalsSummary from '../../components/QuoteTotalsSummary';
import { QuoteLotTotals } from '../../quoteCalculations';

interface Props {
  totals: QuoteLotTotals;
  /** Absorption of the products, at rest and when active. */
  absorption: { standby: number; active: number };
  dirty: boolean;
  saving: boolean;
  readOnly: boolean;
  onOpenAnalysis: () => void;
  onDiscard: () => void;
}

const numberFormat = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });

/** Live totals of the lot, always visible, with the save actions (Ctrl+S saves). */
const LotFooterBar: React.FC<Props> = ({ totals, absorption, dirty, saving, readOnly, onOpenAnalysis, onDiscard }) => (
  <Paper
    elevation={6}
    sx={{
      position: 'sticky',
      bottom: 0,
      zIndex: 10,
      px: 2,
      py: 1.25,
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 2,
    }}
  >
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <QuoteTotalsSummary totals={totals} compact />
      {absorption.standby || absorption.active ? (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
          Assorbimento: a riposo {numberFormat.format(absorption.standby)} · in allarme{' '}
          {numberFormat.format(absorption.active)}
        </Typography>
      ) : null}
    </Box>
    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
      <Button startIcon={<Insights />} onClick={onOpenAnalysis}>
        Analisi margine
      </Button>
      {readOnly ? null : (
        <>
          <Button variant="outlined" disabled={!dirty || saving} onClick={onDiscard}>
            Annulla modifiche
          </Button>
          <Button type="submit" variant="contained" disabled={saving || !dirty}>
            {saving ? 'Salvataggio…' : 'Salva lotto'}
          </Button>
        </>
      )}
    </Stack>
  </Paper>
);

export default LotFooterBar;
