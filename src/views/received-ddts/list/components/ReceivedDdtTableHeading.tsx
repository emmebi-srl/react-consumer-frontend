import DataTableHeading, { ColumnConfig } from '~/components/Table/DataTableHeading';

const head: ColumnConfig<'id'>[] = [
  { id: 'number', label: 'Numero', align: 'left' },
  { id: 'status', label: 'Stato', align: 'left' },
  { id: 'date', label: 'Data', align: 'left' },
  { id: 'sender', label: 'Mittente', align: 'left' },
  { id: 'causal', label: 'Causale', align: 'left' },
  { id: 'destination', label: 'Destinazione', align: 'left' },
  { id: 'system', label: 'Impianto', align: 'left' },
  { id: 'note', label: 'Note', align: 'left' },
  { id: 'pdf', label: 'PDF', align: 'center' },
];

const ReceivedDdtTableHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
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

export default ReceivedDdtTableHeading;
