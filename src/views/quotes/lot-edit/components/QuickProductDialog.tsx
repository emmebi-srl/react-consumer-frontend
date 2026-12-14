import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import {
  useCreateProduct,
  useMeasurementUnits,
  useProductionCostTypes,
  useSaveProductPrices,
} from '~/proxies/aries-proxy/products';
import { Product } from '~/types/aries-proxy/products';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getProductFormValues, toProductSaveRequest } from '~/views/products/form/productFormValues';
import useConfirmDuplicateCodes from '~/views/products/form/useConfirmDuplicateCodes';
import DecimalField from '../../components/DecimalField';
import { isInvalidNumber, parseNumber } from '../lotEditorState';

interface Props {
  /** Adds the product to the lot; resolves false when it could not. */
  onCreated: (product: Product) => Promise<boolean>;
  onClose: () => void;
}

/** articolo.Stato_articolo, as in Delphi TProductStatusEnum. */
const STATUS_ACTIVE = 1;
const STATUS_TEMPORARY = 10;
const DESCRIPTION_MAX_LENGTH = 50;

/**
 * "Articolo veloce" (Delphi TFProductAddDialog from the lot editor): the few fields a quote needs; the product is
 * created in the catalog, temporary unless told otherwise, with its internal price and cost. Mount it to open it.
 */
const QuickProductDialog: React.FC<Props> = ({ onCreated, onClose }) => {
  const snackbar = useSnackbar();
  const unitsQuery = useMeasurementUnits();
  const costTypesQuery = useProductionCostTypes();
  const createProduct = useCreateProduct();
  const savePrices = useSaveProductPrices();
  const confirmDuplicateCodes = useConfirmDuplicateCodes();
  const [description, setDescription] = useState('');
  const [extended, setExtended] = useState('');
  const [supplierCode, setSupplierCode] = useState('');
  const [unit, setUnit] = useState('');
  const [costTypeId, setCostTypeId] = useState<number | ''>('');
  const [price, setPrice] = useState('0');
  const [cost, setCost] = useState('0');
  const [minutes, setMinutes] = useState('0');
  const [temporary, setTemporary] = useState(true);
  const [saving, setSaving] = useState(false);

  const valid =
    description.trim() !== '' && costTypeId !== '' && ![price, cost, minutes].some((value) => isInvalidNumber(value));

  const submit = async () => {
    if (!valid || saving) return;
    const supplierProductCode = supplierCode.trim();
    setSaving(true);
    try {
      if (!(await confirmDuplicateCodes({ barcode: '', supplierProductCode }))) return;
      const result = await createProduct.mutateAsync({
        ...toProductSaveRequest(
          {
            ...getProductFormValues(),
            description: description.trim(),
            extendedDescription: extended.trim(),
            supplierProductCode,
            measurementUnits: unit,
            productionCostTypeId: costTypeId,
            installationTime: Math.round(parseNumber(minutes)),
            status: temporary ? STATUS_TEMPORARY : STATUS_ACTIVE,
          },
          extended.trim() !== '',
        ),
        isKit: false,
      });
      const product = result.products.at(0);
      if (!product) throw new Error('Articolo non creato');
      try {
        await savePrices.mutateAsync({
          productCode: product.productCode,
          data: {
            type: 'internal',
            priceListId: null,
            price: parseNumber(price),
            cost: parseNumber(cost),
            lastPrice: null,
          },
        });
      } catch {
        snackbar.warning(`Articolo ${product.productCode} creato, ma prezzo e costo non sono stati salvati.`);
      }
      // From here the product exists: close anyway, so a second click does not create it twice.
      if (await onCreated(product)) snackbar.success(`Articolo ${product.productCode} creato e inserito nel lotto`);
      onClose();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, "Non è stato possibile creare l'articolo."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose}>
      <DialogTitle>Nuovo articolo veloce</DialogTitle>
      <DialogContent>
        <Box
          sx={{ display: 'grid', gap: 2, pt: 1, gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(6, 1fr)' } }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
            event.preventDefault();
            void submit();
          }}
        >
          <TextField
            autoFocus
            required
            size="small"
            label="Descrizione"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            slotProps={{ htmlInput: { maxLength: DESCRIPTION_MAX_LENGTH } }}
            sx={{ gridColumn: '1 / -1' }}
          />
          <TextField
            size="small"
            multiline
            minRows={2}
            label="Descrizione estesa"
            helperText="Se compilata, è il testo che va nel preventivo"
            value={extended}
            onChange={(event) => setExtended(event.target.value)}
            sx={{ gridColumn: '1 / -1' }}
          />
          <TextField
            size="small"
            label="Codice fornitore"
            value={supplierCode}
            onChange={(event) => setSupplierCode(event.target.value)}
            sx={{ gridColumn: { sm: 'span 2' } }}
          />
          <TextField
            select
            size="small"
            label="U.M."
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            sx={{ gridColumn: { sm: 'span 2' } }}
          >
            <MenuItem value="">
              <em>Nessuna</em>
            </MenuItem>
            {(unitsQuery.data?.measurementUnits ?? []).map((item) => (
              <MenuItem key={item.id} value={item.id}>
                {item.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            required
            size="small"
            label="Tipo costo"
            value={costTypeId}
            onChange={(event) => setCostTypeId(Number(event.target.value))}
            sx={{ gridColumn: { xs: '1 / -1', sm: 'span 2' } }}
          >
            {(costTypesQuery.data?.productionCostTypes ?? []).map((item) => (
              <MenuItem key={item.id} value={item.id}>
                {item.name}
              </MenuItem>
            ))}
          </TextField>
          <DecimalField
            label="Costo"
            suffix="€"
            value={cost}
            onValueChange={setCost}
            sx={{ gridColumn: { sm: 'span 2' } }}
          />
          <DecimalField
            label="Prezzo"
            suffix="€"
            value={price}
            onValueChange={setPrice}
            warning={parseNumber(price) > 0 && parseNumber(price) < parseNumber(cost)}
            sx={{ gridColumn: { sm: 'span 2' } }}
          />
          <DecimalField
            label="Posa"
            suffix="min"
            value={minutes}
            onValueChange={setMinutes}
            sx={{ gridColumn: { sm: 'span 2' } }}
          />
          <FormControlLabel
            control={<Switch checked={temporary} onChange={(event) => setTemporary(event.target.checked)} />}
            label="Articolo temporaneo"
            sx={{ gridColumn: '1 / -1' }}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Annulla
        </Button>
        <Button variant="contained" disabled={!valid || saving} onClick={() => void submit()}>
          {saving ? 'Creazione…' : 'Crea e inserisci'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default QuickProductDialog;
