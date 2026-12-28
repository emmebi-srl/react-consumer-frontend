import { useState } from 'react';
import { Autocomplete, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import { ModalProps } from '~/modals/Modal';
import { saveSupplierBank } from '~/proxies/aries-proxy/api/suppliers';
import { useSupplierBankBranches } from '~/proxies/aries-proxy/suppliers';
import { BankBranch } from '~/types/aries-proxy/invoices';
import { SupplierBank } from '~/types/aries-proxy/suppliers';
import DialogTextField from './DialogTextField';
import SupplierEditDialog from './SupplierEditDialog';

interface Props extends ModalProps {
  supplierId: number;
  /** Without it creates. */
  bank?: SupplierBank;
}

const SupplierBankModal = ({ supplierId, bank, closeModal }: Props) => {
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText, 300);
  const branchesQuery = useSupplierBankBranches(search);
  const { control, handleSubmit } = useForm<{ branch: BankBranch | null; iban: string }>({
    defaultValues: {
      branch: bank
        ? {
            id: bank.branchId,
            name: [bank.bankName, bank.branchName].filter(Boolean).join(' - '),
            abi: bank.abi,
            cab: bank.cab,
          }
        : null,
      iban: bank?.iban ?? '',
    },
  });

  return (
    <SupplierEditDialog
      title={bank ? 'Modifica banca' : 'Nuova banca'}
      successText={bank ? 'Banca aggiornata' : 'Banca aggiunta'}
      onClose={() => closeModal()}
      onSubmit={(save) =>
        handleSubmit(({ branch, iban }) =>
          branch ? save(() => saveSupplierBank(supplierId, bank, { branchId: branch.id, iban })) : undefined,
        )
      }
    >
      <Controller
        name="branch"
        control={control}
        rules={{ required: 'La filiale è obbligatoria' }}
        render={({ field, fieldState }) => (
          <Autocomplete
            fullWidth
            options={branchesQuery.data ?? []}
            value={field.value}
            loading={branchesQuery.isFetching}
            filterOptions={(options) => options}
            getOptionLabel={(option) => option.name || `#${option.id}`}
            getOptionKey={(option) => option.id}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            noOptionsText={searchText.length < 2 ? 'Digita almeno 2 lettere' : 'Nessuna filiale trovata'}
            onChange={(_event, value) => field.onChange(value)}
            onInputChange={(_event, text, reason) => {
              if (reason !== 'reset') setSearchText(text);
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                label="Banca / filiale"
                required
                error={!!fieldState.error}
                helperText={
                  fieldState.error?.message ??
                  (field.value ? `ABI ${field.value.abi || '—'} · CAB ${field.value.cab || '—'}` : undefined)
                }
              />
            )}
          />
        )}
      />
      <DialogTextField
        control={control}
        name="iban"
        label="IBAN"
        width={400}
        maxLength={45}
        required="L'IBAN è obbligatorio"
      />
    </SupplierEditDialog>
  );
};

export default SupplierBankModal;
