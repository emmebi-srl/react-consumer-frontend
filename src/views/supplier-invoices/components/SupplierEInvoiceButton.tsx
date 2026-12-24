import { MouseEvent } from 'react';
import { Description } from '@mui/icons-material';
import { IconButton, Tooltip } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { SupplierInvoice } from '~/types/aries-proxy/supplier-invoices';
import SupplierEInvoiceModal from './SupplierEInvoiceModal';

const stopPropagation = (event: MouseEvent) => event.stopPropagation();

/** Icon of a list row that opens the electronic invoice; nothing for the invoices without it. */
const SupplierEInvoiceButton: React.FC<{ invoice: SupplierInvoice }> = ({ invoice }) => {
  const modal = useModal();
  if (!invoice.eInvoiceFileName) return null;

  return (
    <Tooltip title="Visualizza fattura elettronica">
      <IconButton
        size="small"
        color="primary"
        aria-label="Visualizza fattura elettronica"
        // The row has its own click, double click and middle click.
        onDoubleClick={stopPropagation}
        onAuxClick={stopPropagation}
        onClick={(event) => {
          event.stopPropagation();
          void modal.showModal({
            component: SupplierEInvoiceModal,
            props: {
              source: { type: 'invoice', year: invoice.year, id: invoice.id },
              title: `Fattura elettronica ${invoice.supplierInvoiceCode} · ${invoice.supplier?.companyName ?? ''}`,
            },
          });
        }}
      >
        <Description fontSize="small" />
      </IconButton>
    </Tooltip>
  );
};

export default SupplierEInvoiceButton;
