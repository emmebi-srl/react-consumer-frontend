import { Calculate, Restore } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { QuotePriceType } from '~/types/aries-proxy/quotes';
import { Subscription } from '~/types/aries-proxy/subscriptions';
import DecimalField from '../../components/DecimalField';
import { formatEuro } from '../../components/quoteFormat';
import { LotHeader, parseNumber } from '../lotEditorState';

export interface LotRowMismatches {
  hourPrice: number;
  hourCost: number;
  discount: number;
  products: number;
}

interface Props {
  header: LotHeader;
  readOnly: boolean;
  vatRates: number[];
  subscriptions: Subscription[];
  /** Sales senior / manager (Delphi): hour cost and mark-up. */
  canEditCosts: boolean;
  /** Sales manager (Delphi): applied subscription. */
  canEditSubscription: boolean;
  /** Hour cost of the revision: hour price and cost should not go below it. */
  minimumHourCost: number;
  mismatches: LotRowMismatches;
  repricePending: boolean;
  onChange: (patch: Partial<LotHeader>) => void;
  onApplyHourPrice: () => void;
  onApplyHourCost: () => void;
  onApplyDiscount: () => void;
  onReprice: () => void;
  onRestoreDefaults: () => void;
}

const ApplyButton: React.FC<{ count: number; onClick: () => void; disabled: boolean }> = ({
  count,
  onClick,
  disabled,
}) =>
  count > 0 ? (
    <Button size="small" onClick={onClick} disabled={disabled} sx={{ mt: 0.5, px: 0.5, minWidth: 0 }}>
      Applica a {count} {count === 1 ? 'riga' : 'righe'}
    </Button>
  ) : null;

const PRICE_TYPES = [
  { value: QuotePriceType.PriceList, label: 'Listino', help: 'Prezzo interno del listino 2' },
  { value: QuotePriceType.CostMarkUp, label: 'Ricarico sul costo', help: 'Costo + ricarico %' },
  {
    value: QuotePriceType.Formula,
    label: 'Da formula',
    help: "Costo ricaricato con i parametri dell'analisi margine (materiale), arrotondato per eccesso",
  },
];

