import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Autocomplete,
  Card,
  CardContent,
  CardHeader,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import useSnackbar from '~/hooks/useSnackbar';
import { useCustomersSearch } from '~/proxies/aries-proxy/customers';
import { useReceivedDdtSender } from '~/proxies/aries-proxy/received-ddts';
import { useSuppliersSearch } from '~/proxies/aries-proxy/suppliers';
import { DdtDestination } from '~/types/aries-proxy/ddts';
import { ReceivedDdtLookups } from '~/types/aries-proxy/received-ddts';
import { formatDestination } from '../../receivedDdtHelpers';
import { isRowOfDocument, ReceivedDdtFormValues, ReceivedDdtPerson } from '../receivedDdtFormValues';
import LookupField from './LookupField';

const isMain = (destination: DdtDestination) => !!(destination.mainDestination || destination.isMain);

interface Props {
  isNew: boolean;
  /** Year of an existing DDT. */
  year?: number;
  lookups: ReceivedDdtLookups;
}

/** Top of the Delphi editor: who sent the DDT, destination, system, payment, number and date. */
const ReceivedDdtHeaderCard: React.FC<Props> = ({ isNew, year, lookups }) => {
  const snackbar = useSnackbar();
  const { control, setValue, getValues } = useFormContext<ReceivedDdtFormValues>();
  const isCustomer = useWatch({ control, name: 'isCustomer' });
  const sender = useWatch({ control, name: 'sender' });
  const documentDate = useWatch({ control, name: 'documentDate' });
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText, 300);
  // Only a sender chosen now proposes its payment condition: a saved DDT keeps what it has.
  const chosenSender = useRef(false);

  const customersQuery = useCustomersSearch({ search: search || undefined, pageSize: 20 });
  const suppliersQuery = useSuppliersSearch(search);
  const options = useMemo<ReceivedDdtPerson[]>(() => {
    if (isCustomer) {
      return (customersQuery.data?.pages.flatMap((page) => page.customers) ?? []).map((customer) => ({
        id: customer.id,
        name: customer.companyName,
      }));
    }
    return (suppliersQuery.data ?? []).map((supplier) => ({
      id: supplier.id,
      name: supplier.companyName ?? `Fornitore ${supplier.id}`,
    }));
  }, [isCustomer, customersQuery.data, suppliersQuery.data]);

  const { data: senderData } = useReceivedDdtSender(isCustomer ? 'customer' : 'supplier', sender?.id);
  const destinations = useMemo(
    () => (isCustomer ? senderData?.customerDestinations : senderData?.supplierDestinations) ?? [],
    [isCustomer, senderData],
  );

  useEffect(() => {
    if (!sender || !senderData) return;
    const current = getValues('destinationId');
    if (!destinations.some((destination) => destination.destinationId === current)) {
      setValue('destinationId', (destinations.find(isMain) ?? destinations.at(0))?.destinationId ?? '');
    }
    if (chosenSender.current) {
      chosenSender.current = false;
      setValue('paymentConditionId', senderData.paymentConditionId || '');
    }
  }, [sender, senderData, destinations, getValues, setValue]);

  const changeSender = (value: ReceivedDdtPerson | null) => {
    chosenSender.current = true;
    setValue('sender', value, { shouldDirty: true });
    setValue('destinationId', '', { shouldDirty: true });
    setValue('systemId', '', { shouldDirty: true });
    // The linked orders and DDTs belong to the old sender.
    const documents = getValues('documents');
    if (documents.length) {
      setValue(
        'rows',
        getValues('rows').filter((row) => !documents.some((document) => isRowOfDocument(row, document))),
        { shouldDirty: true },
      );
      setValue('documents', [], { shouldDirty: true });
      snackbar.info('Tolti i documenti collegati del mittente precedente, con le loro righe.');
    }
  };

  const movesYear = !isNew && !!year && !!documentDate && !documentDate.startsWith(String(year));

  return (
    <Card variant="outlined">
      <CardHeader title="Intestazione" slotProps={{ title: { variant: 'subtitle1' } }} />
      <CardContent>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'flex-start' } }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={isCustomer ? 'customer' : 'supplier'}
              onChange={(_, value: string | null) => {
                if (!value) return;
                setValue('isCustomer', value === 'customer', { shouldDirty: true });
                setSearchText('');
                changeSender(null);
              }}
            >
              <ToggleButton value="supplier">Fornitore</ToggleButton>
              <ToggleButton value="customer">Cliente</ToggleButton>
            </ToggleButtonGroup>
            <Autocomplete
              value={sender}
              options={options}
              getOptionLabel={(option) => option.name}
              getOptionKey={(option) => option.id}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              filterOptions={(items) => items}
              loading={isCustomer ? customersQuery.isFetching : suppliersQuery.isFetching}
              onInputChange={(_, value, reason) => {
                if (reason === 'input') setSearchText(value);
                if (reason === 'clear') setSearchText('');
              }}
              onChange={(_, value) => changeSender(value)}
              sx={{ flexGrow: 1, minWidth: 260 }}
              renderInput={(params) => (
                <TextField {...params} required label={isCustomer ? 'Cliente' : 'Fornitore'} size="small" />
              )}
            />
            <Controller
              name="number"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  size="small"
                  label="Numero DDT"
                  helperText="Quello scritto sul documento"
                  sx={{ width: { md: 200 } }}
                  slotProps={{ htmlInput: { maxLength: 20 } }}
                />
              )}
            />
            <Controller
              name="documentDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  required
                  type="date"
                  size="small"
                  label="Data documento"
                  helperText={movesYear ? `Il DDT passa dal ${year} al ${documentDate.slice(0, 4)}` : undefined}
                  sx={{ width: { md: 170 } }}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              )}
            />
          </Stack>

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <LookupField
              name="destinationId"
              label="Destinazione"
              options={destinations.map((destination) => ({
                id: destination.destinationId ?? 0,
                name: `${formatDestination(destination) || `Destinazione ${destination.destinationId}`}${
                  isMain(destination) ? ' (principale)' : ''
                }`,
              }))}
              disabled={!sender}
              sx={{ flexGrow: 1, minWidth: 260 }}
            />
            {isCustomer ? (
              <LookupField
                name="systemId"
                label="Impianto"
                options={(senderData?.systems ?? []).map((system) => ({
                  id: system.id,
                  name: system.description || `Impianto ${system.id}`,
                }))}
                emptyLabel="Nessun impianto"
                disabled={!sender}
                sx={{ minWidth: 240 }}
              />
            ) : null}
            <LookupField
              name="paymentConditionId"
              label="Condizione di pagamento"
              options={lookups.paymentConditions}
              emptyLabel="Nessuna"
              sx={{ minWidth: 260 }}
            />
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default ReceivedDdtHeaderCard;
