import { useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { useDebounce } from 'use-debounce';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps } from '~/modals/Modal';
import { createSupplierForInvoice } from '~/proxies/aries-proxy/api/supplier-invoices';
import { useSupplierInvoiceLookups } from '~/proxies/aries-proxy/supplier-invoices';
import { useSuppliersSearch } from '~/proxies/aries-proxy/suppliers';
import { SupplierInvoiceNewSupplier } from '~/types/aries-proxy/supplier-invoices';
import { Supplier } from '~/types/aries-proxy/suppliers';
import { getApiErrorMessage } from '~/utils/api-error-utils';

interface Props extends Omit<ModalProps, 'closeModal'> {
  supplier: SupplierInvoiceNewSupplier;
  closeModal: (props?: { action: 'CLOSE' } | { action: 'SELECTED'; supplierId: number }) => void;
}

const FIELDS: { name: Exclude<keyof SupplierInvoiceNewSupplier, 'paymentConditionId'>; label: string }[] = [
  { name: 'companyName', label: 'Ragione sociale' },
  { name: 'vatNumber', label: 'Partita IVA' },
  { name: 'fiscalCode', label: 'Codice fiscale' },
  { name: 'address', label: 'Indirizzo' },
  { name: 'streetNumber', label: 'N. civico' },
  { name: 'postalCode', label: 'CAP' },
  { name: 'city', label: 'Comune' },
];

/** The supplier of the e-invoice is not in Aries: create it with the data of the file, or pick an existing one. */
const NewSupplierModal = ({ closeModal, supplier }: Props) => {
  const snackbar = useSnackbar();
  const { data: lookups } = useSupplierInvoiceLookups();
  const [values, setValues] = useState(supplier);
  const [saving, setSaving] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText, 300);
  const suppliersQuery = useSuppliersSearch(search);

  const create = async () => {
    setSaving(true);
    try {
      const { id } = (await createSupplierForInvoice(values)).data;
      snackbar.success('Fornitore creato');
      closeModal({ action: 'SELECTED', supplierId: id });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare il fornitore.'));
      setSaving(false);
    }
  };

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : () => closeModal({ action: 'CLOSE' })}>
      <DialogTitle>Fornitore non trovato</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Alert severity="info">Il fornitore della fattura elettronica non è in Aries: sceglilo oppure crealo.</Alert>
          <Autocomplete<Supplier>
            value={null}
            options={suppliersQuery.data ?? []}
            loading={suppliersQuery.isFetching}
            filterOptions={(items) => items}
            getOptionKey={(option) => option.id}
            getOptionLabel={(option) => option.companyName ?? `#${option.id}`}
            onInputChange={(_, value, reason) => {
              if (reason === 'input') setSearchText(value);
            }}
            onChange={(_, value) => {
              if (value) closeModal({ action: 'SELECTED', supplierId: value.id });
            }}
            renderInput={(params) => <TextField {...params} size="small" label="Usa un fornitore esistente" />}
          />
          <Divider>oppure</Divider>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {FIELDS.map((field) => (
              <TextField
                key={field.name}
                size="small"
                label={field.label}
                value={values[field.name] ?? ''}
                onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}
                sx={field.name === 'companyName' ? { gridColumn: '1 / -1' } : undefined}
              />
            ))}
            <TextField
              select
              size="small"
              label="Condizione di pagamento"
              value={values.paymentConditionId ?? ''}
              onChange={(event) => setValues({ ...values, paymentConditionId: Number(event.target.value) || null })}
            >
              <MenuItem value="">-</MenuItem>
              {(lookups?.paymentConditions ?? []).map((condition) => (
                <MenuItem key={condition.id} value={condition.id}>
                  {condition.name}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => closeModal({ action: 'CLOSE' })} disabled={saving}>
          Annulla
        </Button>
        <Button variant="contained" disabled={saving || !values.companyName?.trim()} onClick={() => void create()}>
          Crea fornitore
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default NewSupplierModal;
