import { Add, Refresh } from '@mui/icons-material';
import { Button } from '@mui/material';
import ListTabs, { ALL_TAB_KEY, OPEN_TAB_KEY } from '~/components/Layout/ListTabs';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { AriesModule } from '~/types/aries-proxy/users';
import { NEW_REPORT_GROUP_SELECTION, useActivate, useFilterState, useUpdateFilter } from '../state';

interface Props {
  onRefresh: () => void;
  refreshing: boolean;
}

/** Tutti / Aperti (DA FATTURARE and PRESENTATO, like the dashboard) + page actions. */
const ReportGroupTabs: React.FC<Props> = ({ onRefresh, refreshing }) => {
  const filters = useFilterState();
  const updateFilter = useUpdateFilter();
  const activate = useActivate();
  const { permission } = useModulePermission(AriesModule.ReportGroups);

  return (
    <ListTabs
      tabs={[
        { key: ALL_TAB_KEY, label: 'Tutti' },
        { key: OPEN_TAB_KEY, label: 'Aperti' },
      ]}
      selectedTabKey={filters.open ? OPEN_TAB_KEY : ALL_TAB_KEY}
      onSelect={(tab) => updateFilter('open', tab.key === OPEN_TAB_KEY ? true : undefined)}
      actions={
        <>
          <Button variant="outlined" startIcon={<Refresh />} onClick={onRefresh} disabled={refreshing}>
            Aggiorna
          </Button>
          {permission?.canInsert ? (
            <Button variant="contained" startIcon={<Add />} onClick={() => activate(NEW_REPORT_GROUP_SELECTION)}>
              Nuovo resoconto
            </Button>
          ) : null}
        </>
      }
    />
  );
};

export default ReportGroupTabs;
