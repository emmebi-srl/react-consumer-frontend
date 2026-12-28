import { Autocomplete, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { ModalProps } from '~/modals/Modal';
import { saveSupplierNote } from '~/proxies/aries-proxy/api/suppliers';
import { useSupplierLookups } from '~/proxies/aries-proxy/suppliers';
import { SupplierNote } from '~/types/aries-proxy/suppliers';
import DialogTextField from './DialogTextField';
import SupplierEditDialog from './SupplierEditDialog';

interface Props extends ModalProps {
  supplierId: number;
  /** Without it creates. */
  note?: SupplierNote;
}

const SupplierNoteModal = ({ supplierId, note, closeModal }: Props) => {
  const { data: lookups } = useSupplierLookups();
  const { control, handleSubmit } = useForm({
    defaultValues: { title: note?.title ?? '', text: note?.text ?? '' },
  });

  return (
    <SupplierEditDialog
      title={note ? 'Modifica nota' : 'Nuova nota'}
      successText={note ? 'Nota aggiornata' : 'Nota aggiunta'}
      onClose={() => closeModal()}
      onSubmit={(save) => handleSubmit((values) => save(() => saveSupplierNote(supplierId, note?.noteId, values)))}
    >
      {/* The titles are shared by all the suppliers: pick one or write a new one. */}
      <Controller
        name="title"
        control={control}
        rules={{ validate: (value) => value.trim() !== '' || 'Il titolo è obbligatorio' }}
        render={({ field, fieldState }) => (
          <Autocomplete
            freeSolo
            fullWidth
            options={lookups?.noteTitles ?? []}
            inputValue={field.value}
            onInputChange={(_event, value) => field.onChange(value)}
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                label="Titolo"
                required
                error={!!fieldState.error}
                helperText={fieldState.error?.message ?? 'Massimo 45 caratteri'}
              />
            )}
          />
        )}
      />
      <DialogTextField control={control} name="text" label="Testo" width={400} rows={5} />
    </SupplierEditDialog>
  );
};

export default SupplierNoteModal;
