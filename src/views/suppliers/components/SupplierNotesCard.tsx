import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';
import { TableCell } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { deleteSupplierNote } from '~/proxies/aries-proxy/api/suppliers';
import { Supplier, SupplierNote } from '~/types/aries-proxy/suppliers';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import RowIconButton from './RowIconButton';
import SupplierNoteModal from './SupplierNoteModal';
import SupplierSubTableCard from './SupplierSubTableCard';
import useSupplierRowAction from './useSupplierRowAction';

const SupplierNotesCard: React.FC<{ supplier: Supplier; canEdit: boolean }> = ({ supplier, canEdit }) => {
  const modal = useModal();
  const runAction = useSupplierRowAction();
  const edit = (note?: SupplierNote) =>
    void modal.showModal({ component: SupplierNoteModal, props: { supplierId: supplier.id, note } });

  return (
    <SupplierSubTableCard
      title="Note"
      addLabel="Aggiungi nota"
      emptyText="Nessuna nota registrata"
      columns={['Titolo', 'Testo', 'Aggiornata il']}
      items={supplier.notes ?? []}
      getKey={(note) => note.noteId}
      canEdit={canEdit}
      onAdd={() => edit()}
      renderCells={(note) => (
        <>
          <TableCell>{note.title}</TableCell>
          <TableCell sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{note.text}</TableCell>
          <TableCell>{note.updatedAt ? getStringDateByUnixtimestamp(note.updatedAt) : '—'}</TableCell>
        </>
      )}
      renderActions={(note) => (
        <>
          <RowIconButton title="Modifica" onClick={() => edit(note)}>
            <Edit fontSize="small" />
          </RowIconButton>
          <RowIconButton
            title="Elimina"
            onClick={() =>
              void runAction({
                title: 'Elimina nota',
                text: `Eliminare la nota "${note.title}"?`,
                successText: 'Nota eliminata',
                request: () => deleteSupplierNote(supplier.id, note.noteId),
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

export default SupplierNotesCard;
