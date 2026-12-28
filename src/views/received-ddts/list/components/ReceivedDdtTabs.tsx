import { Add, Refresh } from '@mui/icons-material';
import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ListTabs, { ALL_TAB_KEY } from '~/components/Layout/ListTabs';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { AriesModule } from '~/types/aries-proxy/users';
import { useFilterState, useUpdateFilter } from '../state';

const TO_INVOICE_TAB_KEY = 'to_invoice';
const ANOMALOUS_TAB_KEY = 'anomalous';

interface Props {
  onRefresh: () => void;
  refreshing: boolean;
}

/** The colors of the Delphi grid as quick filters + page actions. */
const ReceivedDdtTabs: React.FC<Props> = ({ onRefresh, refreshing }) => {
  const filters = useFilterState();
  const updateFilter = useUpdateFilter();
  const { permission } = useModulePermission(AriesModule.ReceivedDdts);
  const selected = filters.isAnomalous
    ? ANOMALOUS_TAB_KEY
    : filters.status === 'to_invoice'
      ? TO_INVOICE_TAB_KEY
      : ALL_TAB_KEY;

  return (
    <ListTabs
      tabs={[
        { key: ALL_TAB_KEY, label: 'Tutti' },
        { key: TO_INVOICE_TAB_KEY, label: 'Da fatturare' },
        { key: ANOMALOUS_TAB_KEY, label: 'Anomali' },
      ]}
      selectedTabKey={selected}
      onSelect={(tab) => {
        updateFilter('status', tab.key === TO_INVOICE_TAB_KEY ? 'to_invoice' : undefined);
        updateFilter('isAnomalous', tab.key === ANOMALOUS_TAB_KEY ? true : undefined);
      }}
      actions={
        <>
          <Button variant="outlined" startIcon={<Refresh />} onClick={onRefresh} disabled={refreshing}>
            Aggiorna
          </Button>
          {permission?.canInsert ? (
            <Button
              component={RouterLink}
              to={RouteConfig.ReceivedDdtNew.buildLink()}
              variant="contained"
              startIcon={<Add />}
            >
              Nuovo DDT ricevuto
            </Button>
          ) : null}
        </>
      }
    />
  );
};

export default ReceivedDdtTabs;
