import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';
import { Link, TableCell } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { deleteSupplierContact } from '~/proxies/aries-proxy/api/suppliers';
import { Supplier, SupplierContact } from '~/types/aries-proxy/suppliers';
import RowIconButton from './RowIconButton';
import SupplierContactModal from './SupplierContactModal';
import SupplierSubTableCard from './SupplierSubTableCard';
import useSupplierRowAction from './useSupplierRowAction';

const SupplierContactsCard: React.FC<{ supplier: Supplier; canEdit: boolean }> = ({ supplier, canEdit }) => {
  const modal = useModal();
  const runAction = useSupplierRowAction();
  const edit = (contact?: SupplierContact) =>
    void modal.showModal({ component: SupplierContactModal, props: { supplierId: supplier.id, contact } });

  return (
    <SupplierSubTableCard
      title="Contatti / Riferimenti"
      addLabel="Aggiungi contatto"
      emptyText="Nessun contatto registrato"
      columns={['Nome', 'Figura', 'Telefono', 'Cellulare', 'Email']}
      // The main one is in the "Recapiti" fields, like Delphi.
      items={(supplier.contacts ?? []).filter((contact) => !contact.isMain)}
      getKey={(contact) => contact.contactId}
      canEdit={canEdit}
      onAdd={() => edit()}
      renderCells={(contact) => (
        <>
          <TableCell>{[contact.title, contact.name].filter(Boolean).join(' ')}</TableCell>
          <TableCell>{contact.figure || '—'}</TableCell>
          <TableCell>{contact.phone || '—'}</TableCell>
          <TableCell>{contact.mobilePhone || '—'}</TableCell>
          <TableCell sx={{ wordBreak: 'break-word' }}>
            {contact.email ? <Link href={`mailto:${contact.email}`}>{contact.email}</Link> : '—'}
          </TableCell>
        </>
      )}
      renderActions={(contact) => (
        <>
          <RowIconButton title="Modifica" onClick={() => edit(contact)}>
            <Edit fontSize="small" />
          </RowIconButton>
          <RowIconButton
            title="Elimina"
            onClick={() =>
              void runAction({
                title: 'Elimina contatto',
                text: `Eliminare il contatto "${contact.name}"?`,
                successText: 'Contatto eliminato',
                request: () => deleteSupplierContact(supplier.id, contact.contactId),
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

export default SupplierContactsCard;
