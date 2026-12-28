import { ReactNode } from 'react';
import { Autocomplete, Card, CardContent, CardHeader, MenuItem, Stack, TextField } from '@mui/material';
import { Control, Controller, UseFormSetValue, useWatch } from 'react-hook-form';
import { useFrazioniByComune } from '~/proxies/aries-proxy/geo';
import { useSupplierLookups } from '~/proxies/aries-proxy/suppliers';
import { Supplier, SupplierLookup } from '~/types/aries-proxy/suppliers';
import ComuneAutocomplete from '~/views/customers/components/ComuneAutocomplete';
import { getMainDestination } from '../supplierHelpers';
import { SupplierFormFieldName, SupplierFormValues, validateFiscalCode } from './supplierFormValues';

const DIRTY_FIELD_SX = { '& .MuiInputBase-root': { backgroundColor: '#fff9c4' } };

interface Props {
  mode: 'create' | 'edit';
  control: Control<SupplierFormValues>;
  dirtyFields: Partial<Record<SupplierFormFieldName, boolean>>;
  setValue: UseFormSetValue<SupplierFormValues>;
  supplier?: Supplier;
  disabled?: boolean;
}

interface FieldOptions {
  /** Same as the database column: longer texts are refused. */
  maxLength?: number;
  numeric?: boolean;
  required?: string;
  validate?: (value: string) => true | string;
}

type LookupFieldName =
  | 'statusId'
  | 'supplierTypeId'
  | 'relationshipTypeId'
  | 'paymentConditionId'
  | 'vatId'
  | 'activityId'
  | 'constructorCode';

const FormCard: React.FC<{ title: string; children: ReactNode }> = ({ title, children }) => (
  <Card variant="outlined">
    <CardHeader title={title} />
    <CardContent>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2 }}>
        {children}
      </Stack>
    </CardContent>
  </Card>
);

