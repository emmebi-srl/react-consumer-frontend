import ListTotals, { toEuro } from '~/components/Layout/ListTotals';
import { useQuotesTotals } from '~/proxies/aries-proxy/quotes';
import { toQuoteSearchRequest, useFilterState } from '../state';

/** Totals of the quotes of a search, on their current revision. */
const QuoteTotalsCards: React.FC = () => {
  const { data, isError } = useQuotesTotals(toQuoteSearchRequest(useFilterState()));

  if (isError) return null;

  const totals = data && {
    price: data.materialPrice + data.workPrice,
    cost: data.materialCost + data.workCost,
  };

  return (
    <ListTotals
      totals={[
        { title: 'Totale', value: totals?.price, caption: totals && `Costo ${toEuro(totals.cost)}` },
        { title: 'Materiale', value: data?.materialPrice, caption: data && `Costo ${toEuro(data.materialCost)}` },
        { title: 'Manodopera', value: data?.workPrice, caption: data && `Costo ${toEuro(data.workCost)}` },
        { title: 'Margine', value: totals && totals.price - totals.cost },
      ]}
      note="Calcolati sulla revisione corrente dei preventivi filtrati, IVA esclusa."
    />
  );
};

export default QuoteTotalsCards;
