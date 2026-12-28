import { forwardRef, MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import DataTableRow, { DataTableRowProps } from '~/components/Table/DataTableRow';
import { ReceivedDdt } from '~/types/aries-proxy/received-ddts';
import { receivedDdtLink } from '../../receivedDdtHelpers';
import { toSelectionId, useActivate, useIsActive } from '../state';

interface Props extends DataTableRowProps {
  item: ReceivedDdt;
}

/** Like the DDT list: click = aside, double click = editor, Cmd/Ctrl+click and middle-click = editor in a new tab. */
const ReceivedDdtTableRow = forwardRef<HTMLTableRowElement, Props>(({ item, ...props }, ref) => {
  const navigate = useNavigate();
  const setActive = useActivate();
  const isActive = useIsActive();
  const selectionId = toSelectionId(item);
  const link = receivedDdtLink(item);

  const handleClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if (event.metaKey || event.ctrlKey) {
      window.open(link, '_blank', 'noopener');
      return;
    }
    setActive(selectionId);
  };

  const handleAuxClick = (event: MouseEvent<HTMLTableRowElement>) => {
    if (event.button === 1) window.open(link, '_blank', 'noopener');
  };

  return (
    <DataTableRow
      {...props}
      ref={ref}
      active={isActive(selectionId)}
      onClick={handleClick}
      onDoubleClick={() => navigate(link)}
      onAuxClick={handleAuxClick}
    />
  );
});

export default ReceivedDdtTableRow;
