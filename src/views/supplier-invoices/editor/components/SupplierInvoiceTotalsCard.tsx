import { useEffect } from 'react';
import {
  Alert,
  Box,
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  FormControlLabel,
  TextField,
  Typography,
} from '@mui/material';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useSupplierInvoiceLookups } from '~/proxies/aries-proxy/supplier-invoices';
import { formatMoney, newMoney } from '~/utils/money';
import { computeTotals, parseDecimal, SupplierInvoiceFormValues } from '../supplierInvoiceFormValues';

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));
const decimalInput = { htmlInput: { inputMode: 'decimal' as const, style: { textAlign: 'right' as const } } };

/** Extra costs, computed totals and the totals typed from the paper invoice. */
const SupplierInvoiceTotalsCard = () => {
  const { control, setValue, getValues } = useFormContext<SupplierInvoiceFormValues>();
  const values = useWatch({ control }) as SupplierInvoiceFormValues;
  const { data: lookups } = useSupplierInvoiceLookups();
  const computed = computeTotals(values, lookups?.vatTypes ?? []);
  const { manualTotals } = values;
  const netTotal = parseDecimal(values.netTotal);
  const grossTotal = parseDecimal(values.grossTotal);
  const isDifferent = manualTotals && (netTotal !== computed.net || grossTotal !== computed.gross);

  // Turning the manual totals on starts from the computed ones.
  useEffect(() => {
    if (!manualTotals || getValues('netTotal') !== '' || getValues('grossTotal') !== '') return;
    setValue('netTotal', String(computed.net));
    setValue('grossTotal', String(computed.gross));
  }, [manualTotals, computed.net, computed.gross, getValues, setValue]);

  const amount = (
    name: 'collectionCosts' | 'stampDuty' | 'transportCosts' | 'netTotal' | 'grossTotal',
    label: string,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => <TextField {...field} size="small" label={label} slotProps={decimalInput} />}
    />
  );

  const flag = (name: 'hasCollectionCostsVat' | 'hasStampDutyVat' | 'manualTotals', label: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <FormControlLabel
          control={
            <Checkbox
              checked={field.value}
              onChange={(_, checked) => {
                field.onChange(checked);
                if (name === 'manualTotals' && !checked) {
                  setValue('netTotal', '');
                  setValue('grossTotal', '');
                }
              }}
            />
          }
          label={label}
        />
      )}
    />
  );

  return (
    <Card variant="outlined">
      <CardHeader title="Spese e totali" slotProps={{ title: { variant: 'subtitle1' } }} />
      <CardContent sx={{ pt: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: '1fr 1fr',
            '@container (min-width: 700px)': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
            alignItems: 'center',
          }}
        >
          {amount('collectionCosts', 'Spese incasso')}
          {flag('hasCollectionCostsVat', 'IVA su incasso')}
          {amount('stampDuty', 'Bollo')}
          {flag('hasStampDutyVat', 'IVA su bollo')}
          {amount('transportCosts', 'Trasporto (+ IVA)')}
          {[
            ['Imponibile calcolato', computed.net],
            ['IVA calcolata', computed.vat],
            ['Totale calcolato', computed.gross],
          ].map(([label, value]) => (
            <Box key={label}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {label}
              </Typography>
              <Typography variant="subtitle1">{toEuro(Number(value))}</Typography>
            </Box>
          ))}
          <Box sx={{ '@container (min-width: 700px)': { gridColumn: 'span 2' } }}>
            {flag('manualTotals', 'Totali manuali')}
          </Box>
          {manualTotals ? (
            <>
              {amount('netTotal', 'Imponibile fattura')}
              {amount('grossTotal', 'Totale fattura')}
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  IVA
                </Typography>
                <Typography variant="subtitle1">{toEuro((grossTotal ?? 0) - (netTotal ?? 0))}</Typography>
              </Box>
            </>
          ) : null}
        </Box>
        {isDifferent ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            I totali della fattura sono diversi da quelli calcolati sulle righe.
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default SupplierInvoiceTotalsCard;
