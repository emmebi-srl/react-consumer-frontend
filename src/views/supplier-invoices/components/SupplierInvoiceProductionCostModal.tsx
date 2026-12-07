import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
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
import { useProductionCostTypes } from '~/proxies/aries-proxy/products';
import { useApplySupplierInvoiceProductionCostReview } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoiceProductionCostReviewItem } from '~/types/aries-proxy/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';

interface Props extends Omit<ModalProps, 'closeModal'> {
  year: number;
  id: number;
  products: SupplierInvoiceProductionCostReviewItem[];
  closeModal: (props?: { action: 'CLOSE' } | { action: 'SAVED' }) => void;
}

/**
 * Asked after the save when products of the invoice have no "Costo di produzione": the PDF sent to the accountant
 * groups the costs by it. Only the chosen products are saved; the others are asked again at the next save.
 */
const SupplierInvoiceProductionCostModal = ({ closeModal, year, id, products }: Props) => {
  const snackbar = useSnackbar();
  const mutation = useApplySupplierInvoiceProductionCostReview();
  const { data: typesData, isLoading } = useProductionCostTypes();
  const types = typesData?.productionCostTypes ?? [];
  const [chosen, setChosen] = useState<Record<string, number | ''>>(() =>
    Object.fromEntries(products.map((item) => [item.productCode, ''])),
  );

  const setAll = (value: number | '') =>
    setChosen(Object.fromEntries(products.map((item) => [item.productCode, value])));

  const decisions = products
    .map((item) => ({ productCode: item.productCode, productionCostTypeId: chosen[item.productCode] }))
    .filter((item): item is { productCode: string; productionCostTypeId: number } => item.productionCostTypeId !== '');

  const save = async () => {
    if (!decisions.length) return snackbar.error('Scegli il costo di produzione di almeno un articolo.');
    try {
      await mutation.mutateAsync({ year, id, products: decisions });
      snackbar.success(
        decisions.length === 1
          ? 'Costo di produzione salvato'
          : `Costo di produzione salvato per ${decisions.length} articoli`,
      );
      closeModal({ action: 'SAVED' });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il costo di produzione.'));
    }
  };

  const missing = products.length - decisions.length;

  return (
    <Dialog open fullWidth maxWidth="md" onClose={() => closeModal({ action: 'CLOSE' })}>
      <DialogTitle>Costo di produzione degli articoli</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {products.length === 1
              ? 'Questo articolo della fattura non ha il costo di produzione: impostalo, così il commercialista riceve la fattura con i costi suddivisi.'
              : `${products.length} articoli della fattura non hanno il costo di produzione: impostalo, così il commercialista riceve la fattura con i costi suddivisi.`}
          </Typography>
          {products.length > 1 ? (
            <TextField
              select
              size="small"
              label="Imposta per tutti"
              value=""
              onChange={(event) => setAll(Number(event.target.value))}
              disabled={!types.length}
              sx={{ maxWidth: 280 }}
            >
              {types.map((type) => (
                <MenuItem key={type.id} value={type.id}>
                  {type.name}
                </MenuItem>
              ))}
            </TextField>
          ) : null}
          {!isLoading && !types.length ? (
            <Alert severity="warning">Non ci sono costi di produzione configurati.</Alert>
          ) : null}
          <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Articolo</TableCell>
                  <TableCell sx={{ width: 260 }}>Costo di produzione</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {products.map((item) => (
                  <TableRow key={item.productCode}>
                    <TableCell>
                      <Typography variant="body2">{item.description || item.productCode}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {[item.productCode, item.supplierCode].filter(Boolean).join(' · ')}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <TextField
                        select
                        fullWidth
                        size="small"
                        value={chosen[item.productCode] ?? ''}
                        onChange={(event) =>
                          setChosen((current) => ({ ...current, [item.productCode]: Number(event.target.value) }))
                        }
                        slotProps={{ select: { displayEmpty: true } }}
                      >
                        <MenuItem value="" disabled>
                          <em>Da scegliere</em>
                        </MenuItem>
                        {types.map((type) => (
                          <MenuItem key={type.id} value={type.id}>
                            {type.name}
                          </MenuItem>
                        ))}
                      </TextField>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          {decisions.length && missing ? (
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {missing === 1 ? 'Un articolo resta' : `${missing} articoli restano`} senza costo di produzione: verrà
              chiesto di nuovo al prossimo salvataggio.
            </Typography>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal({ action: 'CLOSE' })} disabled={mutation.isPending}>
          Non ora
        </Button>
        <Button variant="contained" onClick={() => void save()} disabled={mutation.isPending || !decisions.length}>
          Salva
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SupplierInvoiceProductionCostModal;
