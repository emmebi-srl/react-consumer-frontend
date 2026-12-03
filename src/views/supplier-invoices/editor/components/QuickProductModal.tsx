import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material';
import { useForm } from 'react-hook-form';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { useCreateProduct, useSaveProductPrices } from '~/proxies/aries-proxy/products';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import ProductFormFields from '~/views/products/form/ProductFormFields';
import { getProductFormValues, ProductFormValues, toProductSaveRequest } from '~/views/products/form/productFormValues';
import useConfirmDuplicateCodes from '~/views/products/form/useConfirmDuplicateCodes';

interface Props extends Omit<ModalProps, 'closeModal'> {
  description: string;
  supplierProductCode: string;
  supplierId: number | null;
  /** Net price of the row: first internal cost, so the price review has something to compare. */
  cost: number | null;
  closeModal: (props?: { action: 'CLOSE' } | { action: 'CREATED'; productCode: string }) => void;
}

const DEFAULT_STATUS_ID = 1;
const DESCRIPTION_MAX_LENGTH = 50;

/** "Aggiungi articolo veloce": the product form filled with the row of the supplier. */
const QuickProductModal = ({ closeModal, description, supplierProductCode, supplierId, cost }: Props) => {
  const snackbar = useSnackbar();
  const createMutation = useCreateProduct();
  const pricesMutation = useSaveProductPrices();
  const confirmDuplicateCodes = useConfirmDuplicateCodes();
  const [saving, setSaving] = useState(false);
  const initial = getProductFormValues();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { dirtyFields },
  } = useForm<ProductFormValues>({
    defaultValues: {
      ...initial,
      status: DEFAULT_STATUS_ID,
      description: description.replace(/\s+/g, ' ').trim().slice(0, DESCRIPTION_MAX_LENGTH),
      extendedDescription: description.length > DESCRIPTION_MAX_LENGTH ? description : '',
      supplierProductCode,
    },
  });

  const submit = handleSubmit(async (values) => {
    if (!(await confirmDuplicateCodes({ barcode: values.barcode, supplierProductCode: values.supplierProductCode })))
      return;
    setSaving(true);
    try {
      const result = await createMutation.mutateAsync({
        ...toProductSaveRequest(values, values.extendedDescription.trim() !== ''),
        supplierId: toProductSaveRequest(values, false).supplierId ?? supplierId,
        productCode: values.productCode.trim() || undefined,
        isKit: values.isKit,
      });
      const productCode = result.products.at(0)?.productCode;
      if (!productCode) throw new Error('missing product');
      if (cost !== null && cost > 0) {
        try {
          await pricesMutation.mutateAsync({
            productCode,
            data: { type: 'internal', priceListId: null, price: null, cost, lastPrice: null },
          });
        } catch {
          snackbar.warning('Articolo creato, ma il costo interno non è stato salvato.');
        }
      }
      snackbar.success(`Articolo ${productCode} creato`);
      closeModal({ action: 'CREATED', productCode });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, "Non è stato possibile creare l'articolo"));
    } finally {
      setSaving(false);
    }
  });

  return (
    <Dialog open fullWidth maxWidth="lg" onClose={saving ? undefined : () => closeModal({ action: 'CLOSE' })}>
      <DialogTitle>Nuovo articolo</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Alert severity="info">Riga della fattura: {description}</Alert>
          <ProductFormFields control={control} dirtyFields={dirtyFields} setValue={setValue} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal({ action: 'CLOSE' })} disabled={saving}>
          Annulla
        </Button>
        <Button variant="contained" disabled={saving} onClick={() => void submit()}>
          Crea articolo
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default QuickProductModal;
