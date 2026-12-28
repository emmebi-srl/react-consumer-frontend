import { ReactNode } from 'react';
import Add from '@mui/icons-material/Add';
import { Button, Card, CardHeader, TableCell, Typography } from '@mui/material';
import DataTable from '~/components/Table/DataTable';
import DataTableBody from '~/components/Table/DataTableBody';
import DataTableContainer from '~/components/Table/DataTableContainer';
import DataTableHead from '~/components/Table/DataTableHead';
import DataTableHeading from '~/components/Table/DataTableHeading';
import DataTableRow from '~/components/Table/DataTableRow';

interface Props<T> {
  title: string;
  addLabel: string;
  emptyText: string;
  /** Column labels, without the actions one. */
  columns: string[];
  items: T[];
  getKey: (item: T) => string | number;
  /** The cells of the row, one for each column. */
  renderCells: (item: T) => ReactNode;
  renderActions: (item: T) => ReactNode;
  onAdd: () => void;
  canEdit: boolean;
}

/** Card with a list linked to the supplier (contacts, destinations, banks...). */
const SupplierSubTableCard = <T,>({
  title,
  addLabel,
  emptyText,
  columns,
  items,
  getKey,
  renderCells,
  renderActions,
  onAdd,
  canEdit,
}: Props<T>) => (
  <Card variant="outlined">
    <CardHeader
      title={title}
      action={
        canEdit ? (
          <Button size="small" variant="outlined" startIcon={<Add />} onClick={onAdd}>
            {addLabel}
          </Button>
        ) : null
      }
    />
    <DataTableContainer>
      <DataTable>
        <DataTableHead>
          <DataTableHeading
            order="asc"
            orderBy=""
            rowCount={items.length}
            headLabel={[
              ...columns.map((label) => ({ label })),
              ...(canEdit ? [{ label: 'Azioni', align: 'right' as const }] : []),
            ]}
            numSelected={0}
            onRequestSort={() => {}}
            onSelectAllClick={() => {}}
            select={false}
          />
        </DataTableHead>
        <DataTableBody>
          {items.map((item, index) => (
            <DataTableRow key={getKey(item)} data-index={index} sx={{ cursor: 'default' }}>
              {renderCells(item)}
              {canEdit && (
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {renderActions(item)}
                </TableCell>
              )}
            </DataTableRow>
          ))}
          {items.length === 0 && (
            <DataTableRow sx={{ cursor: 'default' }}>
              <TableCell colSpan={columns.length + (canEdit ? 1 : 0)}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {emptyText}
                </Typography>
              </TableCell>
            </DataTableRow>
          )}
        </DataTableBody>
      </DataTable>
    </DataTableContainer>
  </Card>
);

export default SupplierSubTableCard;
