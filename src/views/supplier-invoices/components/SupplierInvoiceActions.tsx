import { ChangeEvent, MouseEvent, useRef, useState } from 'react';
import { Edit, MoreVert, PictureAsPdf, PriceChange } from '@mui/icons-material';
import { Button, Divider, Menu, MenuItem, Stack } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import PdfPreviewModal from '~/components/Modals/PdfPreviewModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getSupplierInvoiceAccountantPdf, getSupplierInvoicePdf } from '~/proxies/aries-proxy/api/supplier-invoices';
import {
  useDeleteSupplierInvoice,
  useUpdateSupplierInvoiceAttachments,
  useUploadSupplierInvoicePdf,
} from '~/proxies/aries-proxy/supplier-invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { SupplierInvoice } from '~/types/aries-proxy/supplier-invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { E_INVOICE_ACCEPT, readEInvoiceFile, supplierInvoiceLink } from '../supplierInvoiceHelpers';
import useSupplierInvoicePriceReview from './useSupplierInvoicePriceReview';

interface Props {
  invoice: SupplierInvoice;
  showEdit?: boolean;
  /** The editor has unsaved changes: a reload would lose them. */
  disabled?: boolean;
  onDeleted: () => void;
}

/** Commands of the TFSupplierInvoices menu: PDF, price lists, attachments, delete. */
const SupplierInvoiceActions: React.FC<Props> = ({ invoice, showEdit, disabled, onDeleted }) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission } = useModulePermission(AriesModule.SupplierInvoices);
  const reviewPrices = useSupplierInvoicePriceReview();
  const deleteMutation = useDeleteSupplierInvoice();
  const pdfMutation = useUploadSupplierInvoicePdf();
  const attachmentsMutation = useUpdateSupplierInvoiceAttachments();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const xmlInput = useRef<HTMLInputElement>(null);
  const { year, id } = invoice;
  const label = `Fattura ${id}/${year}`;

  const showPdf = async () => {
    try {
      const pdf = (await getSupplierInvoicePdf(year, id)).data;
      await modal.showModal({
        component: PdfPreviewModal,
        props: { pdf: new Blob([pdf], { type: 'application/pdf' }), title: label },
      });
    } catch {
      snackbar.info('Il PDF della fattura non è archiviato: usa "Allega PDF".');
    }
  };

  /** What the accountants receive (Impostazioni > Servizi > Commercialista), with the production costs of now. */
  const showAccountantPdf = async () => {
    try {
      const pdf = (await getSupplierInvoiceAccountantPdf(year, id)).data;
      await modal.showModal({
        component: PdfPreviewModal,
        props: { pdf: new Blob([pdf], { type: 'application/pdf' }), title: `${label} - commercialista` },
      });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile generare il PDF per il commercialista.'));
    }
  };

  const uploadPdf = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (invoice.isScanned) {
      const answer = await modal.showModal({
        component: ConfirmationModal,
        props: { title: 'Allega PDF', text: 'La fattura ha già un PDF: sostituirlo?' },
      });
      if (answer.action !== 'YES') return;
    }
    try {
      await pdfMutation.mutateAsync({ year, id, file });
      snackbar.success('PDF allegato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile allegare il PDF.'));
    }
  };

  const updateAttachments = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      await attachmentsMutation.mutateAsync({ year, id, data: await readEInvoiceFile(file) });
      snackbar.success('Allegati aggiornati');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile aggiornare gli allegati.'));
    }
  };

  const remove = async () => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina',
        text: `Eliminare la fattura ${id}/${year} di ${invoice.supplier?.companyName ?? 'questo fornitore'}?`,
        alertText:
          'Vengono eliminati anche pagamenti, acconti e relativi movimenti di prima nota; i DDT tornano da fatturare. I listini non cambiano.',
        alertSeverity: 'warning',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      // First leave the page: its queries would look for the deleted invoice.
      await deleteMutation.mutateAsync({ year, id });
      snackbar.success('Fattura eliminata');
      onDeleted();
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare la fattura.'));
    }
  };

  const run = (action: () => unknown) => () => {
    setMenuAnchor(null);
    void action();
  };

  return (
    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
      {showEdit ? (
        <Button component={RouterLink} to={supplierInvoiceLink(invoice)} variant="contained" startIcon={<Edit />}>
          {permission?.canEdit ? 'Modifica' : 'Apri'}
        </Button>
      ) : null}
      <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={() => void showPdf()}>
        PDF
      </Button>
      {permission?.canEdit ? (
        <Button
          variant="outlined"
          startIcon={<PriceChange />}
          disabled={disabled}
          onClick={() =>
            void reviewPrices({
              year,
              id,
              supplierName: invoice.supplier?.companyName ?? '',
              withPreferredSuppliers: false,
              silent: false,
            })
          }
        >
          Aggiorna listini
        </Button>
      ) : null}
      {permission?.canEdit || permission?.canDelete || permission?.canPrint ? (
        <Button
          startIcon={<MoreVert />}
          disabled={disabled}
          onClick={(event: MouseEvent<HTMLElement>) => setMenuAnchor(event.currentTarget)}
        >
          Altro
        </Button>
      ) : null}
      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}>
        {permission?.canPrint ? <MenuItem onClick={run(showAccountantPdf)}>PDF per il commercialista</MenuItem> : null}
        {permission?.canEdit ? <MenuItem onClick={run(() => pdfInput.current?.click())}>Allega PDF</MenuItem> : null}
        {permission?.canEdit ? (
          <MenuItem onClick={run(() => xmlInput.current?.click())}>Aggiorna allegati da XML</MenuItem>
        ) : null}
        {permission?.canDelete ? <Divider /> : null}
        {permission?.canDelete ? (
          <MenuItem onClick={run(remove)} sx={{ color: 'error.main' }}>
            Elimina
          </MenuItem>
        ) : null}
      </Menu>
      <input ref={pdfInput} type="file" accept="application/pdf" hidden onChange={(event) => void uploadPdf(event)} />
      <input
        ref={xmlInput}
        type="file"
        accept={E_INVOICE_ACCEPT}
        hidden
        onChange={(event) => void updateAttachments(event)}
      />
    </Stack>
  );
};

export default SupplierInvoiceActions;
