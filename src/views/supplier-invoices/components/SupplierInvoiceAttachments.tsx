import { AttachFile } from '@mui/icons-material';
import { Chip, Stack, Typography } from '@mui/material';
import PdfPreviewModal from '~/components/Modals/PdfPreviewModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getSupplierInvoiceAttachment } from '~/proxies/aries-proxy/api/supplier-invoices';
import { useSupplierInvoiceAttachments } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoiceAttachment } from '~/types/aries-proxy/supplier-invoices';
import { downloadBlob } from '../supplierInvoiceHelpers';

/** Files of the e-invoice: the PDFs open, the others are downloaded. Nothing is shown without attachments. */
const SupplierInvoiceAttachments: React.FC<{ year: number; id: number }> = ({ year, id }) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const { data } = useSupplierInvoiceAttachments(year, id);
  if (!data?.length) return null;

  const open = async (attachment: SupplierInvoiceAttachment) => {
    try {
      const content = (await getSupplierInvoiceAttachment(year, id, attachment.id)).data;
      if (attachment.name.toLowerCase().endsWith('.pdf'))
        await modal.showModal({
          component: PdfPreviewModal,
          props: { pdf: new Blob([content], { type: 'application/pdf' }), title: attachment.name },
        });
      else downloadBlob(content, attachment.name);
    } catch {
      snackbar.error(`Il file ${attachment.name} non è più disponibile.`);
    }
  };

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2">Allegati</Typography>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        {data.map((attachment) => (
          <Chip
            key={attachment.id}
            size="small"
            variant="outlined"
            icon={<AttachFile />}
            label={attachment.name}
            title={attachment.description ?? attachment.name}
            onClick={() => void open(attachment)}
          />
        ))}
      </Stack>
    </Stack>
  );
};

export default SupplierInvoiceAttachments;
