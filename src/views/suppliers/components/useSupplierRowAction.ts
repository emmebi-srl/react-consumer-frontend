import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useMutateSupplierDetail } from '~/proxies/aries-proxy/suppliers';
import { getApiErrorMessage } from '~/utils/api-error-utils';

interface RowAction {
  title: string;
  text: string;
  successText: string;
  request: () => Promise<unknown>;
}

/** Asks for confirmation, then runs an action on a row of a supplier sub-table. */
const useSupplierRowAction = () => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const mutation = useMutateSupplierDetail();

  return async ({ title, text, successText, request }: RowAction) => {
    const answer = await modal.showModal({ component: ConfirmationModal, props: { title, text } });
    if (answer.action !== 'YES') return;
    try {
      await mutation.mutateAsync(request);
      snackbar.success(successText);
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Operazione non riuscita'));
    }
  };
};

export default useSupplierRowAction;
