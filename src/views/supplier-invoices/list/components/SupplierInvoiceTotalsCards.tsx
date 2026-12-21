import ListTotals from '~/components/Layout/ListTotals';
import { useSupplierInvoicesTotals } from '~/proxies/aries-proxy/supplier-invoices';
import { toSupplierInvoiceSearchRequest, useFilterState } from '../state';

/** Totals of the supplier invoices of a search, with collection, stamp duty and transport costs. */
const SupplierInvoiceTotalsCards: React.FC = () => {
  const { data, isError } = useSupplierInvoicesTotals(toSupplierInvoiceSearchRequest(useFilterState()));

  if (isError) return null;

  return (
    <ListTotals
      totals={[
        { title: 'Imponibile', value: data?.taxableAmount, caption: data && `${data.count} documenti` },
        { title: 'IVA', value: data?.taxAmount },
        { title: 'Totale', value: data?.totalAmount },
      ]}
    />
  );
};

export default SupplierInvoiceTotalsCards;
