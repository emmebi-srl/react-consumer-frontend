import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';
import Star from '@mui/icons-material/Star';
import { Chip, TableCell } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { deleteSupplierDestination, setMainSupplierDestination } from '~/proxies/aries-proxy/api/suppliers';
import { Supplier, SupplierDestination } from '~/types/aries-proxy/suppliers';
import { formatDestinationAddress } from '../supplierHelpers';
import RowIconButton from './RowIconButton';
import SupplierDestinationModal from './SupplierDestinationModal';
import SupplierSubTableCard from './SupplierSubTableCard';
import useSupplierRowAction from './useSupplierRowAction';

const StatusChip: React.FC<{ destination: SupplierDestination }> = ({ destination }) => {
  if (destination.isMain) return <Chip size="small" color="primary" label="Principale" />;
  return destination.isActive ? (
    <Chip size="small" color="success" variant="outlined" label="Attiva" />
  ) : (
    <Chip size="small" variant="outlined" label="Non attiva" />
  );
};

const SupplierDestinationsCard: React.FC<{ supplier: Supplier; canEdit: boolean }> = ({ supplier, canEdit }) => {
  const modal = useModal();
  const runAction = useSupplierRowAction();
  const edit = (destination?: SupplierDestination) =>
    void modal.showModal({ component: SupplierDestinationModal, props: { supplierId: supplier.id, destination } });

  return (
    <SupplierSubTableCard
      title="Destinazioni"
      addLabel="Aggiungi destinazione"
      emptyText="Nessuna destinazione registrata"
      columns={['Descrizione', 'Indirizzo', 'Comune', 'Provincia', 'Stato']}
      items={supplier.destinations ?? []}
      getKey={(destination) => destination.destinationId}
      canEdit={canEdit}
      onAdd={() => edit()}
      renderCells={(destination) => (
        <>
          <TableCell>{destination.description}</TableCell>
          <TableCell>{formatDestinationAddress(destination) || '—'}</TableCell>
          <TableCell>{[destination.municipality, destination.fraction].filter(Boolean).join(' - ') || '—'}</TableCell>
          <TableCell>{destination.province || '—'}</TableCell>
          <TableCell>
            <StatusChip destination={destination} />
          </TableCell>
        </>
      )}
      renderActions={(destination) => (
        <>
          {!destination.isMain && (
            <RowIconButton
              title="Imposta come sede principale"
              onClick={() =>
                void runAction({
                  title: 'Sede principale',
                  text: `Impostare "${destination.description}" come sede principale?`,
                  successText: 'Sede principale aggiornata',
                  request: () => setMainSupplierDestination(supplier.id, destination.destinationId),
                })
              }
            >
              <Star fontSize="small" />
            </RowIconButton>
          )}
          <RowIconButton title="Modifica" onClick={() => edit(destination)}>
            <Edit fontSize="small" />
          </RowIconButton>
          {!destination.isMain && (
            <RowIconButton
              title="Elimina"
              onClick={() =>
                void runAction({
                  title: 'Elimina destinazione',
                  text: `Eliminare la destinazione "${destination.description}"?`,
                  successText: 'Destinazione eliminata',
                  request: () => deleteSupplierDestination(supplier.id, destination.destinationId),
                })
              }
            >
              <Delete fontSize="small" />
            </RowIconButton>
          )}
        </>
      )}
    />
  );
};

export default SupplierDestinationsCard;
