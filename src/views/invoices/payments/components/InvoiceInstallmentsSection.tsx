import { Alert, Box, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { useInvoiceInstallments } from '~/proxies/aries-proxy/invoice-installments';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { InvoiceInstallment } from '~/types/aries-proxy/invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import CustomerInvoicesStatementButton from '~/views/customers/components/CustomerInvoicesStatementButton';
import { toEuro, toInstallmentId } from '../installmentHelpers';
import InstallmentActions from './InstallmentActions';
import InstallmentStatusChip from './InstallmentStatusChip';
import TemporaryConditionAlert from './TemporaryConditionAlert';

interface Props {
  year: number;
  id: number;
  customerId: number;
  customerName: string;
  /** Blocks the changes, e.g. while the invoice editor has unsaved ones (a payment reloads the invoice). */
  disabledReason?: string;
}

const getSummary = (installment: InvoiceInstallment) =>
  [
    installment.prepaymentsAmount
      ? `Acconti ${toEuro(installment.prepaymentsAmount)}${installment.paidAt ? '' : ` · Residuo ${toEuro(installment.remainingAmount)}`}`
      : '',
    installment.paymentType ?? '',
    installment.remindersCount ? `${installment.remindersCount} solleciti` : '',
    installment.communicationsCount ? `${installment.communicationsCount} comunicazioni` : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** "Pagamenti" of an invoice (aside and editor): its installments with the actions, and the customer statement. */
const InvoiceInstallmentsSection: React.FC<Props> = ({ year, id, customerId, customerName, disabledReason }) => {
  const { permission } = useModulePermission(AriesModule.Invoices);
  const query = useInvoiceInstallments({ invoiceYear: year, invoiceId: id });
  const installments = [...(query.data ?? [])].sort((a, b) => a.dueDate - b.dueDate);
  const remaining = installments.reduce((total, installment) => total + installment.remainingAmount, 0);
  const temporary = installments.find((installment) => installment.isTemporaryCondition);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="subtitle2">Pagamenti</Typography>
          {installments.length ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {remaining ? `Da incassare ${toEuro(remaining)}` : 'Saldata'}
            </Typography>
          ) : null}
        </Box>
        <CustomerInvoicesStatementButton customerId={customerId} companyName={customerName} />
      </Stack>
      {query.isLoading ? <CircularProgress size={20} /> : null}
      {query.isError ? <Alert severity="error">Non sono riuscito a caricare i pagamenti.</Alert> : null}
      {query.isSuccess && !installments.length ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Nessuna rata: la condizione di pagamento non ha scadenze.
        </Typography>
      ) : null}
      {disabledReason ? <Alert severity="info">{disabledReason}</Alert> : null}
      {temporary ? (
        <TemporaryConditionAlert installment={temporary} canEdit={!!permission?.canEdit && !disabledReason} />
      ) : null}
      <Stack divider={<Divider flexItem />} spacing={1}>
        {installments.map((installment) => (
          <Stack key={toInstallmentId(installment)} spacing={0.5}>
            <Stack
              direction="row"
              useFlexGap
              sx={{ gap: 1, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Typography variant="body2">Scadenza {getStringDateByUnixtimestamp(installment.dueDate)}</Typography>
              <InstallmentStatusChip installment={installment} />
              <Typography variant="subtitle2">{toEuro(installment.amount)}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {getSummary(installment)}
            </Typography>
            <InstallmentActions installment={installment} showDetail disabled={!!disabledReason} />
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
};

export default InvoiceInstallmentsSection;
