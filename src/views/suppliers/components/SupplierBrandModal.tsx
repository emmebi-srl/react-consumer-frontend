import { Autocomplete, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { ModalProps } from '~/modals/Modal';
import { saveSupplierBrand } from '~/proxies/aries-proxy/api/suppliers';
import { useSupplierLookups } from '~/proxies/aries-proxy/suppliers';
import { SupplierBrand, SupplierLookup } from '~/types/aries-proxy/suppliers';
import DialogTextField from './DialogTextField';
import SupplierEditDialog from './SupplierEditDialog';

interface Props extends ModalProps {
  supplierId: number;
  /** Without it creates. The brand can't be changed, only its discount. */
  brand?: SupplierBrand;
  /** Already in the list: not offered again. */
  usedBrandIds: string[];
}

const SupplierBrandModal = ({ supplierId, brand, usedBrandIds, closeModal }: Props) => {
  const { data: lookups, isLoading } = useSupplierLookups();
  const { control, handleSubmit } = useForm<{ brand: SupplierLookup<string> | null; discount: number | '' }>({
    defaultValues: {
      brand: brand ? { id: brand.brandId, name: brand.brandName } : null,
      discount: brand?.discount ?? 0,
    },
  });

  return (
    <SupplierEditDialog
      title={brand ? 'Modifica marca trattata' : 'Nuova marca trattata'}
      successText={brand ? 'Marca aggiornata' : 'Marca aggiunta'}
      onClose={() => closeModal()}
      onSubmit={(save) =>
        handleSubmit(({ brand: selected, discount }) =>
          selected
            ? save(() => saveSupplierBrand(supplierId, { brandId: selected.id, discount: discount || 0 }))
            : undefined,
        )
      }
    >
      <Controller
        name="brand"
        control={control}
        rules={{ required: 'La marca è obbligatoria' }}
        render={({ field, fieldState }) => (
          <Autocomplete
            sx={{ minWidth: 260, flex: '1 1 260px' }}
            options={(lookups?.brands ?? []).filter((option) => !usedBrandIds.includes(option.id))}
            value={field.value}
            loading={isLoading}
            disabled={!!brand}
            getOptionLabel={(option) => option.name || option.id}
            getOptionKey={(option) => option.id}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_event, value) => field.onChange(value)}
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                label="Marca"
                required
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              />
            )}
          />
        )}
      />
      <DialogTextField control={control} name="discount" label="Sconto %" width={110} numeric />
    </SupplierEditDialog>
  );
};

export default SupplierBrandModal;
