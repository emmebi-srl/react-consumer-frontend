import { Link, TableCell } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import DetailDataCell from '~/components/Table/DetailDataCell';
import LabelWithTooltip from '~/components/Table/LabelWithTooltip';
import { MainLabel } from '~/components/Table/TableLabels';
import { RouteConfig } from '~/routes/routeConfig';
import { Supplier } from '~/types/aries-proxy/suppliers';
import SupplierStatusChip from '../../components/SupplierStatusChip';
import { formatDestinationAddress, getMainDestination } from '../../supplierHelpers';

interface Props {
  supplier: Supplier;
}

const SupplierTableRowContent: React.FC<Props> = ({ supplier }) => {
  const mainDestination = getMainDestination(supplier);

  return (
    <>
      <TableCell align="right">
        <MainLabel>{supplier.id}</MainLabel>
      </TableCell>
      <TableCell sx={{ width: '100%', maxWidth: 0 }}>
        <DetailDataCell sx={{ overflow: 'hidden' }}>
          <Link
            component={RouterLink}
            to={RouteConfig.SupplierDetail.buildLink({ supplierId: String(supplier.id) })}
            color="inherit"
            underline="hover"
            onClick={(event) => event.stopPropagation()}
            onAuxClick={(event) => event.stopPropagation()}
          >
            <LabelWithTooltip variant="secondary" label={supplier.companyName ?? ''} />
          </Link>
        </DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <DetailDataCell>{supplier.fiscalCode}</DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <DetailDataCell>{supplier.vatNumber}</DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <DetailDataCell>{mainDestination?.province || '—'}</DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <DetailDataCell>{mainDestination?.municipality || '—'}</DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <DetailDataCell>{formatDestinationAddress(mainDestination) || '—'}</DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <DetailDataCell>{supplier.supplierType || '—'}</DetailDataCell>
      </TableCell>
      <TableCell align="left">
        <SupplierStatusChip supplier={supplier} />
      </TableCell>
    </>
  );
};

export default SupplierTableRowContent;
