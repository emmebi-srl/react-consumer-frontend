import ListTotals from '~/components/Layout/ListTotals';
import { useSupplierInvoicesTotals } from '~/proxies/aries-proxy/supplier-invoices';
import { toSupplierInvoiceTotalsRequest, useFilterState } from '../state';

/** Totals of the filtered supplier invoices (of the current year without filters), extra costs included. */
const SupplierInvoiceTotalsCards: React.FC = () => {
  const request = toSupplierInvoiceTotalsRequest(useFilterState());
  const { data, isError } = useSupplierInvoicesTotals(request);
  const period = request.year ? `Anno ${request.year}` : 'Tutti gli anni';

  if (isError) return null;

  return (
    <ListTotals
      totals={[
        {
          title: 'Imponibile',
          value: data?.taxableAmount,
          caption: data ? `${data.count} documenti` : 'Caricamento...',
        },
        { title: 'IVA', value: data?.taxAmount },
        { title: 'Totale', value: data?.totalAmount },
      ]}
      note={`${period}, spese di incasso, bollo e trasporto incluse.`}
    />
  );
};

export default SupplierInvoiceTotalsCards;
