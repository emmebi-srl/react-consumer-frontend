import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { useApplySupplierInvoicePriceReview } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoicePriceReview, SupplierInvoicePriceReviewItem } from '~/types/aries-proxy/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import { parseDecimal } from '../editor/supplierInvoiceFormValues';

interface Props extends Omit<ModalProps, 'closeModal'> {
  year: number;
  id: number;
  supplierName: string;
  review: SupplierInvoicePriceReview;
  closeModal: (props?: { action: 'CLOSE' } | { action: 'SAVED' }) => void;
}

interface RowState {
  cost: boolean;
  price: boolean;
  priceText: string;
}

const toEuro = (amount?: number | null) =>
  amount === null || amount === undefined ? '-' : formatMoney(newMoney(amount, 'EUR'));

/** An internal cost newer than the invoice is not selected: the old invoice would overwrite it. */
const initialState = (item: SupplierInvoicePriceReviewItem): RowState => ({
  cost: item.needsCost && !item.isCostNewer,
  price: item.needsPrice && !item.isCostNewer,
  priceText: item.proposedPrice === null || item.proposedPrice === undefined ? '' : String(item.proposedPrice),
});

/**
 * One modal for the questions Delphi asks after the save: internal costs, selling prices (same markup on the new cost) and
 * preferred suppliers. "Non chiedere più" is the Delphi "Elimina notifica".
 */
