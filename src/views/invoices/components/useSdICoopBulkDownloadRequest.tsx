import { Alert } from '@mui/material';
import ManualSignatureModal from '~/components/Modals/ManualSignatureModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import {
  useCancelSdICoopBulkDownload,
  useSdICoopBulkDownloadFileToSign,
  useSendSignedSdICoopBulkDownload,
} from '~/proxies/aries-proxy/invoices';
import { SdICoopBulkDownloadQuery } from '~/types/aries-proxy/invoices';

/** Saves the request to sign (base64) as a file on the user's computer. */
const saveBase64File = (fileName: string, contentBase64: string) => {
  const bytes = Uint8Array.from(atob(contentBase64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * "Richiedi scarico" of the Servizi massivi SDICoop: ManualSignatureModal with the request prepared by the service
 * (`sdicoop-bulk-download/file-to-sign`), signed by hand by the legal representative and uploaded
 * (`sdicoop-bulk-download/signed`). Closing it without uploading drops the prepared request. Used by the invoice
 * settings panel and by the quick button of the banner over the supplier invoices.
 */
const useSdICoopBulkDownloadRequest = () => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const fileToSignMutation = useSdICoopBulkDownloadFileToSign();
  const sendSignedMutation = useSendSignedSdICoopBulkDownload();
  const cancelMutation = useCancelSdICoopBulkDownload();

  /** days undefined = the default of the service (since the last completed run, 90 the first time). */
  const request = async (query: SdICoopBulkDownloadQuery, days?: number) => {
    const result = await modal.showModal({
      component: ManualSignatureModal,
      props: {
        title: "Richiesta di scarico massivo all'Agenzia delle Entrate",
        notice: (
          <Alert severity="info">
            La richiesta va firmata con firma qualificata (CAdES, file .p7m) dal legale rappresentante dell&apos;azienda
            o da un intermediario delegato. Il file da firmare vale 24 ore.
          </Alert>
        ),
        uploadLabel: "Carica e invia all'Agenzia",
        download: async () => {
          const file = await fileToSignMutation.mutateAsync({ query, days });
          saveBase64File(file.fileName, file.contentBase64);
          return file.fileName;
        },
        upload: async (file: File) => {
          const sent = await sendSignedMutation.mutateAsync(file);
          snackbar.success(
            sent.message || "Richiesta inviata all'Agenzia delle Entrate: le fatture arrivano tra qualche ora",
          );
        },
      },
    });
    // Closed without sending (SIGNED after the upload): the prepared request is dropped (it expires after 24 hours anyway).
    if (result.action === 'CLOSE') {
      try {
        await cancelMutation.mutateAsync();
      } catch {
        // Not important: the service drops it after 24 hours.
      }
    }
  };

  return { request, busy: fileToSignMutation.isPending || sendSignedMutation.isPending };
};

export default useSdICoopBulkDownloadRequest;