/** "CONDIZIONI" of the Delphi lot editor. Changing a condition offers to apply it to the rows already there. */
const LotConditionsCard: React.FC<Props> = ({
  header,
  readOnly,
  vatRates,
  subscriptions,
  canEditCosts,
  canEditSubscription,
  minimumHourCost,
  mismatches,
  repricePending,
  onChange,
  onApplyHourPrice,
  onApplyHourCost,
  onApplyDiscount,
  onReprice,
  onRestoreDefaults,
}) => {
  const hourPrice = parseNumber(header.hourPrice);
  const hourCost = parseNumber(header.hourCost);
  const subscription = subscriptions.find((item) => item.id === header.subscriptionId);
  const subscriptionHourPrice = subscription?.hourPrice ?? 0;
  const rates = vatRates.includes(parseNumber(header.vatRate))
    ? vatRates
    : [...vatRates, parseNumber(header.vatRate)].sort((a, b) => a - b);

  const belowMinimum = (value: number) => minimumHourCost > 0 && value < minimumHourCost;

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
          Condizioni
        </Typography>
        <Tooltip title="Prezzo e costo orario, sconto, IVA, abbonamento e tipo prezzo come nella revisione">
          <span>
            <Button size="small" startIcon={<Restore />} onClick={onRestoreDefaults} disabled={readOnly}>
              Ripristina dalla revisione
            </Button>
          </span>
        </Tooltip>
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Box>
          <DecimalField
            fullWidth
            label="Prezzo orario"
            suffix="€/h"
            value={header.hourPrice}
            disabled={readOnly}
            warning={belowMinimum(hourPrice)}
            helperText={belowMinimum(hourPrice) ? `Sotto il costo orario (${formatEuro(minimumHourCost)})` : undefined}
            onValueChange={(value) => onChange({ hourPrice: value })}
          />
          <ApplyButton count={mismatches.hourPrice} onClick={onApplyHourPrice} disabled={readOnly} />
          {subscriptionHourPrice > 0 && subscriptionHourPrice !== hourPrice && !readOnly ? (
            <Button
              size="small"
              sx={{ mt: 0.5, px: 0.5, minWidth: 0, display: 'block' }}
              onClick={() => onChange({ hourPrice: String(subscriptionHourPrice) })}
            >
              Usa {formatEuro(subscriptionHourPrice)}/h dell&apos;abbonamento
            </Button>
          ) : null}
        </Box>
        <Box>
          <DecimalField
            fullWidth
            label="Costo orario"
            suffix="€/h"
            value={header.hourCost}
            disabled={readOnly || !canEditCosts}
            warning={belowMinimum(hourCost) || (hourCost > 0 && hourCost >= hourPrice)}
            helperText={
              !canEditCosts
                ? 'Modificabile da commerciale senior o responsabile'
                : hourCost > 0 && hourCost >= hourPrice
                  ? 'Non inferiore al prezzo orario'
                  : belowMinimum(hourCost)
                    ? `Sotto il costo della revisione (${formatEuro(minimumHourCost)})`
                    : undefined
            }
            onValueChange={(value) => onChange({ hourCost: value })}
          />
          <ApplyButton count={mismatches.hourCost} onClick={onApplyHourCost} disabled={readOnly || !canEditCosts} />
        </Box>
        <Box>
          <DecimalField
            fullWidth
            label="Sconto righe"
            suffix="%"
            value={header.discount}
            disabled={readOnly}
            helperText="Proposto sulle nuove righe"
            onValueChange={(value) => onChange({ discount: value })}
          />
          <ApplyButton count={mismatches.discount} onClick={onApplyDiscount} disabled={readOnly} />
        </Box>
        <TextField
          select
          fullWidth
          size="small"
          label="IVA"
          value={parseNumber(header.vatRate)}
          disabled={readOnly}
          onChange={(event) => onChange({ vatRate: String(event.target.value) })}
        >
          {rates.map((rate) => (
            <MenuItem key={rate} value={rate}>
              {rate}%
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          fullWidth
          size="small"
          label="Abbonamento applicato"
          value={header.subscriptionId ?? ''}
          disabled={readOnly || !canEditSubscription}
          helperText={!canEditSubscription ? 'Modificabile dal responsabile commerciale' : undefined}
          onChange={(event) => onChange({ subscriptionId: Number(event.target.value) || null })}
        >
          <MenuItem value="">
            <em>Nessuno</em>
          </MenuItem>
          {subscriptions.map((item) => (
            <MenuItem key={item.id} value={item.id}>
              {item.name} {item.year ? `(${item.year})` : ''}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <Box sx={{ mt: 2.5 }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}>
          Prezzo dei nuovi articoli
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' } }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={header.priceType}
            disabled={readOnly}
            onChange={(_, value: number | null) => {
              if (value === null) return;
              onChange({
                priceType: value,
                // The formula needs decimals: 2 unless already set (Delphi default).
                chargePercentage:
                  value === QuotePriceType.Formula && header.priceType !== QuotePriceType.Formula
                    ? '2'
                    : header.chargePercentage,
              });
            }}
          >
            {PRICE_TYPES.map((type) => (
              <Tooltip key={type.value} title={type.help}>
                <ToggleButton value={type.value}>{type.label}</ToggleButton>
              </Tooltip>
            ))}
          </ToggleButtonGroup>
          {header.priceType === QuotePriceType.CostMarkUp ? (
            <DecimalField
              label="Ricarico"
              suffix="%"
              value={header.chargePercentage}
              disabled={readOnly || !canEditCosts}
              onValueChange={(value) => onChange({ chargePercentage: value })}
              sx={{ width: 140 }}
            />
          ) : null}
          {header.priceType === QuotePriceType.Formula ? (
            <DecimalField
              label="Decimali"
              value={header.chargePercentage}
              disabled={readOnly}
              onValueChange={(value) => onChange({ chargePercentage: value.replace(/[^0-9]/g, '') })}
              sx={{ width: 110 }}
            />
          ) : null}
          <Button
            startIcon={<Calculate />}
            variant={repricePending ? 'contained' : 'text'}
            disabled={readOnly || mismatches.products === 0}
            onClick={onReprice}
          >
            Ricalcola prezzi di {mismatches.products} {mismatches.products === 1 ? 'articolo' : 'articoli'}
          </Button>
        </Stack>
        {repricePending && mismatches.products > 0 ? (
          <Alert severity="info" sx={{ mt: 1.5 }}>
            Hai cambiato il modo di calcolare i prezzi: gli articoli già inseriti mantengono il loro prezzo finché non
            li ricalcoli.
            {header.priceType === QuotePriceType.Formula
              ? ' Anche il prezzo orario viene ricalcolato con la formula.'
              : ''}
          </Alert>
        ) : null}
      </Box>
    </Paper>
  );
};

export default LotConditionsCard;
