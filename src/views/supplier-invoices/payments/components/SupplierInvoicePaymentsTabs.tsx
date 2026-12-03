import { Print, Refresh } from '@mui/icons-material';
import { Button } from '@mui/material';
import ListTabs, { ALL_TAB_KEY } from '~/components/Layout/ListTabs';
import { useModal } from '~/modals/Modal';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { SupplierInvoiceInstallmentState } from '~/types/aries-proxy/supplier-invoice-installments';
import { AriesModule } from '~/types/aries-proxy/users';
import { useFilterState, useUpdateFilter } from '../state';
import SupplierInvoicePaymentsPrintModal from './SupplierInvoicePaymentsPrintModal';

const TABS: { key: SupplierInvoiceInstallmentState | typeof ALL_TAB_KEY; label: string }[] = [
  { key: 'open', label: 'Da pagare' },
  { key: 'overdue', label: 'Scadute' },
  { key: 'unsolved', label: 'Insolute' },
  { key: 'paid', label: 'Pagate' },
  { key: ALL_TAB_KEY, label: 'Tutte' },
];

const SupplierInvoicePaymentsTabs: React.FC<{ onRefresh: () => void; refreshing: boolean }> = ({
  onRefresh,
  refreshing,
}) => {
  const filters = useFilterState();
  const updateFilter = useUpdateFilter();
  const modal = useModal();
  const { permission } = useModulePermission(AriesModule.SupplierInvoices);

  return (
    <ListTabs
      tabs={TABS}
      selectedTabKey={filters.state ?? ALL_TAB_KEY}
      onSelect={(tab) =>
        updateFilter('state', tab.key === ALL_TAB_KEY ? undefined : (tab.key as SupplierInvoiceInstallmentState))
      }
      actions={
        <>
          <Button variant="outlined" startIcon={<Refresh />} onClick={onRefresh} disabled={refreshing}>
            Aggiorna
          </Button>
          {permission?.canPrint ? (
            <Button
              startIcon={<Print />}
              onClick={() => void modal.showModal({ component: SupplierInvoicePaymentsPrintModal, props: {} })}
            >
              Stampa
            </Button>
          ) : null}
        </>
      }
    />
  );
};

export default SupplierInvoicePaymentsTabs;
