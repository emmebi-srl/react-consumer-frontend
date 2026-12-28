import Delete from '@mui/icons-material/Delete';
import Edit from '@mui/icons-material/Edit';
import { TableCell } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { deleteSupplierBrand } from '~/proxies/aries-proxy/api/suppliers';
import { Supplier, SupplierBrand } from '~/types/aries-proxy/suppliers';
import RowIconButton from './RowIconButton';
import SupplierBrandModal from './SupplierBrandModal';
import SupplierSubTableCard from './SupplierSubTableCard';
import useSupplierRowAction from './useSupplierRowAction';

const SupplierBrandsCard: React.FC<{ supplier: Supplier; canEdit: boolean }> = ({ supplier, canEdit }) => {
  const modal = useModal();
  const runAction = useSupplierRowAction();
  const brands = supplier.brands ?? [];
  const edit = (brand?: SupplierBrand) =>
    void modal.showModal({
      component: SupplierBrandModal,
      props: { supplierId: supplier.id, brand, usedBrandIds: brands.map(({ brandId }) => brandId) },
    });

  return (
    <SupplierSubTableCard
      title="Marche trattate"
      addLabel="Aggiungi marca"
      emptyText="Nessuna marca registrata"
      columns={['Marca', 'Codice', 'Sconto']}
      items={brands}
      getKey={(brand) => brand.brandId}
      canEdit={canEdit}
      onAdd={() => edit()}
      renderCells={(brand) => (
        <>
          <TableCell>{brand.brandName}</TableCell>
          <TableCell>{brand.brandId}</TableCell>
          <TableCell>{brand.discount}%</TableCell>
        </>
      )}
      renderActions={(brand) => (
        <>
          <RowIconButton title="Modifica" onClick={() => edit(brand)}>
            <Edit fontSize="small" />
          </RowIconButton>
          <RowIconButton
            title="Elimina"
            onClick={() =>
              void runAction({
                title: 'Elimina marca trattata',
                text: `Eliminare la marca "${brand.brandName ?? brand.brandId}" dal fornitore?`,
                successText: 'Marca eliminata',
                request: () => deleteSupplierBrand(supplier.id, brand.brandId),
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

export default SupplierBrandsCard;
