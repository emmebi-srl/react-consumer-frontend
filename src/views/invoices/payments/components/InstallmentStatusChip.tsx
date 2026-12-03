import { Chip } from '@mui/material';
import { InvoiceInstallment } from '~/types/aries-proxy/invoice-installments';
import { getInstallmentStatus } from '../installmentHelpers';

const InstallmentStatusChip: React.FC<{ installment: InvoiceInstallment }> = ({ installment }) => {
  const status = getInstallmentStatus(installment);
  return <Chip size="small" variant="outlined" label={status.label} color={status.color} />;
};

export default InstallmentStatusChip;
