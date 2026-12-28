import DataTableHeading, { ColumnConfig } from '~/components/Table/DataTableHeading';

interface Props {
  children: React.ReactNode | React.ReactElement;
  small?: boolean;
}

const SupplierTableHeading: React.FC<Props> = ({ children }) => {
  const head: ColumnConfig<'ID'>[] = [
    { id: 'id', label: 'ID', align: 'right' },
    { id: 'companyName', label: 'Ragione Sociale', align: 'left' },
    { id: 'fiscalCode', label: 'Cod. Fiscale', align: 'left' },
    { id: 'vatNumber', label: 'Partita IVA', align: 'left' },
    { id: 'province', label: 'P.', align: 'left' },
    { id: 'municipality', label: 'Comune', align: 'left' },
    { id: 'address', label: 'Indirizzo', align: 'left' },
    { id: 'type', label: 'Tipo', align: 'left' },
    { id: 'status', label: 'Stato', align: 'left' },
  ];

  return (
    <DataTableHeading
      order="asc"
      orderBy="ID"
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

export default SupplierTableHeading;
