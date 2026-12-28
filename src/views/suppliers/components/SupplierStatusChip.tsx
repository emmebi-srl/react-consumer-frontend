import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import { Supplier } from '~/types/aries-proxy/suppliers';

// The supplier status id (stato_fornitore.Id_stato) is itself the Delphi color of the status.
const SupplierStatusChip: React.FC<{ supplier: Pick<Supplier, 'status' | 'statusId'> }> = ({ supplier }) => (
  <DelphiColorChip label={supplier.status ?? supplier.statusId ?? 'N/D'} delphiColor={supplier.statusId} />
);

export default SupplierStatusChip;
