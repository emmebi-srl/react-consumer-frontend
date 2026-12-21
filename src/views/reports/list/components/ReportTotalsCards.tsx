import ListTotals, { toEuro } from '~/components/Layout/ListTotals';
import { useReportsTotals } from '~/proxies/aries-proxy/reports';
import { toReportSearchRequest, useFilterState } from '../state';

/** Totals of the reports of a search, without the cancelled ones. */
const ReportTotalsCards: React.FC = () => {
  const { data, isError } = useReportsTotals(toReportSearchRequest(useFilterState()));

  if (isError) return null;

  return (
    <ListTotals
      totals={[
        { title: 'Totale', value: data?.totalPrice, caption: data && `Costo ${toEuro(data.totalCost)}` },
        {
          title: 'Non fatturati',
          value: data?.notInvoicedPrice,
          caption: data && `Costo ${toEuro(data.notInvoicedCost)}`,
        },
        { title: 'Fatturati', value: data?.invoicedPrice, caption: data && `Costo ${toEuro(data.invoicedCost)}` },
      ]}
      note="Calcolati sui rapporti filtrati, esclusi quelli annullati."
    />
  );
};

export default ReportTotalsCards;
