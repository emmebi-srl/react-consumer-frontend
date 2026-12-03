import { useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useSetSupplierInvoicePaymentCondition } from '~/proxies/aries-proxy/supplier-invoice-installments';
import { useSupplierInvoiceLookups } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoiceInstallment } from '~/types/aries-proxy/supplier-invoice-installments';
import { getApiErrorMessage } from '~/utils/api-error-utils';

/** Like TFPayments: a temporary condition ("DA DEFINIRE") must be replaced before handling the payments. */
const TemporaryConditionAlert: React.FC<{ installment: SupplierInvoiceInstallment; canEdit: boolean }> = ({
  installment,
  canEdit,
}) => {
  const snackbar = useSnackbar();
  const { data: lookups } = useSupplierInvoiceLookups();
  const mutation = useSetSupplierInvoicePaymentCondition();
  const [conditionId, setConditionId] = useState<number | ''>('');

  const save = async () => {
    if (!conditionId) return;
    try {
      await mutation.mutateAsync({
        year: installment.invoiceYear,
        id: installment.invoiceId,
        paymentConditionId: conditionId,
      });
      snackbar.success('Condizione di pagamento aggiornata');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile cambiare la condizione di pagamento.'));
    }
  };

  return (
    <Alert severity="warning">
      La fattura ha una condizione di pagamento provvisoria ({installment.paymentCondition}): scegline una definitiva
      per gestire i pagamenti.
      {canEdit ? (
        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
          <TextField
            select
            size="small"
            label="Condizione"
            value={conditionId}
            onChange={(event) => setConditionId(Number(event.target.value))}
            sx={{ minWidth: 220 }}
          >
            {(lookups?.paymentConditions ?? [])
              .filter((condition) => condition.id !== installment.paymentConditionId)
              .map((condition) => (
                <MenuItem key={condition.id} value={condition.id}>
                  {condition.name}
                </MenuItem>
              ))}
          </TextField>
          <Button onClick={() => void save()} disabled={!conditionId || mutation.isPending}>
            Applica
          </Button>
        </Stack>
      ) : null}
    </Alert>
  );
};

export default TemporaryConditionAlert;
