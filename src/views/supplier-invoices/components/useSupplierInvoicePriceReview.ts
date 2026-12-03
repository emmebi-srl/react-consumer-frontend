import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getSupplierInvoicePriceReview } from '~/proxies/aries-proxy/api/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import SupplierInvoicePriceReviewModal from './SupplierInvoicePriceReviewModal';

interface Options {
  year: number;
  id: number;
  supplierName: string;
  /** Delphi asks for the preferred supplier only when an invoice is inserted. */
  withPreferredSuppliers: boolean;
  /** After a save nothing is shown when there is nothing to ask. */
  silent: boolean;
}

/** Reads what is left to ask for an invoice and opens the modal. */
const useSupplierInvoicePriceReview = () => {
  const modal = useModal();
  const snackbar = useSnackbar();

  return async ({ year, id, supplierName, withPreferredSuppliers, silent }: Options) => {
    try {
      const data = (await getSupplierInvoicePriceReview(year, id)).data;
      const review = withPreferredSuppliers ? data : { ...data, preferredSuppliers: [] };
      if (!review.prices.length && !review.preferredSuppliers.length) {
        if (!silent) snackbar.info('Nessun prezzo da aggiornare.');
        return;
      }
      await modal.showModal({ component: SupplierInvoicePriceReviewModal, props: { year, id, supplierName, review } });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile controllare i listini.'));
    }
  };
};

export default useSupplierInvoicePriceReview;
