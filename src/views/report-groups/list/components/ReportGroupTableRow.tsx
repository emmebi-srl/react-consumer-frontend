import { forwardRef } from 'react';
import DataTableRow, { DataTableRowProps } from '~/components/Table/DataTableRow';
import { ReportGroup } from '~/types/aries-proxy/report-groups';
import { toReportGroupSelectionId, useActivate, useIsActive } from '../state';

interface ReportGroupTableRowProps extends DataTableRowProps {
  item: ReportGroup;
}

/** A click opens the aside, where the report group is edited: there is no detail page. */
const ReportGroupTableRow = forwardRef<HTMLTableRowElement, ReportGroupTableRowProps>(({ item, ...props }, ref) => {
  const setActive = useActivate();
  const isActive = useIsActive();
  const selectionId = toReportGroupSelectionId(item);

  return <DataTableRow {...props} ref={ref} active={isActive(selectionId)} onClick={() => setActive(selectionId)} />;
});

export default ReportGroupTableRow;
