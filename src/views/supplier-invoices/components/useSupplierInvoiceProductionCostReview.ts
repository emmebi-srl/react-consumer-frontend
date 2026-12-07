import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getSupplierInvoiceProductionCostReview } from '~/proxies/aries-proxy/api/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import SupplierInvoiceProductionCostModal from './SupplierInvoiceProductionCostModal';

/** After the save: asks the "Costo di produzione" of the products of the invoice that have none. Nothing is shown otherwise. */
const useSupplierInvoiceProductionCostReview = () => {
  const modal = useModal();
  const snackbar = useSnackbar();

  return async ({ year, id }: { year: number; id: number }) => {
    try {
      const { products } = (await getSupplierInvoiceProductionCostReview(year, id)).data;
      if (!products.length) return;
      await modal.showModal({ component: SupplierInvoiceProductionCostModal, props: { year, id, products } });
    } catch (error) {
      snackbar.error(
        getApiErrorMessage(error, 'Non è stato possibile controllare il costo di produzione degli articoli.'),
      );
    }
  };
};

export default useSupplierInvoiceProductionCostReview;
