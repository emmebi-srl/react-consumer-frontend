import { Checkbox, FormControlLabel, MenuItem } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { ModalProps } from '~/modals/Modal';
import { saveSupplierContact } from '~/proxies/aries-proxy/api/suppliers';
import { useSupplierLookups } from '~/proxies/aries-proxy/suppliers';
import { SupplierContact, SupplierContactSaveRequest } from '~/types/aries-proxy/suppliers';
import { toOptionalNumber } from '../form/supplierFormValues';
import DialogTextField from './DialogTextField';
import SupplierEditDialog from './SupplierEditDialog';

interface Props extends ModalProps {
  supplierId: number;
  /** Without it creates. */
  contact?: SupplierContact;
}

/** Every field is filled, texts with '' when missing. */
type FormValues = Required<Record<Exclude<keyof SupplierContactSaveRequest, 'figureId' | 'isBilling'>, string>> & {
  figureId: number | '';
  isBilling: boolean;
};

const SupplierContactModal = ({ supplierId, contact, closeModal }: Props) => {
  const { data: lookups } = useSupplierLookups();
  const { control, handleSubmit } = useForm<FormValues>({
    defaultValues: {
      title: contact?.title ?? '',
      name: contact?.name ?? '',
      figureId: contact?.figureId ?? '',
      phone: contact?.phone ?? '',
      mobilePhone: contact?.mobilePhone ?? '',
      fax: contact?.fax ?? '',
      switchboard: contact?.switchboard ?? '',
      email: contact?.email ?? '',
      pecEmail: contact?.pecEmail ?? '',
      skype: contact?.skype ?? '',
      website: contact?.website ?? '',
      siteUsername: contact?.siteUsername ?? '',
      sitePassword: contact?.sitePassword ?? '',
      externalReference: contact?.externalReference ?? '',
      note: contact?.note ?? '',
      isBilling: contact?.isBilling ?? false,
    },
  });

  return (
    <SupplierEditDialog
      title={contact ? 'Modifica contatto' : 'Nuovo contatto'}
      successText={contact ? 'Contatto aggiornato' : 'Contatto aggiunto'}
      onClose={() => closeModal()}
      onSubmit={(save) =>
        handleSubmit((values) =>
          save(() =>
            saveSupplierContact(supplierId, contact?.contactId, {
              ...values,
              figureId: toOptionalNumber(values.figureId),
            }),
          ),
        )
      }
    >
      <DialogTextField control={control} name="title" label="Titolo" width={110} maxLength={20} />
      <DialogTextField
        control={control}
        name="name"
        label="Nome"
        width={260}
        maxLength={50}
        required="Il nome è obbligatorio"
      />
      <DialogTextField
        control={control}
        name="figureId"
        label="Figura"
        width={400}
        numeric
        required="La figura è obbligatoria"
      >
        {(lookups?.figures ?? []).map((figure) => (
          <MenuItem key={figure.id} value={figure.id}>
            {figure.name}
          </MenuItem>
        ))}
      </DialogTextField>
      <DialogTextField control={control} name="phone" label="Telefono" maxLength={15} />
      <DialogTextField control={control} name="mobilePhone" label="Cellulare" maxLength={15} />
      <DialogTextField control={control} name="fax" label="Fax" maxLength={15} />
      <DialogTextField control={control} name="switchboard" label="Centralino" maxLength={15} />
      <DialogTextField control={control} name="email" label="Email" maxLength={200} />
      <DialogTextField control={control} name="pecEmail" label="PEC" maxLength={200} />
      <DialogTextField control={control} name="skype" label="Skype" maxLength={100} />
      <DialogTextField control={control} name="externalReference" label="Riferimento esterno" maxLength={45} />
      <DialogTextField control={control} name="website" label="Sito web" width={400} maxLength={100} />
      <DialogTextField control={control} name="siteUsername" label="Utente sito" maxLength={45} />
      <DialogTextField control={control} name="sitePassword" label="Password sito" maxLength={45} />
      <DialogTextField control={control} name="note" label="Note" width={400} rows={2} />
      <Controller
        name="isBilling"
        control={control}
        render={({ field }) => (
          <FormControlLabel
            control={<Checkbox checked={field.value} onChange={(event) => field.onChange(event.target.checked)} />}
            label="Contatto per la fatturazione"
          />
        )}
      />
    </SupplierEditDialog>
  );
};

export default SupplierContactModal;