const SupplierInvoicePriceReviewModal = ({ closeModal, year, id, supplierName, review }: Props) => {
  const snackbar = useSnackbar();
  const mutation = useApplySupplierInvoicePriceReview();
  const [states, setStates] = useState<Record<string, RowState>>(() =>
    Object.fromEntries(review.prices.map((item) => [item.productCode, initialState(item)])),
  );
  // The products without a preferred supplier are proposed, the others only on request.
  const [preferred, setPreferred] = useState<string[]>(() =>
    review.preferredSuppliers.filter((item) => !item.currentSupplierId).map((item) => item.productCode),
  );
  const [dismiss, setDismiss] = useState(false);

  const update = (productCode: string, values: Partial<RowState>) =>
    setStates((current) => ({
      ...current,
      [productCode]: { ...(current[productCode] as RowState), ...values },
    }));

  const toggleAll = (name: 'cost' | 'price', checked: boolean) =>
    setStates((current) =>
      Object.fromEntries(
        review.prices.map((item) => {
          const state = current[item.productCode] as RowState;
          const enabled = name === 'cost' ? item.needsCost : item.needsPrice;
          return [item.productCode, { ...state, [name]: enabled && checked }];
        }),
      ),
    );

  const save = async () => {
    const prices = [];
    for (const item of review.prices) {
      const state = states[item.productCode] as RowState;
      const price = state.price ? parseDecimal(state.priceText) : null;
      if (state.price && (price === null || price < 0))
        return snackbar.error(`Prezzo di vendita non valido per ${item.productCode}.`);
      prices.push({
        productCode: item.productCode,
        cost: state.cost ? item.newCost : null,
        price,
        dismissCost: dismiss && !state.cost,
        dismissPrice: dismiss && !state.price,
      });
    }
    try {
      await mutation.mutateAsync({ year, id, data: { prices, preferredProductCodes: preferred } });
      snackbar.success('Listini aggiornati');
      closeModal({ action: 'SAVED' });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile aggiornare i listini.'));
    }
  };

  const costItems = review.prices.filter((item) => item.needsCost);
  const priceItems = review.prices.filter((item) => item.needsPrice);
  const anyNewer = review.prices.some((item) => item.isCostNewer);

  return (
    <Dialog open fullWidth maxWidth="lg" onClose={() => closeModal({ action: 'CLOSE' })}>
      <DialogTitle>Aggiornamento listini</DialogTitle>
      <DialogContent>
        <Stack spacing={3}>
          {review.prices.length ? (
            <Stack spacing={1}>
              <Typography variant="subtitle2">Costi e prezzi di vendita del listino interno</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Il prezzo di vendita proposto mantiene il ricarico attuale sul nuovo costo.
              </Typography>
              {anyNewer ? (
                <Alert severity="warning">
                  Alcuni costi interni sono più recenti della fattura: non sono selezionati.
                </Alert>
              ) : null}
              <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Table size="small" sx={{ minWidth: 850 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Articolo</TableCell>
                      <TableCell align="right">Costo attuale</TableCell>
                      <TableCell>
                        <FormControlLabel
                          control={
                            <Checkbox
                              size="small"
                              disabled={!costItems.length}
                              checked={
                                costItems.length > 0 && costItems.every((item) => states[item.productCode]?.cost)
                              }
                              onChange={(_, checked) => toggleAll('cost', checked)}
                            />
                          }
                          label="Nuovo costo"
                        />
                      </TableCell>
                      <TableCell align="right">Ricarico</TableCell>
                      <TableCell align="right">Prezzo attuale</TableCell>
                      <TableCell>
                        <FormControlLabel
                          control={
                            <Checkbox
                              size="small"
                              disabled={!priceItems.length}
                              checked={
                                priceItems.length > 0 && priceItems.every((item) => states[item.productCode]?.price)
                              }
                              onChange={(_, checked) => toggleAll('price', checked)}
                            />
                          }
                          label="Nuovo prezzo"
                        />
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {review.prices.map((item) => {
                      const state = states[item.productCode] as RowState;
                      return (
                        <TableRow key={item.productCode}>
                          <TableCell>
                            <Typography variant="body2">{item.description ?? item.productCode}</Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              {[item.productCode, item.supplierCode].filter(Boolean).join(' · ')}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            {toEuro(item.currentCost)}
                            {item.currentCostDate ? (
                              <Typography
                                variant="caption"
                                component="div"
                                sx={{ color: item.isCostNewer ? 'warning.main' : 'text.secondary' }}
                              >
                                dal {getStringDateByUnixtimestamp(item.currentCostDate)}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell>
                            {item.needsCost ? (
                              <FormControlLabel
                                control={
                                  <Checkbox
                                    size="small"
                                    checked={state.cost}
                                    onChange={(_, checked) => update(item.productCode, { cost: checked })}
                                  />
                                }
                                label={toEuro(item.newCost)}
                              />
                            ) : (
                              toEuro(item.newCost)
                            )}
                          </TableCell>
                          <TableCell align="right">
                            {item.markup === null || item.markup === undefined ? '-' : `${item.markup}%`}
                          </TableCell>
                          <TableCell align="right">{toEuro(item.currentPrice)}</TableCell>
                          <TableCell>
                            {item.needsPrice ? (
                              <Stack direction="row" sx={{ alignItems: 'center' }}>
                                <Checkbox
                                  size="small"
                                  checked={state.price}
                                  onChange={(_, checked) => update(item.productCode, { price: checked })}
                                />
                                <TextField
                                  size="small"
                                  value={state.priceText}
                                  onChange={(event) =>
                                    update(item.productCode, { priceText: event.target.value, price: true })
                                  }
                                  slotProps={{ htmlInput: { inputMode: 'decimal', style: { textAlign: 'right' } } }}
                                  sx={{ width: 110 }}
                                />
                              </Stack>
                            ) : (
                              '-'
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              <FormControlLabel
                control={<Checkbox checked={dismiss} onChange={(_, checked) => setDismiss(checked)} />}
                label="Non chiedere più per le voci non selezionate di questa fattura"
              />
            </Stack>
          ) : null}

          {review.preferredSuppliers.length ? (
            <Stack spacing={0.5}>
              <Typography variant="subtitle2">Fornitore privilegiato: imposta {supplierName}</Typography>
              {review.preferredSuppliers.map((item) => (
                <FormControlLabel
                  key={item.productCode}
                  control={
                    <Checkbox
                      size="small"
                      checked={preferred.includes(item.productCode)}
                      onChange={(_, checked) =>
                        setPreferred((current) =>
                          checked
                            ? [...current, item.productCode]
                            : current.filter((productCode) => productCode !== item.productCode),
                        )
                      }
                    />
                  }
                  label={`${item.productCode} - ${item.description ?? ''} (${item.currentSupplier ? `ora ${item.currentSupplier}` : 'nessun fornitore'})`}
                />
              ))}
            </Stack>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal({ action: 'CLOSE' })} disabled={mutation.isPending}>
          Non ora
        </Button>
        <Button variant="contained" onClick={() => void save()} disabled={mutation.isPending}>
          Conferma
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SupplierInvoicePriceReviewModal;
