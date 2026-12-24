import { Close } from '@mui/icons-material';
import { Dialog, DialogContent, DialogTitle, IconButton, useMediaQuery, useTheme } from '@mui/material';
import { ModalProps } from '~/modals/Modal';
import { SupplierEInvoiceSource } from '~/types/aries-proxy/supplier-invoices';
import SupplierEInvoicePreview from './SupplierEInvoicePreview';

interface Props extends ModalProps {
  source: SupplierEInvoiceSource;
  title: string;
  /** Always full screen; otherwise only on small screens. */
  fullScreen?: boolean;
  closeModal: (props?: { action: 'CLOSE' }) => void;
}

const SupplierEInvoiceModal = ({ source, title, fullScreen = false, closeModal }: Props) => {
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down('md'));
  const isFullScreen = fullScreen || isSmall;
  const close = () => closeModal({ action: 'CLOSE' });

  return (
    <Dialog open fullWidth maxWidth="lg" fullScreen={isFullScreen} onClose={close}>
      <DialogTitle sx={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between', gap: 1 }}>
        {title}
        <IconButton aria-label="Chiudi" onClick={close} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ display: 'flex', height: isFullScreen ? undefined : '80vh', p: 0 }}>
        <SupplierEInvoicePreview source={source} />
      </DialogContent>
    </Dialog>
  );
};

export default SupplierEInvoiceModal;
