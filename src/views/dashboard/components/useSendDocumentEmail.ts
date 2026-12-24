import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import EmailComposeModal from '~/components/Modals/EmailComposeModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getCustomerById } from '~/proxies/aries-proxy/api/customers';
import { DashboardQueryKeys } from '~/proxies/aries-proxy/dashboard';
import { DashboardAsideItem } from '~/types/aries-proxy/dashboard';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { buildDocumentEmailSubject, getDocumentEmailRecipient } from '../documentEmail';

/**
 * "Invia" of a document of the dashboard: the email composer with the PDF, the customer address and the Delphi
 * subject. The email carries the document, so once sent the server marks it like Delphi and the dashboard shows it.
 */
const useSendDocumentEmail = () => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const queryClient = useQueryClient();
  const [isPreparing, setIsPreparing] = useState(false);

  const send = async (item: DashboardAsideItem, loadPdf: () => Promise<Blob>) => {
    const type = item.emailDocumentType;
    if (!type) return;

    setIsPreparing(true);
    let pdf: Blob;
    let to = '';
    try {
      pdf = await loadPdf();
      if (item.counterpartType === 'customer' && item.counterpartId) {
        try {
          const customer = (await getCustomerById(item.counterpartId, { includes: 'contacts' })).data.customers.at(0);
          to = getDocumentEmailRecipient(type, customer?.contacts ?? []);
        } catch {
          // The address is only a suggestion: the email can still be written.
        }
      }
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare il PDF.'));
      return;
    } finally {
      setIsPreparing(false);
    }

    const result = await modal.showModal({
      component: EmailComposeModal,
      props: {
        initialTo: to,
        initialSubject: buildDocumentEmailSubject(type, item),
        initialFiles: [new File([pdf], `${item.title.replace(/[\\/:*?"<>|]/g, '-')}.pdf`, { type: 'application/pdf' })],
        document: { type, id: String(item.id), year: String(item.year) },
      },
    });
    if (result.action === 'SENT') await queryClient.invalidateQueries({ queryKey: DashboardQueryKeys.all });
  };

  return { isPreparing, send };
};

export default useSendDocumentEmail;
