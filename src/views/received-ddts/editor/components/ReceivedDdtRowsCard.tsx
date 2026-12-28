import { useState } from 'react';
import {
  ArrowDownward,
  ArrowUpward,
  Build,
  BuildOutlined,
  Delete,
  NoteAdd,
  ReportProblem,
  ReportProblemOutlined,
} from '@mui/icons-material';
import {
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import useSnackbar from '~/hooks/useSnackbar';
import { getReceivedDdtProductDefaults } from '~/proxies/aries-proxy/api/received-ddts';
import { useMeasurementUnits, useProductsAutocomplete } from '~/proxies/aries-proxy/products';
import { Product } from '~/types/aries-proxy/products';
import { ReceivedDdtLookups } from '~/types/aries-proxy/received-ddts';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { toEuro } from '../../receivedDdtHelpers';
import { emptyNoteRow, getRowTotal, isProductRow, ReceivedDdtFormValues, toRowValues } from '../receivedDdtFormValues';
import LookupField from './LookupField';

const ROW_TYPE_LABELS: Record<string, string> = {
  N: 'Nota',
  '?': 'Rif. DDT emesso',
  '+': 'Da DDT emesso',
  F: 'Rif. ordine',
  O: 'Da ordine',
};

const RIGHT = { textAlign: 'right' as const };

interface RowInputProps {
  name: `rows.${number}.${'text' | 'supplierCode' | 'serialNumber' | 'quantity' | 'price' | 'discount'}`;
  label?: string;
  decimal?: boolean;
  multiline?: boolean;
  maxLength?: number;
}

const RowInput: React.FC<RowInputProps> = ({ name, label, decimal, multiline, maxLength }) => {
  const { control } = useFormContext<ReceivedDdtFormValues>();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          label={label}
          size="small"
          fullWidth
          multiline={multiline}
          maxRows={multiline ? 6 : undefined}
          slotProps={{ htmlInput: decimal ? { inputMode: 'decimal', style: RIGHT } : { maxLength } }}
        />
      )}
    />
  );
};

interface Props {
  lookups: ReceivedDdtLookups;
  showPrices: boolean;
  showTotals: boolean;
}

