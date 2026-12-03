import { Chip } from '@mui/material';
import { SupplierInvoiceInstallment } from '~/types/aries-proxy/supplier-invoice-installments';
import { getInstallmentStatus } from '../installmentHelpers';

const InstallmentStatusChip: React.FC<{ installment: SupplierInvoiceInstallment }> = ({ installment }) => {
  const status = getInstallmentStatus(installment);
  return <Chip size="small" variant="outlined" label={status.label} color={status.color} />;
};

export default InstallmentStatusChip;
