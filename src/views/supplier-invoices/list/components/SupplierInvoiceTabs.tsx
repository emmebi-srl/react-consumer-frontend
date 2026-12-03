import { Add, EventRepeat, MoveToInbox, Refresh, Settings } from '@mui/icons-material';
import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ListTabs, { ALL_TAB_KEY, OPEN_TAB_KEY } from '~/components/Layout/ListTabs';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useSaveSupplierInvoiceSettings, useSupplierInvoiceLookups } from '~/proxies/aries-proxy/supplier-invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { SUPPLIER_INVOICE_PRO_FORMA_STATUS_ID } from '~/types/aries-proxy/supplier-invoices';
import { useFilterState, useUpdateFilter } from '../state';

const PRO_FORMA_TAB_KEY = 'pro-forma';

interface Props {
  onRefresh: () => void;
  refreshing: boolean;
}

/**
 * Tutte / Aperte (`SUPPLIER_INVOICE_OPEN_STATUS_IDS`) / Prefatture + page actions.
 * "Prefatture" is just the pro-forma status, so the "Stato" filter can still pick any other status.
 */
const SupplierInvoiceTabs: React.FC<Props> = ({ onRefresh, refreshing }) => {
  const filters = useFilterState();
  const updateFilter = useUpdateFilter();
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.SupplierInvoices);
  const { data: lookups } = useSupplierInvoiceLookups();
  const settingsMutation = useSaveSupplierInvoiceSettings();

  /** TFSupplierInvoiceSettings has only this option. */
  const changeSettings = async () => {
    const enabled = !!lookups?.warnCollectionCosts;
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Impostazioni',
        text: `L'avviso per l'addebito delle spese di incasso è ${enabled ? 'attivo' : 'disattivato'}. Vuoi ${enabled ? 'disattivarlo' : 'attivarlo'}?`,
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await settingsMutation.mutateAsync(!enabled);
      snackbar.success('Impostazioni salvate');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile salvare le impostazioni.'));
    }
  };

  const selectedTabKey = filters.open
    ? OPEN_TAB_KEY
    : filters.statusId === SUPPLIER_INVOICE_PRO_FORMA_STATUS_ID
      ? PRO_FORMA_TAB_KEY
      : ALL_TAB_KEY;

  return (
    <ListTabs
      tabs={[
        { key: ALL_TAB_KEY, label: 'Tutte' },
        { key: OPEN_TAB_KEY, label: 'Aperte' },
        { key: PRO_FORMA_TAB_KEY, label: 'Prefatture' },
      ]}
      selectedTabKey={selectedTabKey}
      onSelect={(tab) => {
        updateFilter('open', tab.key === OPEN_TAB_KEY ? true : undefined);
        updateFilter('statusId', tab.key === PRO_FORMA_TAB_KEY ? SUPPLIER_INVOICE_PRO_FORMA_STATUS_ID : undefined);
      }}
      actions={
        <>
          <Button variant="outlined" startIcon={<Refresh />} onClick={onRefresh} disabled={refreshing}>
            Aggiorna
          </Button>
          <Button
            variant="outlined"
            startIcon={<EventRepeat />}
            component={RouterLink}
            to={RouteConfig.SupplierInvoicePeriodicConfigurationList.buildLink()}
          >
            Gestisci periodicità
          </Button>
          {permission?.canEdit ? (
            <Button startIcon={<Settings />} onClick={() => void changeSettings()} disabled={!lookups}>
              Impostazioni
            </Button>
          ) : null}
          {permission?.canInsert ? (
            <>
              <Button
                variant="outlined"
                startIcon={<MoveToInbox />}
                component={RouterLink}
                to={RouteConfig.SupplierInvoiceReceived.buildLink()}
              >
                Da importare
              </Button>
              <Button
                variant="contained"
                startIcon={<Add />}
                component={RouterLink}
                to={RouteConfig.SupplierInvoiceNew.buildLink()}
              >
                Nuova fattura
              </Button>
            </>
          ) : null}
        </>
      }
    />
  );
};

export default SupplierInvoiceTabs;