const SupplierFormFields: React.FC<Props> = ({ mode, control, dirtyFields, setValue, supplier, disabled }) => {
  const { data: lookups, isLoading } = useSupplierLookups();
  const comuneId = useWatch({ control, name: 'comuneId' });
  const { data: frazioniData } = useFrazioniByComune(comuneId === '' ? null : comuneId);
  const frazioni = frazioniData?.frazioni ?? [];
  const isCreate = mode === 'create';
  const mainDestination = getMainDestination(supplier);

  // Every field is "changed" on a new supplier, so the highlight only makes sense when editing.
  const fieldSx = (name: SupplierFormFieldName, width: number) => ({
    minWidth: width,
    flex: `1 1 ${width}px`,
    ...(!isCreate && dirtyFields[name] ? DIRTY_FIELD_SX : {}),
  });

  const textField = (
    name: SupplierFormFieldName,
    label: string,
    width: number,
    { maxLength, numeric, required, validate }: FieldOptions = {},
  ) => (
    <Controller
      name={name}
      control={control}
      rules={{
        validate: (value) => {
          if (required && !String(value).trim()) return required;
          return validate?.(String(value)) ?? true;
        },
      }}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          type={numeric ? 'number' : undefined}
          label={label}
          size="small"
          disabled={disabled}
          required={!!required}
          error={!!fieldState.error}
          helperText={fieldState.error?.message}
          sx={fieldSx(name, width)}
          slotProps={{ htmlInput: { maxLength } }}
          onChange={(event) => {
            const { value } = event.target;
            field.onChange(numeric && value !== '' ? Number(value) : value);
          }}
        />
      )}
    />
  );

  const lookupField = (
    name: LookupFieldName,
    label: string,
    width: number,
    options: SupplierLookup<string | number>[] | undefined,
    required?: string,
  ) => (
    <Controller
      name={name}
      control={control}
      rules={{ validate: (value) => !required || value !== '' || required }}
      render={({ field, fieldState }) => {
        // A saved id missing from the list is still shown instead of looking empty.
        const selected =
          field.value === ''
            ? null
            : ((options ?? []).find((option) => option.id === field.value) ??
              (isLoading ? null : { id: field.value, name: `#${field.value}` }));
        return (
          <Autocomplete
            options={options ?? []}
            value={selected}
            loading={isLoading}
            disabled={disabled}
            getOptionLabel={(option) => option.name || `#${option.id}`}
            getOptionKey={(option) => option.id}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onChange={(_event, value) => field.onChange(value?.id ?? '')}
            onBlur={field.onBlur}
            sx={fieldSx(name, width)}
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                label={label}
                required={!!required}
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              />
            )}
          />
        );
      }}
    />
  );

  return (
    <Stack spacing={2}>
      <FormCard title="Dati generali">
        {textField('companyName', 'Ragione sociale', 260, {
          maxLength: 100,
          required: 'La ragione sociale è obbligatoria',
        })}
        {textField('companyName2', 'Ragione sociale 2', 220, { maxLength: 100 })}
        {textField('vatNumber', 'Partita IVA', 180, { maxLength: 17 })}
        {textField('fiscalCode', 'Codice fiscale', 180, {
          maxLength: 16,
          validate: (value) => validateFiscalCode(value, supplier?.fiscalCode ?? ''),
        })}
        {textField('supplierCode', 'Codice fornitore', 150, { maxLength: 45 })}
      </FormCard>

      <FormCard title="Informazioni commerciali">
        {lookupField('statusId', 'Stato', 180, lookups?.statuses, 'Lo stato è obbligatorio')}
        {lookupField('supplierTypeId', 'Tipo fornitore', 180, lookups?.types, 'Il tipo è obbligatorio')}
        {lookupField(
          'relationshipTypeId',
          'Tipo rapporto',
          180,
          lookups?.relationshipTypes,
          'Il tipo rapporto è obbligatorio',
        )}
        {lookupField(
          'paymentConditionId',
          'Condizione pagamento',
          220,
          lookups?.paymentConditions,
          isCreate ? 'La condizione di pagamento è obbligatoria' : undefined,
        )}
        {lookupField('vatId', 'IVA', 180, lookups?.vatTypes)}
        {lookupField('activityId', 'Attività', 180, lookups?.activities)}
        {lookupField('constructorCode', 'Costruttore (marca)', 180, lookups?.brands)}
        {textField('website', 'Sito web', 220, { maxLength: 200 })}
        {textField('siteUsername', 'Utente sito', 180, { maxLength: 60 })}
        {textField('sitePassword', 'Password sito', 180, { maxLength: 20 })}
      </FormCard>

      <FormCard title="Recapiti">
        {textField('phone', 'Telefono', 150, { maxLength: 15 })}
        {textField('mobilePhone', 'Cellulare', 150, { maxLength: 15 })}
        {textField('fax', 'Fax', 150, { maxLength: 15 })}
        {textField('switchboard', 'Centralino', 150, { maxLength: 15 })}
        {textField('email', 'Email', 220, { maxLength: 200 })}
        {textField('pecEmail', 'PEC', 220, { maxLength: 200 })}
        {textField('skype', 'Skype', 150, { maxLength: 100 })}
      </FormCard>

      <FormCard title="Sede principale">
        <Controller
          name="comuneId"
          control={control}
          render={({ field }) =>
            disabled ? (
              <TextField
                size="small"
                label="Comune"
                disabled
                value={mainDestination?.municipality ?? ''}
                sx={fieldSx('comuneId', 220)}
              />
            ) : (
              <ComuneAutocomplete
                value={field.value}
                initialComune={
                  mainDestination?.comuneId
                    ? {
                        id: mainDestination.comuneId,
                        name: mainDestination.municipality ?? '',
                        province: mainDestination.province ?? '',
                      }
                    : null
                }
                onChange={(comune) => {
                  field.onChange(comune?.id ?? '');
                  setValue('frazioneId', '', { shouldDirty: true });
                  if (comune?.province) setValue('province', comune.province, { shouldDirty: true });
                }}
                sx={fieldSx('comuneId', 220)}
              />
            )
          }
        />
        {frazioni.length > 0 && (
          <Controller
            name="frazioneId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                select
                size="small"
                label="Frazione"
                disabled={disabled}
                sx={fieldSx('frazioneId', 150)}
                onChange={(event) => field.onChange(event.target.value === '' ? '' : Number(event.target.value))}
              >
                <MenuItem value="">Nessuna</MenuItem>
                {frazioni.map((frazione) => (
                  <MenuItem key={frazione.id} value={frazione.id}>
                    {frazione.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
        )}
        {textField('street', 'Indirizzo', 240, { maxLength: 50 })}
        {textField('houseNumber', 'Civico', 100, { numeric: true })}
        {textField('other', 'Altro', 110, { maxLength: 10 })}
        {textField('province', 'Provincia', 100, { maxLength: 5 })}
        {textField('staircase', 'Scala', 90, { numeric: true })}
        {textField('floor', 'Piano', 90, { numeric: true })}
        {textField('interior', 'Interno', 90, { numeric: true })}
      </FormCard>
    </Stack>
  );
};

export default SupplierFormFields;
