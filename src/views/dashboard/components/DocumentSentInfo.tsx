import { MarkEmailReadOutlined, ReceiptLongOutlined, UnsubscribeOutlined } from '@mui/icons-material';
import { Stack, Typography } from '@mui/material';
import { DashboardAsideItem } from '~/types/aries-proxy/dashboard';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';

type Props = Pick<DashboardAsideItem, 'isSent' | 'sentAt' | 'lastStatementSentAt'> & {
  /** "Inviata" instead of "Inviato" (fattura, commessa). */
  feminine?: boolean;
};

const InfoLine: React.FC<{ color: string; icon: React.ReactNode; label: string; title?: string }> = ({
  color,
  icon,
  label,
  title,
}) => (
  <Stack direction="row" spacing={0.5} title={title} sx={{ alignItems: 'center', color }}>
    {icon}
    <Typography variant="caption">{label}</Typography>
  </Stack>
);

/** Whether and when the document was sent and, for the invoices, the last statement sent to the customer. */
const DocumentSentInfo: React.FC<Props> = ({ feminine = false, isSent, sentAt, lastStatementSentAt }) => {
  const sentLabel = feminine ? 'Inviata' : 'Inviato';
  // An older backend doesn't return it.
  const hasSentInfo = typeof isSent === 'boolean';
  if (!hasSentInfo && !lastStatementSentAt) return null;

  return (
    <Stack direction="row" sx={{ columnGap: 1.5, flexWrap: 'wrap', mt: 0.25 }}>
      {hasSentInfo ? (
        <InfoLine
          color={isSent ? 'success.main' : 'text.secondary'}
          icon={
            isSent ? <MarkEmailReadOutlined sx={{ fontSize: 16 }} /> : <UnsubscribeOutlined sx={{ fontSize: 16 }} />
          }
          label={
            isSent
              ? sentAt
                ? `${sentLabel} il ${getStringDateByUnixtimestamp(sentAt)}`
                : sentLabel
              : `Non ${sentLabel.toLowerCase()}`
          }
          title={isSent && !sentAt ? 'Data di invio non registrata' : undefined}
        />
      ) : null}
      {lastStatementSentAt ? (
        <InfoLine
          color="text.secondary"
          icon={<ReceiptLongOutlined sx={{ fontSize: 16 }} />}
          label={`Estratto conto del ${getStringDateByUnixtimestamp(lastStatementSentAt)}`}
          title="Ultimo estratto conto inviato al cliente"
        />
      ) : null}
    </Stack>
  );
};

export default DocumentSentInfo;
