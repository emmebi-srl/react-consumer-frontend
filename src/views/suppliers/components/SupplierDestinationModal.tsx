import { Checkbox, FormControlLabel, MenuItem } from '@mui/material';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { ModalProps } from '~/modals/Modal';
import { saveSupplierDestination } from '~/proxies/aries-proxy/api/suppliers';
import { useFrazioniByComune } from '~/proxies/aries-proxy/geo';
import { SupplierDestination } from '~/types/aries-proxy/suppliers';
import ComuneAutocomplete from '~/views/customers/components/ComuneAutocomplete';
import { toOptionalNumber } from '../form/supplierFormValues';
import DialogTextField from './DialogTextField';
import SupplierEditDialog from './SupplierEditDialog';

interface Props extends ModalProps {
  supplierId: number;
  /** Without it creates. */
  destination?: SupplierDestination;
}

interface FormValues {
  description: string;
  comuneId: number | '';
  frazioneId: number | '';
  street: string;
  houseNumber: number | '';
  other: string;
  province: string;
  staircase: number | '';
  floor: number | '';
  interior: number | '';
  note: string;
  isActive: boolean;
}

const SupplierDestinationModal = ({ supplierId, destination, closeModal }: Props) => {
  const { control, handleSubmit, setValue } = useForm<FormValues>({
    defaultValues: {
      description: destination?.description ?? '',
      comuneId: destination?.comuneId || '',
      frazioneId: destination?.frazioneId || '',
      street: destination?.street ?? '',
      houseNumber: destination?.houseNumber ?? '',
      other: destination?.other ?? '',
      province: destination?.province ?? '',
      staircase: destination?.staircase ?? '',
      floor: destination?.floor ?? '',
      interior: destination?.interior ?? '',
      note: destination?.note ?? '',
      isActive: destination?.isActive ?? true,
    },
  });
  const comuneId = useWatch({ control, name: 'comuneId' });
  const { data: frazioniData } = useFrazioniByComune(comuneId === '' ? null : comuneId);
  const frazioni = frazioniData?.frazioni ?? [];

  return (
    <SupplierEditDialog
      title={destination ? 'Modifica destinazione' : 'Nuova destinazione'}
      successText={destination ? 'Destinazione aggiornata' : 'Destinazione aggiunta'}
      onClose={() => closeModal()}
      onSubmit={(save) =>
        handleSubmit((values) =>
          save(() =>
            saveSupplierDestination(supplierId, destination?.destinationId, {
              ...values,
              comuneId: toOptionalNumber(values.comuneId),
              frazioneId: toOptionalNumber(values.frazioneId),
              houseNumber: toOptionalNumber(values.houseNumber),
              staircase: toOptionalNumber(values.staircase),
              floor: toOptionalNumber(values.floor),
              interior: toOptionalNumber(values.interior),
            }),
          ),
        )
      }
    >
      <DialogTextField
        control={control}
        name="description"
        label="Descrizione"
        width={400}
        maxLength={50}
        required="La descrizione è obbligatoria"
      />
      <Controller
        name="comuneId"
        control={control}
        render={({ field }) => (
          <ComuneAutocomplete
            value={field.value}
            initialComune={
              destination?.comuneId
                ? {
                    id: destination.comuneId,
                    name: destination.municipality ?? '',
                    province: destination.province ?? '',
                  }
                : null
            }
            onChange={(comune) => {
              field.onChange(comune?.id ?? '');
              setValue('frazioneId', '');
              if (comune?.province) setValue('province', comune.province);
            }}
            sx={{ minWidth: 240, flex: '1 1 240px' }}
          />
        )}
      />
      {frazioni.length > 0 && (
        <DialogTextField control={control} name="frazioneId" label="Frazione" numeric>
          <MenuItem value="">Nessuna</MenuItem>
          {frazioni.map((frazione) => (
            <MenuItem key={frazione.id} value={frazione.id}>
              {frazione.name}
            </MenuItem>
          ))}
        </DialogTextField>
      )}
      <DialogTextField control={control} name="street" label="Indirizzo" width={260} maxLength={50} />
      <DialogTextField control={control} name="houseNumber" label="Civico" width={90} numeric />
      <DialogTextField control={control} name="other" label="Altro" width={90} maxLength={10} />
      <DialogTextField control={control} name="province" label="Provincia" width={90} maxLength={5} />
      <DialogTextField control={control} name="staircase" label="Scala" width={80} numeric />
      <DialogTextField control={control} name="floor" label="Piano" width={80} numeric />
      <DialogTextField control={control} name="interior" label="Interno" width={80} numeric />
      <DialogTextField control={control} name="note" label="Note" width={400} rows={2} />
      <Controller
        name="isActive"
        control={control}
        render={({ field }) => (
          <FormControlLabel
            disabled={destination?.isMain}
            control={<Checkbox checked={field.value} onChange={(event) => field.onChange(event.target.checked)} />}
            label="Attiva"
          />
        )}
      />
    </SupplierEditDialog>
  );
};

export default SupplierDestinationModal;
