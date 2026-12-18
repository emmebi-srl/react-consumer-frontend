import { ChipProps } from '@mui/material';
import DelphiColorChip from '~/components/DataDisplay/DelphiColorChip';
import { QuoteStatus } from '~/types/aries-proxy/quotes';

interface Props extends Omit<ChipProps, 'color' | 'label'> {
  status?: QuoteStatus | null;
  statusId?: number | null;
}

/** Status of a quote with the color set in Delphi (stato_preventivo), like the other document lists. */
const QuoteStatusChip: React.FC<Props> = ({ status, statusId, ...props }) => (
  <DelphiColorChip
    label={status?.name ?? (statusId ? `Stato ${statusId}` : 'N/D')}
    delphiColor={status?.color}
    {...props}
  />
);

export default QuoteStatusChip;
