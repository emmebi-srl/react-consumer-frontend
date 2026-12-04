import { useEffect, useMemo, useState } from 'react';
import { Close, Download } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
} from '@mui/material';
import { ModalProps } from '~/modals/Modal';
import { previewInvoiceSdI } from '~/proxies/aries-proxy/api/invoices';
import { useInvoiceSdIStatus } from '~/proxies/aries-proxy/invoices';
import { EInvoice } from '~/types/aries-proxy/invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { FatturaPa, parseFatturaPa } from './fatturaPa';
import FatturaPaView from './FatturaPaView';
import InvoiceSdIStatusAlert from './InvoiceSdIStatusAlert';
import { downloadXml } from './xmlDownload';

interface Props extends ModalProps {
  year: number;
  id: number;
  title: string;
  closeModal: (props?: { action: 'CLOSE' }) => void;
}

/**
 * "Anteprima" of the Delphi module FATTURA SDI: the FatturaPA as the SdI gets it (the copy already sent, or the XML of
 * the next send; nothing is saved) with the SdI state of the invoice.
 */
const InvoiceSdIPreviewModal = ({ year, id, title, closeModal }: Props) => {
  const close = () => closeModal({ action: 'CLOSE' });
  const statusQuery = useInvoiceSdIStatus(year, id);
  const [preview, setPreview] = useState<EInvoice>();
  const [error, setError] = useState<string>();

  // Not a query: the preview rebuilds the XML on the server, it must not be refetched on focus.
  useEffect(() => {
    let cancelled = false;
    previewInvoiceSdI(year, id)
      .then((response) => {
        if (!cancelled) setPreview(response.data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Non è stato possibile creare la fattura elettronica.'));
      });
    return () => {
      cancelled = true;
    };
  }, [year, id]);

  const parsed = useMemo((): { invoice?: FatturaPa; error?: string } => {
    if (!preview) return {};
    try {
      return { invoice: parseFatturaPa(preview.xml) };
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) };
    }
  }, [preview]);

  return (
    <Dialog fullWidth maxWidth="lg" open onClose={close}>
      <DialogTitle sx={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between', gap: 1 }}>
        Anteprima SdI · {title}
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {preview ? (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Download />}
              onClick={() => downloadXml(preview.fileName, preview.xml)}
            >
              {preview.fileName}
            </Button>
          ) : null}
          <IconButton onClick={close} size="small">
            <Close />
          </IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {statusQuery.data ? <InvoiceSdIStatusAlert status={statusQuery.data} /> : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
          {preview?.warnings.map((warning, index) => (
            <Alert key={index} severity="warning">
              {warning}
            </Alert>
          ))}
          {parsed.error ? <Alert severity="error">{parsed.error}</Alert> : null}
          {parsed.invoice ? <FatturaPaView invoice={parsed.invoice} /> : null}
          {!preview && !error ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : null}
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

export default InvoiceSdIPreviewModal;
