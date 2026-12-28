import Add from '@mui/icons-material/Add';
import { Button } from '@mui/material';
import { Link } from 'react-router-dom';
import ListTabs, { ALL_TAB_KEY } from '~/components/Layout/ListTabs';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { AriesModule } from '~/types/aries-proxy/users';

const SupplierTabs: React.FC = () => {
  const { permission } = useModulePermission(AriesModule.Suppliers);

  return (
    <ListTabs
      tabs={[{ label: 'Tutti', key: ALL_TAB_KEY }]}
      selectedTabKey={ALL_TAB_KEY}
      onSelect={() => {}}
      actions={
        permission?.canInsert ? (
          <Button
            variant="contained"
            color="primary"
            startIcon={<Add />}
            component={Link}
            to={RouteConfig.SupplierNew.buildLink()}
          >
            Nuovo fornitore
          </Button>
        ) : undefined
      }
    />
  );
};

export default SupplierTabs;
