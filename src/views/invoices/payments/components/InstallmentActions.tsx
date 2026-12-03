import { MouseEvent, useState } from 'react';
import { MoreVert, NotificationsActive, Payments } from '@mui/icons-material';
import { Button, IconButton, Menu, MenuItem, Stack } from '@mui/material';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import InvoicePaymentModal from '~/components/Modals/InvoicePaymentModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useSetInvoiceInstallmentState } from '~/proxies/aries-proxy/invoice-installments';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { InvoiceInstallment, InvoiceInstallmentStateRequest } from '~/types/aries-proxy/invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { toInstallmentKey } from '../installmentHelpers';
import InstallmentDetailModal from './InstallmentDetailModal';
import InvoiceReminderModal from './InvoiceReminderModal';

interface Props {
  installment: InvoiceInstallment;
  /** "Acconti e solleciti" opens a modal; the aside of the payments page already shows them. */
  showDetail?: boolean;
  disabled?: boolean;
}

/** Commands of the payments menu of TFInvoices: pagamento, insoluto, da pagare, sollecito, acconti. */
const InstallmentActions: React.FC<Props> = ({ installment, showDetail, disabled }) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.Invoices);
  const stateMutation = useSetInvoiceInstallmentState();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const isPaid = !!installment.paidAt;
  const canEdit = !!permission?.canEdit && !disabled;
  const canPay = canEdit && !installment.isTemporaryCondition;
  const label = `Fattura ${installment.invoiceId}/${installment.invoiceYear}`;

  const setState = async (data: InvoiceInstallmentStateRequest, message: string) => {
    try {
      await stateMutation.mutateAsync({ key: toInstallmentKey(installment), data });
      snackbar.success(message);
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile aggiornare la rata.'));
    }
  };

  const reopen = async () => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Da pagare',
        text: 'Togliere il pagamento della rata? Vengono tolti anche i suoi movimenti di prima nota.',
      },
    });
    if (answer.action === 'YES') await setState({ reopen: true }, 'La rata è di nuovo da pagare');
  };

  const run = (action: () => unknown) => () => {
    setMenuAnchor(null);
    void action();
  };

  return (
    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
      {canPay ? (
        <Button
          size="small"
          variant={isPaid ? 'text' : 'outlined'}
          startIcon={<Payments />}
          onClick={() =>
            void modal.showModal({
              component: InvoicePaymentModal,
              props: {
                id: installment.invoiceId,
                year: installment.invoiceYear,
                paymentId: installment.paymentId,
                title: label,
                counterpartName: installment.customerName ?? undefined,
              },
            })
          }
        >
          {isPaid ? 'Modifica pagamento' : 'Registra pagamento'}
        </Button>
      ) : null}
      {!isPaid && (canEdit || permission?.canPrint) ? (
        <Button
          size="small"
          startIcon={<NotificationsActive />}
          disabled={disabled}
          onClick={() =>
            void modal.showModal({
              component: InvoiceReminderModal,
              props: {
                customerId: installment.customerId,
                customerName: installment.customerName ?? '',
                initialKey: toInstallmentKey(installment),
              },
            })
          }
        >
          Sollecita
        </Button>
      ) : null}
      {showDetail || canPay ? (
        <IconButton
          size="small"
          aria-label="Altre azioni"
          onClick={(event: MouseEvent<HTMLElement>) => setMenuAnchor(event.currentTarget)}
        >
          <MoreVert fontSize="small" />
        </IconButton>
      ) : null}
      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
        {showDetail ? (
          <MenuItem
            onClick={run(() =>
              modal.showModal({
                component: InstallmentDetailModal,
                props: { installmentKey: toInstallmentKey(installment), readOnly: disabled },
              }),
            )}
          >
            Acconti, comunicazioni e solleciti
          </MenuItem>
        ) : null}
        {canPay && !isPaid ? (
          <MenuItem
            onClick={run(() =>
              setState(
                { unsolved: !installment.unsolved },
                installment.unsolved ? 'La rata non è più insoluta' : 'Rata segnata insoluta',
              ),
            )}
          >
            {installment.unsolved ? 'Togli insoluto' : 'Segna insoluto'}
          </MenuItem>
        ) : null}
        {canPay && isPaid ? <MenuItem onClick={run(reopen)}>Da pagare</MenuItem> : null}
      </Menu>
    </Stack>
  );
};

export default InstallmentActions;
