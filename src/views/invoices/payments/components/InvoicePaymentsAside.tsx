import { Alert, Box, Button, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import SplitAside from '~/components/Layout/SplitAside';
import { AsideContentView } from '~/components/Layout/SplitAside/AsideContentView';
import { AsideSummaryView } from '~/components/Layout/SplitAside/AsideSummaryView';
import { useInvoiceInstallment } from '~/proxies/aries-proxy/invoice-installments';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { InvoiceInstallmentKey } from '~/types/aries-proxy/invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import CustomerInvoicesStatementButton from '~/views/customers/components/CustomerInvoicesStatementButton';
import { parseInstallmentId, toEuro } from '../installmentHelpers';
import { useActiveId, useIsSidebarOpen, useResetSelection } from '../state';
import InstallmentActions from './InstallmentActions';
import InstallmentDetail from './InstallmentDetail';
import InstallmentStatusChip from './InstallmentStatusChip';
import TemporaryConditionAlert from './TemporaryConditionAlert';

const AsideContent: React.FC<{ installmentKey: InvoiceInstallmentKey }> = ({ installmentKey }) => {
  const { permission } = useModulePermission(AriesModule.Invoices);
  const { data, isLoading, isError, error } = useInvoiceInstallment(installmentKey);
  const installment = data?.installment;
  const canEdit = !!permission?.canEdit;

  return (
    <>
      <AsideSummaryView
        title={`Fattura ${installmentKey.invoiceId}/${installmentKey.invoiceYear}`}
        subtitle={installment ? (installment.customerName ?? '') : 'Caricamento...'}
      />
      <AsideContentView sx={{ gap: 2.5, overflowY: 'auto' }}>
        {isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 6 }}>
            <CircularProgress />
          </Stack>
        ) : null}
        {isError ? (
          <Alert severity="error">{getApiErrorMessage(error, 'Non sono riuscito a caricare la rata.')}</Alert>
        ) : null}
        {data && installment ? (
          <>
            <InstallmentActions installment={installment} />
            <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
              <Button
                component={RouterLink}
                variant="outlined"
                to={RouteConfig.InvoiceDetail.buildLink({
                  year: String(installment.invoiceYear),
                  invoiceId: String(installment.invoiceId),
                })}
              >
                Apri fattura
              </Button>
              <CustomerInvoicesStatementButton
                customerId={installment.customerId}
                companyName={installment.customerName ?? ''}
              />
            </Stack>
            {installment.isTemporaryCondition ? (
              <TemporaryConditionAlert installment={installment} canEdit={canEdit} />
            ) : null}
            <Box>
              <InstallmentStatusChip installment={installment} />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              {[
                ['Scadenza', getStringDateByUnixtimestamp(installment.dueDate)],
                ['Data fattura', getStringDateByUnixtimestamp(installment.invoiceDate)],
                ['Importo rata', toEuro(installment.amount)],
                ['Totale fattura', toEuro(installment.invoiceTotal)],
                ['Acconti', toEuro(installment.prepaymentsAmount)],
                ['Residuo', toEuro(installment.remainingAmount)],
                ['Condizione', installment.paymentCondition],
                ['Tipo pagamento', installment.paymentType],
                ['Note', installment.notes],
              ].map(([label, value]) => (
                <Box key={label} sx={{ minWidth: 0 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {label}
                  </Typography>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {value || '-'}
                  </Typography>
                </Box>
              ))}
            </Box>
            <Divider />
            <InstallmentDetail detail={data} canEdit={canEdit} />
          </>
        ) : null}
      </AsideContentView>
    </>
  );
};

const InvoicePaymentsAside = () => {
  const activeId = useActiveId();
  const isSidebarOpen = useIsSidebarOpen();
  const reset = useResetSelection();
  const installmentKey = parseInstallmentId(activeId);

  return (
    <SplitAside open={isSidebarOpen} onClose={reset} width={560}>
      {installmentKey ? <AsideContent key={activeId} installmentKey={installmentKey} /> : null}
    </SplitAside>
  );
};

export default InvoicePaymentsAside;
