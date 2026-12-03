import { useState } from 'react';
import { PictureAsPdf } from '@mui/icons-material';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { endOfMonth, format, startOfYear } from 'date-fns';
import PdfPreviewModal from '~/components/Modals/PdfPreviewModal';
import useSnackbar from '~/hooks/useSnackbar';
import { ModalProps, useModal } from '~/modals/Modal';
import { printSupplierInvoicePayments } from '~/proxies/aries-proxy/api/supplier-invoice-installments';
import { SupplierInvoicePaymentsPrintRequest } from '~/types/aries-proxy/supplier-invoice-installments';
import { getApiErrorMessage } from '~/utils/api-error-utils';

/** Payments print of Delphi: invoices between two dates with what is left to pay, by payment type or by month. */
const SupplierInvoicePaymentsPrintModal = ({ closeModal }: ModalProps) => {
  const modal = useModal();
  const snackbar = useSnackbar();
  const [printing, setPrinting] = useState(false);
  const [values, setValues] = useState<SupplierInvoicePaymentsPrintRequest>(() => ({
    fromDate: format(startOfYear(new Date()), 'yyyy-MM-dd'),
    toDate: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
    supplier: '',
    status: 2,
    groupBy: 'payment_type',
  }));
  const close = () => closeModal();

  const print = async () => {
    setPrinting(true);
    try {
      const pdf = (await printSupplierInvoicePayments({ ...values, supplier: values.supplier?.trim() || undefined }))
        .data;
      void modal.showModal({
        component: PdfPreviewModal,
        props: { pdf: new Blob([pdf], { type: 'application/pdf' }), title: 'Pagamenti fatture fornitori' },
      });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare la stampa.'));
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Dialog open onClose={close} fullWidth maxWidth="xs">
      <DialogTitle>Stampa pagamenti</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2}>
            <TextField
              fullWidth
              size="small"
              type="date"
              label="Fatture dal"
              value={values.fromDate}
              onChange={(event) => setValues({ ...values, fromDate: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              fullWidth
              size="small"
              type="date"
              label="Al"
              value={values.toDate}
              onChange={(event) => setValues({ ...values, toDate: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
          <TextField
            size="small"
            label="Fornitore"
            value={values.supplier}
            onChange={(event) => setValues({ ...values, supplier: event.target.value })}
            helperText="Vuoto = tutti"
          />
          <TextField
            select
            size="small"
            label="Stato"
            value={values.status}
            onChange={(event) => setValues({ ...values, status: Number(event.target.value) })}
          >
            <MenuItem value={0}>Tutte</MenuItem>
            <MenuItem value={1}>Pagate</MenuItem>
            <MenuItem value={2}>Da pagare</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="Raggruppa per"
            value={values.groupBy}
            onChange={(event) =>
              setValues({ ...values, groupBy: event.target.value as SupplierInvoicePaymentsPrintRequest['groupBy'] })
            }
          >
            <MenuItem value="payment_type">Tipo di pagamento</MenuItem>
            <MenuItem value="month">Mese</MenuItem>
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Chiudi</Button>
        <Button
          variant="contained"
          startIcon={printing ? <CircularProgress size={16} /> : <PictureAsPdf />}
          disabled={printing || !values.fromDate || !values.toDate}
          onClick={() => void print()}
        >
          Stampa
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SupplierInvoicePaymentsPrintModal;
