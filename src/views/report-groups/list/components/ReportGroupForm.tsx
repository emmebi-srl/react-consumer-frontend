import { useMemo, useState } from 'react';
import {
  Autocomplete,
  Box,
  Button,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { Save } from '@mui/icons-material';
import { Controller, useForm } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import RichTextField from '~/components/Inputs/RichTextField';
import useSnackbar from '~/hooks/useSnackbar';
import { useCustomersSearch } from '~/proxies/aries-proxy/customers';
import { useCreateReportGroup, useReportGroupLookups, useSaveReportGroup } from '~/proxies/aries-proxy/report-groups';
import { REPORT_GROUP_SENT_METHODS, ReportGroup } from '~/types/aries-proxy/report-groups';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import {
  newReportGroupFormValues,
  parseAmount,
  ReportGroupCustomerOption,
  ReportGroupFormValues,
  toReportGroupFormValues,
  toReportGroupSaveRequest,
} from '../reportGroupFormValues';

interface Props {
  /** Missing for a new report group. */
  reportGroup?: ReportGroup;
  canSave: boolean;
  onCreated?: (reportGroup: ReportGroup) => void;
}

const amountRules = {
  validate: (value: string) => {
    const amount = parseAmount(value);
    if (Number.isNaN(amount)) return 'Importo non valido';
    return amount >= 0 || 'Non può essere negativo';
  },
};

/**
 * Header of the report group, edited in the aside like the top of the Delphi screen. Changing the customer needs
 * no linked reports; the type GHOST too.
 */
const ReportGroupForm: React.FC<Props> = ({ reportGroup, canSave, onCreated }) => {
  const snackbar = useSnackbar();
  const { data: lookups } = useReportGroupLookups();
  const createMutation = useCreateReportGroup();
  const saveMutation = useSaveReportGroup();
  const isNew = !reportGroup;
  const hasReports = (reportGroup?.reportCount ?? 0) > 0;

  const defaultValues = useMemo(
    () =>
      reportGroup
        ? toReportGroupFormValues(reportGroup)
        : newReportGroupFormValues(lookups?.types.at(0)?.id, lookups?.defaultIncludeExpenses ?? false),
    // The form is created once per selection (the aside is keyed by it): later refetches don't reset it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, errors },
  } = useForm<ReportGroupFormValues>({ defaultValues });

  const [customerText, setCustomerText] = useState('');
  const [customerSearch] = useDebounce(customerText, 300);
  const customersQuery = useCustomersSearch({ search: customerSearch || undefined, pageSize: 20 });
  const customerOptions = useMemo<ReportGroupCustomerOption[]>(
    () =>
      (customersQuery.data?.pages.flatMap((page) => page.customers) ?? []).map((customer) => ({
        id: customer.id,
        name: customer.companyName,
      })),
    [customersQuery.data],
  );

  const disabled = !canSave;
  const saving = createMutation.isPending || saveMutation.isPending;

  const submit = handleSubmit(async (values) => {
    const data = toReportGroupSaveRequest(values, reportGroup);
    try {
      if (reportGroup) {
        const saved = await saveMutation.mutateAsync({ year: reportGroup.year, id: reportGroup.id, data });
        if (saved) reset(toReportGroupFormValues(saved));
        snackbar.success('Resoconto salvato');
      } else {
        const created = await createMutation.mutateAsync(data);
        snackbar.success(created ? `Resoconto ${created.id}/${created.year} creato` : 'Resoconto creato');
        if (created) onCreated?.(created);
      }
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare il resoconto.'));
    }
  });

  return (
    <Box component="form" onSubmit={(event) => void submit(event)} noValidate>
      <Stack spacing={2}>
        <Controller
          name="customer"
          control={control}
          rules={{ required: 'Indicare il cliente' }}
          render={({ field }) => (
            <Autocomplete
              value={field.value}
              options={customerOptions}
              getOptionLabel={(option) => option.name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              filterOptions={(items) => items}
              loading={customersQuery.isFetching}
              disabled={disabled || hasReports}
              onInputChange={(_, value, reason) => {
                if (reason === 'input') setCustomerText(value);
              }}
              onChange={(_, value) => field.onChange(value)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  size="small"
                  label="Cliente"
                  required
                  error={!!errors.customer}
                  helperText={
                    errors.customer?.message ??
                    (hasReports && canSave ? 'Togli i rapporti associati per cambiare il cliente.' : undefined)
                  }
                />
              )}
            />
          )}
        />

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
          <Controller
            name="date"
            control={control}
            rules={{ required: 'Indicare la data' }}
            render={({ field }) => (
              <TextField
                {...field}
                size="small"
                type="date"
                label="Data"
                required
                disabled={disabled}
                error={!!errors.date}
                helperText={errors.date?.message ?? (isNew ? "L'anno della data numera il resoconto." : undefined)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            )}
          />
          <Controller
            name="orderNumber"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                size="small"
                label="Numero ordine"
                disabled={disabled}
                slotProps={{ htmlInput: { maxLength: 50 } }}
              />
            )}
          />
          <Controller
            name="typeId"
            control={control}
            rules={{ required: 'Indicare il tipo' }}
            render={({ field }) => (
              <TextField
                {...field}
                select
                size="small"
                label="Tipo"
                required
                disabled={disabled}
                error={!!errors.typeId}
                helperText={errors.typeId?.message}
              >
                {(lookups?.types ?? []).map((type) => (
                  <MenuItem key={type.id} value={type.id} disabled={type.isGhost && hasReports}>
                    {type.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
          <Controller
            name="statusId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                select
                size="small"
                label="Stato"
                disabled={disabled || isNew}
                helperText={isNew ? 'Un nuovo resoconto è da fatturare.' : undefined}
              >
                {(lookups?.statuses ?? []).map((status) => (
                  <MenuItem key={status.id} value={status.id}>
                    {status.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
          <Controller
            name="sentMethod"
            control={control}
            render={({ field }) => (
              <TextField {...field} select size="small" label="Spedizione" disabled={disabled}>
                {REPORT_GROUP_SENT_METHODS.map((method) => (
                  <MenuItem key={method.id} value={method.id}>
                    {method.label}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />
          <Controller
            name="includeExpenses"
            control={control}
            render={({ field }) => (
              <FormControlLabel
                control={<Switch checked={field.value} onChange={(event) => field.onChange(event.target.checked)} />}
                label="Addebita le spese di viaggio"
                disabled={disabled}
              />
            )}
          />
          <Controller
            name="extraCost"
            control={control}
            rules={amountRules}
            render={({ field }) => (
              <TextField
                {...field}
                size="small"
                label="Costo extra"
                disabled={disabled}
                error={!!errors.extraCost}
                helperText={errors.extraCost?.message}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">€</InputAdornment> } }}
              />
            )}
          />
          <Controller
            name="extraPrice"
            control={control}
            rules={amountRules}
            render={({ field }) => (
              <TextField
                {...field}
                size="small"
                label="Prezzo extra"
                disabled={disabled}
                error={!!errors.extraPrice}
                helperText={errors.extraPrice?.message}
                slotProps={{ input: { endAdornment: <InputAdornment position="end">€</InputAdornment> } }}
              />
            )}
          />
        </Box>

        <Controller
          name="description"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              size="small"
              label="Descrizione"
              disabled={disabled}
              slotProps={{ htmlInput: { maxLength: 150 } }}
            />
          )}
        />
        {/* RTF as in Delphi: bold, italic, underline and size reach the print. */}
        <Controller
          name="notes"
          control={control}
          render={({ field }) => (
            <RichTextField
              label="Note iniziali"
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
              minRows={2}
            />
          )}
        />
        <Controller
          name="endNotes"
          control={control}
          render={({ field }) => (
            <RichTextField
              label="Note finali"
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
              minRows={2}
            />
          )}
        />

        {canSave ? (
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            {!isNew ? (
              <Button variant="text" onClick={() => reset()} disabled={!isDirty || saving}>
                Annulla modifiche
              </Button>
            ) : null}
            <Button
              type="submit"
              variant="contained"
              startIcon={<Save />}
              loading={saving}
              disabled={!isNew && !isDirty}
            >
              {isNew ? 'Crea resoconto' : 'Salva'}
            </Button>
          </Stack>
        ) : null}
      </Stack>
    </Box>
  );
};

export default ReportGroupForm;
