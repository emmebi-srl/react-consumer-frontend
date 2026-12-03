import { Close } from '@mui/icons-material';
import { Alert, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Stack } from '@mui/material';
import { ModalProps } from '~/modals/Modal';
import { useInvoiceInstallment } from '~/proxies/aries-proxy/invoice-installments';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { InvoiceInstallmentKey } from '~/types/aries-proxy/invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import InstallmentDetail from './InstallmentDetail';

interface Props extends ModalProps {
  installmentKey: InvoiceInstallmentKey;
  readOnly?: boolean;
}

const InstallmentDetailModal = ({ closeModal, installmentKey, readOnly }: Props) => {
  const { permission } = useModulePermission(AriesModule.Invoices);
  const { data, isLoading, isError, error } = useInvoiceInstallment(installmentKey);
  const close = () => closeModal();

  return (
    <Dialog open onClose={close} fullWidth maxWidth="sm">
      <DialogTitle sx={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
        Fattura {installmentKey.invoiceId}/{installmentKey.invoiceYear}
        {data ? `, rata del ${getStringDateByUnixtimestamp(data.installment.dueDate)}` : ''}
        <IconButton onClick={close} size="small" aria-label="Chiudi">
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : null}
        {isError ? (
          <Alert severity="error">{getApiErrorMessage(error, 'Non sono riuscito a caricare la rata.')}</Alert>
        ) : null}
        {data ? <InstallmentDetail detail={data} canEdit={!!permission?.canEdit && !readOnly} /> : null}
      </DialogContent>
    </Dialog>
  );
};

export default InstallmentDetailModal;