/** Body of the DDT, like the Delphi grid: product and note rows. On save the triggers move the depots. */
const ReceivedDdtRowsCard: React.FC<Props> = ({ lookups, showPrices, showTotals }) => {
  const snackbar = useSnackbar();
  const { control, getValues, setValue } = useFormContext<ReceivedDdtFormValues>();
  const { fields, append, remove, move } = useFieldArray({ control, name: 'rows', keyName: 'fieldKey' });
  const rows = useWatch({ control, name: 'rows' });
  const { data: unitData } = useMeasurementUnits();
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText, 300);
  const productsQuery = useProductsAutocomplete(search);
  const [adding, setAdding] = useState(false);
  const units = unitData?.measurementUnits.map((unit) => ({ id: unit.id })) ?? [];
  // The rows keep the rate, not the id: the VAT types with the same rate are one choice.
  const vatRates = [...new Set(lookups.vatTypes.filter((vat) => vat.inUse).map((vat) => vat.rate))]
    .sort((a, b) => b - a)
    .map((rate) => ({ id: rate, name: `${rate}%` }));
  const columns = showPrices ? 11 : 7;

  const addProduct = async (product: Product | null) => {
    if (!product) return;
    setAdding(true);
    try {
      const depotId = getValues('defaultDepotId');
      const supplierId = getValues('isCustomer') ? null : getValues('sender')?.id;
      const { data } = await getReceivedDdtProductDefaults(
        product.productCode,
        supplierId,
        depotId === '' ? null : depotId,
      );
      append({
        ...toRowValues({ ...data, quantity: 1, depotId: depotId || null, isAnomalous: false, isRepair: false }),
        stock: data.stock ?? null,
      });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, "Non è stato possibile aggiungere l'articolo."));
    } finally {
      setAdding(false);
      setSearchText('');
    }
  };

  return (
    <Card variant="outlined">
      <CardHeader
        title="Righe"
        slotProps={{ title: { variant: 'subtitle1' } }}
        action={
          showTotals ? (
            <Typography variant="body2" sx={{ fontWeight: 600, pr: 1, pt: 0.5 }}>
              Totale {toEuro(rows.reduce((sum, row) => sum + getRowTotal(row), 0))} + IVA
            </Typography>
          ) : null
        }
      />
      <CardContent sx={{ pt: 0 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ mb: 2, alignItems: { md: 'center' } }}>
          <Autocomplete<Product>
            value={null}
            inputValue={searchText}
            options={productsQuery.data ?? []}
            loading={productsQuery.isFetching || adding}
            filterOptions={(items) => items}
            getOptionLabel={(option) => `${option.productCode} - ${option.description ?? ''}`}
            getOptionKey={(option) => option.productCode}
            noOptionsText={search.trim().length < 2 ? 'Scrivi almeno 2 caratteri' : 'Nessun articolo'}
            onInputChange={(_, value, reason) => {
              if (reason === 'input') setSearchText(value);
            }}
            onChange={(_, value) => void addProduct(value)}
            sx={{ flexGrow: 1 }}
            renderInput={(params) => (
              <TextField {...params} size="small" label="Aggiungi articolo (codice, descrizione, cod. fornitore)" />
            )}
          />
          <Button startIcon={<NoteAdd />} onClick={() => append(emptyNoteRow())}>
            Aggiungi nota
          </Button>
        </Stack>

        <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Table size="small" sx={{ minWidth: showPrices ? 1240 : 900, '& th, & td': { px: 1 } }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 120 }}>Codice</TableCell>
                <TableCell>Descrizione</TableCell>
                <TableCell sx={{ width: 150 }}>Cod. fornitore / S/N</TableCell>
                <TableCell sx={{ width: 90 }} align="right">
                  Q.tà
                </TableCell>
                <TableCell sx={{ width: 85 }}>U.M.</TableCell>
                {showPrices ? (
                  <>
                    <TableCell sx={{ width: 110 }} align="right">
                      Prezzo
                    </TableCell>
                    <TableCell sx={{ width: 90, whiteSpace: 'nowrap' }} align="right">
                      Sconto %
                    </TableCell>
                    <TableCell sx={{ width: 90 }}>IVA</TableCell>
                    <TableCell sx={{ width: 100 }} align="right">
                      Totale
                    </TableCell>
                  </>
                ) : null}
                <TableCell sx={{ width: 160 }}>Magazzino</TableCell>
                <TableCell sx={{ width: 165 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {fields.map((field, index) => {
                const row = rows[index] ?? field;
                const isProduct = isProductRow(row);
                const typeLabel = ROW_TYPE_LABELS[row.rowType];
                return (
                  <TableRow
                    key={field.fieldKey}
                    sx={row.isAnomalous ? { bgcolor: (theme) => `${theme.palette.error.main}14` } : undefined}
                  >
                    <TableCell>
                      {isProduct ? <Typography variant="body2">{row.productCode}</Typography> : null}
                      {typeLabel || !isProduct ? (
                        <Chip size="small" variant="outlined" label={typeLabel ?? 'Nota'} />
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <RowInput name={`rows.${index}.text`} multiline />
                    </TableCell>
                    <TableCell>
                      {isProduct ? (
                        <Stack spacing={1}>
                          <RowInput name={`rows.${index}.supplierCode`} label="Cod. fornitore" maxLength={45} />
                          <RowInput name={`rows.${index}.serialNumber`} label="S/N" maxLength={30} />
                        </Stack>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <RowInput name={`rows.${index}.quantity`} decimal />
                    </TableCell>
                    <TableCell>
                      <LookupField
                        name={`rows.${index}.measureUnit`}
                        label=""
                        options={units}
                        emptyLabel="-"
                        sx={{ width: '100%' }}
                      />
                    </TableCell>
                    {showPrices ? (
                      <>
                        <TableCell>
                          <RowInput name={`rows.${index}.price`} decimal />
                        </TableCell>
                        <TableCell>
                          <RowInput name={`rows.${index}.discount`} decimal />
                        </TableCell>
                        <TableCell>
                          <LookupField
                            name={`rows.${index}.vatRate`}
                            label=""
                            options={vatRates}
                            emptyLabel="-"
                            sx={{ width: '100%' }}
                          />
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          {isProduct || getRowTotal(row) ? toEuro(getRowTotal(row)) : ''}
                        </TableCell>
                      </>
                    ) : null}
                    <TableCell>
                      {isProduct ? (
                        <LookupField
                          name={`rows.${index}.depotId`}
                          label=""
                          options={lookups.depotTypes.filter((depot) => !depot.isDisabled || depot.id === row.depotId)}
                          emptyLabel="Nessuno"
                          helperText={row.stock === null ? undefined : `Giacenza ${row.stock.toLocaleString('it-IT')}`}
                          onSelect={(value) => {
                            setValue(`rows.${index}.depotId`, value === '' ? '' : Number(value), { shouldDirty: true });
                            // The stock shown was the one of the old depot.
                            setValue(`rows.${index}.stock`, null);
                          }}
                          sx={{ width: '100%' }}
                        />
                      ) : null}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {isProduct ? (
                        <>
                          <Tooltip title={row.isAnomalous ? 'Problematico: togli il segno' : 'Segna come problematico'}>
                            <IconButton
                              size="small"
                              color={row.isAnomalous ? 'error' : 'default'}
                              aria-label="Problematico"
                              aria-pressed={row.isAnomalous}
                              onClick={() =>
                                setValue(`rows.${index}.isAnomalous`, !row.isAnomalous, { shouldDirty: true })
                              }
                            >
                              {row.isAnomalous ? (
                                <ReportProblem fontSize="small" />
                              ) : (
                                <ReportProblemOutlined fontSize="small" />
                              )}
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={row.isRepair ? 'Riparazione: togli il segno' : 'Segna come riparazione'}>
                            <IconButton
                              size="small"
                              color={row.isRepair ? 'primary' : 'default'}
                              aria-label="Riparazione"
                              aria-pressed={row.isRepair}
                              onClick={() => setValue(`rows.${index}.isRepair`, !row.isRepair, { shouldDirty: true })}
                            >
                              {row.isRepair ? <Build fontSize="small" /> : <BuildOutlined fontSize="small" />}
                            </IconButton>
                          </Tooltip>
                        </>
                      ) : null}
                      <IconButton
                        size="small"
                        aria-label="Sposta su"
                        disabled={index === 0}
                        onClick={() => move(index, index - 1)}
                      >
                        <ArrowUpward fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label="Sposta giù"
                        disabled={index === fields.length - 1}
                        onClick={() => move(index, index + 1)}
                      >
                        <ArrowDownward fontSize="small" />
                      </IconButton>
                      <Tooltip title="Elimina riga">
                        <IconButton size="small" color="error" aria-label="Elimina riga" onClick={() => remove(index)}>
                          <Delete fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!fields.length ? (
                <TableRow>
                  <TableCell colSpan={columns}>
                    <Box sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>
                      Nessuna riga: aggiungi un articolo, una nota o importa un documento.
                    </Box>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1 }}>
          Le righe articolo con un magazzino movimentano la giacenza al salvataggio, come in Delphi.
        </Typography>
      </CardContent>
    </Card>
  );
};

export default ReceivedDdtRowsCard;
