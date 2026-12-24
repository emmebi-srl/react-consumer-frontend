import { useMemo, useState } from 'react';
import {
  Autocomplete,
  Box,
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  FormControlLabel,
  MenuItem,
  TextField,
} from '@mui/material';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import { useModal } from '~/modals/Modal';
import { useSupplierInvoiceLookups } from '~/proxies/aries-proxy/supplier-invoices';
import { useSuppliersSearch } from '~/proxies/aries-proxy/suppliers';
import { Supplier } from '~/types/aries-proxy/suppliers';
import { isTextRow, SupplierInvoiceFormValues } from '../supplierInvoiceFormValues';

interface Option {
  id: number;
  name?: string | null;
}

type SelectName = 'typeId' | 'causalId' | 'paymentConditionId' | 'btiVat';

/** Supplier, numbers, date, type, payment and notes, like the top of TFSupplierInvoiceEditor. */
const SupplierInvoiceHeaderCard: React.FC<{ isNew: boolean }> = ({ isNew }) => {
  const { control, setValue, getValues } = useFormContext<SupplierInvoiceFormValues>();
  const modal = useModal();
  const supplier = useWatch({ control, name: 'supplier' });
  const btiVat = useWatch({ control, name: 'btiVat' });
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText, 300);
  const suppliersQuery = useSuppliersSearch(search);
  const { data: lookups } = useSupplierInvoiceLookups();
  const vatTypes = useMemo(
    () => (lookups?.vatTypes ?? []).filter((vat) => vat.inUse || vat.isDefault || vat.id === btiVat),
    [lookups, btiVat],
  );

  /** ReloadBySupplier: payment condition, VAT and activity of the supplier. */
  const applySupplier = async (value: Supplier | null) => {
    // The DDTs belong to the supplier: those imported for another one can't stay.
    if (getValues('documents').length && value?.id !== getValues('supplier')?.id) {
      await modal.showModal({
        component: ConfirmationModal,
        props: {
          title: 'Cambia fornitore',
          text: 'La fattura ha dei DDT collegati: rimuovili prima di cambiare fornitore.',
        },
      });
      return;
    }
    setValue('supplier', value ? { id: value.id, name: value.companyName ?? `#${value.id}` } : null, {
      shouldDirty: true,
    });
    if (!value) return;
    if (value.paymentConditionId) setValue('paymentConditionId', value.paymentConditionId, { shouldDirty: true });
    if (isNew && value.vatId && lookups?.vatTypes.some((vat) => vat.id === value.vatId))
      setValue('btiVat', value.vatId, { shouldDirty: true });
    if (value.activity) setValue('activityName', value.activity, { shouldDirty: true });
  };

  const changeVat = async (id: number | '') => {
    setValue('btiVat', id, { shouldDirty: true });
    const vat = lookups?.vatTypes.find((item) => item.id === id);
    const rows = getValues('rows');
    if (!vat || !rows.some((row) => !isTextRow(row))) return;
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: { title: 'Cambia IVA', text: `Applicare l'IVA ${vat.name ?? `${vat.rate}%`} a tutte le righe?` },
    });
    if (answer.action === 'YES')
      setValue(
        'rows',
        rows.map((row) => (isTextRow(row) ? row : { ...row, vatRate: Math.round(vat.rate) })),
        { shouldDirty: true },
      );
  };

  const select = (
    name: SelectName,
    label: string,
    options: Option[],
    onSelect?: (value: number | '') => void | Promise<void>,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          select
          size="small"
          label={label}
          error={field.value === ''}
          onChange={(event) => {
            const value = event.target.value === '' ? '' : Number(event.target.value);
            if (onSelect) void onSelect(value);
            else field.onChange(value);
          }}
        >
          {options.map((option) => (
            <MenuItem key={option.id} value={option.id}>
              {option.name ?? option.id}
            </MenuItem>
          ))}
        </TextField>
      )}
    />
  );

  const text = (
    name: 'supplierInvoiceCode' | 'year' | 'invoiceNumber' | 'internalNote',
    label: string,
    helperText?: string,
    maxLength?: number,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          size="small"
          label={label}
          helperText={helperText}
          slotProps={{ htmlInput: { maxLength } }}
        />
      )}
    />
  );

  return (
    <Card variant="outlined">
      <CardHeader title="Intestazione" slotProps={{ title: { variant: 'subtitle1' } }} />
      <CardContent sx={{ pt: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: '1fr',
            // On the width of the form, not of the window: the electronic invoice can be next to it.
            '@container (min-width: 500px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
            '@container (min-width: 900px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
            alignItems: 'start',
          }}
        >
          <Autocomplete<Pick<Supplier, 'id' | 'companyName'>>
            value={supplier ? { id: supplier.id, companyName: supplier.name } : null}
            options={suppliersQuery.data ?? []}
            loading={suppliersQuery.isFetching}
            filterOptions={(items) => items}
            getOptionKey={(option) => option.id}
            getOptionLabel={(option) => option.companyName ?? `#${option.id}`}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            onInputChange={(_, value, reason) => {
              if (reason === 'input') setSearchText(value);
            }}
            onChange={(_, value) => void applySupplier(value as Supplier | null)}
            sx={{ '@container (min-width: 500px)': { gridColumn: 'span 2' } }}
            renderInput={(params) => <TextField {...params} size="small" label="Fornitore" error={!supplier} />}
          />
          {text('supplierInvoiceCode', 'N. fattura fornitore', undefined, 45)}
          <Controller
            name="invoiceDate"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                size="small"
                type="date"
                label="Data fattura"
                slotProps={{ inputLabel: { shrink: true } }}
                onChange={(event) => {
                  field.onChange(event);
                  if (isNew && event.target.value) setValue('year', event.target.value.slice(0, 4));
                }}
              />
            )}
          />
          {text('invoiceNumber', 'Protocollo', isNew ? 'Vuoto = automatico' : undefined)}
          {text('year', 'Anno protocollo')}
          {select('typeId', 'Tipo', lookups?.types ?? [], (value) => {
            setValue('typeId', value, { shouldDirty: true });
            const type = lookups?.types.find((item) => item.id === value);
            if (type) setValue('shouldMoveDepot', type.shouldMoveDepot, { shouldDirty: true });
          })}
          {select('causalId', 'Causale', lookups?.causals ?? [])}
          {select('paymentConditionId', 'Condizione di pagamento', lookups?.paymentConditions ?? [])}
          {select('btiVat', 'IVA', vatTypes, changeVat)}
          <Controller
            name="activityName"
            control={control}
            render={({ field }) => (
              <Autocomplete
                freeSolo
                options={(lookups?.activities ?? []).map((activity) => activity.name ?? '').filter(Boolean)}
                inputValue={field.value}
                onInputChange={(_, value) => {
                  if (value !== field.value) field.onChange(value);
                }}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Tipo attività" helperText="Se nuova viene creata" />
                )}
              />
            )}
          />
          <Controller
            name="vehicleIds"
            control={control}
            render={({ field }) => (
              <Autocomplete
                multiple
                options={lookups?.vehicles ?? []}
                value={(lookups?.vehicles ?? []).filter((vehicle) => field.value.includes(vehicle.id))}
                getOptionKey={(option) => option.id}
                getOptionLabel={(option) => option.plate ?? String(option.id)}
                renderOption={(props, option) => (
                  <li {...props} key={option.id}>
                    {[option.plate, option.name].filter(Boolean).join(' - ')}
                  </li>
                )}
                onChange={(_, value) => field.onChange(value.map((vehicle) => vehicle.id))}
                renderInput={(params) => <TextField {...params} size="small" label="Automezzi" />}
              />
            )}
          />
          {text('internalNote', 'Note interne', undefined, 100)}
          <Controller
            name="annotations"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                size="small"
                label="Annotazioni"
                multiline
                maxRows={6}
                sx={{ '@container (min-width: 500px)': { gridColumn: 'span 2' } }}
              />
            )}
          />
          <Controller
            name="shouldMoveDepot"
            control={control}
            render={({ field }) => (
              <FormControlLabel
                control={<Checkbox checked={field.value} onChange={(_, checked) => field.onChange(checked)} />}
                label="Movimenta magazzino"
              />
            )}
          />
        </Box>
      </CardContent>
    </Card>
  );
};

export default SupplierInvoiceHeaderCard;
