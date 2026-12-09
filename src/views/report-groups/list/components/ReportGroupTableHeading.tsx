import DataTableHeading, { ColumnConfig } from '~/components/Table/DataTableHeading';

interface Props {
  showPrices: boolean;
  children: React.ReactNode | React.ReactElement;
}

const ReportGroupTableHeading: React.FC<Props> = ({ showPrices, children }) => {
  const head: ColumnConfig<'id'>[] = [
    { id: 'id', label: 'Numero', align: 'right' },
    { id: 'status', label: 'Stato', align: 'left' },
    { id: 'date', label: 'Data', align: 'left' },
    { id: 'customer', label: 'Cliente', align: 'left' },
    { id: 'description', label: 'Descrizione', align: 'left' },
    { id: 'type', label: 'Tipo', align: 'left' },
    { id: 'reports', label: 'Rapporti', align: 'right' },
    ...(showPrices ? [{ id: 'total', label: 'Totale', align: 'right' } as ColumnConfig<'id'>] : []),
    { id: 'sent', label: 'Spedito', align: 'center' },
  ];

  return (
    <DataTableHeading
      order="desc"
      orderBy="id"
      headLabel={head}
      numSelected={0}
      rowCount={0}
      onRequestSort={() => {}}
      onSelectAllClick={() => {}}
      select={false}
    >
      {children}
    </DataTableHeading>
  );
};

export default ReportGroupTableHeading;
