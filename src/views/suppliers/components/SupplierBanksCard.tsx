import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';
import { TableCell } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { dismissSupplierBank } from '~/proxies/aries-proxy/api/suppliers';
import { Supplier, SupplierBank } from '~/types/aries-proxy/suppliers';
import RowIconButton from './RowIconButton';
import SupplierBankModal from './SupplierBankModal';
import SupplierSubTableCard from './SupplierSubTableCard';
import useSupplierRowAction from './useSupplierRowAction';

const SupplierBanksCard: React.FC<{ supplier: Supplier; canEdit: boolean }> = ({ supplier, canEdit }) => {
  const modal = useModal();
  const runAction = useSupplierRowAction();
  const edit = (bank?: SupplierBank) =>
    void modal.showModal({ component: SupplierBankModal, props: { supplierId: supplier.id, bank } });

  return (
    <SupplierSubTableCard
      title="Banche"
      addLabel="Aggiungi banca"
      emptyText="Nessuna banca registrata"
      columns={['Banca', 'Filiale', 'ABI', 'CAB', 'IBAN']}
      items={supplier.banks ?? []}
      getKey={(bank) => `${bank.branchId}|${bank.iban}`}
      canEdit={canEdit}
      onAdd={() => edit()}
      renderCells={(bank) => (
        <>
          <TableCell>{bank.bankName || '—'}</TableCell>
          <TableCell>{bank.branchName || '—'}</TableCell>
          <TableCell>{bank.abi || '—'}</TableCell>
          <TableCell>{bank.cab || '—'}</TableCell>
          <TableCell sx={{ wordBreak: 'break-all' }}>{bank.iban}</TableCell>
        </>
      )}
      renderActions={(bank) => (
        <>
          <RowIconButton title="Modifica" onClick={() => edit(bank)}>
            <Edit fontSize="small" />
          </RowIconButton>
          <RowIconButton
            title="Elimina"
            onClick={() =>
              void runAction({
                title: 'Elimina banca',
                text: `Eliminare la banca con IBAN ${bank.iban}?`,
                successText: 'Banca eliminata',
                request: () => dismissSupplierBank(supplier.id, bank),
              })
            }
          >
            <Delete fontSize="small" />
          </RowIconButton>
        </>
      )}
    />
  );
};

export default SupplierBanksCard;
