import { CampaignOutlined } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useCreateSystemSubscriptionCampaignRequest } from '~/proxies/aries-proxy/systems';
import { AssistantSubscriptionCampaignPreview } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';
import AssistantActionFrame, { AssistantActionDone, AssistantActionField } from './AssistantActionFrame';

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

const formatMaintenances = (count: number, price: number) =>
  `${count} × ${toEuro(price)} = ${toEuro(Math.round(count * price * 100) / 100)}`;

interface Props {
  proposal: AssistantSubscriptionCampaignPreview;
  sentTo?: string[];
  onSent: (recipients: string[]) => void;
}

/**
 * A subscription proposal prepared by the assistant: the button creates the request like the Android app, and the
 * subscription campaign sends it by email (and WhatsApp when a number is set).
 */
const AssistantSubscriptionCampaignActionCard: React.FC<Props> = ({ proposal, sentTo, onSent }) => {
  const snackbar = useSnackbar();
  const createMutation = useCreateSystemSubscriptionCampaignRequest();
  const isProposedPrice =
    proposal.maintenanceCount === proposal.proposedMaintenanceCount &&
    proposal.maintenancePrice === proposal.proposedMaintenancePrice;

  const send = async () => {
    if (!proposal.campaignId || !proposal.recipientEmail) return;
    try {
      await createMutation.mutateAsync({
        systemId: proposal.systemId,
        request: {
          campaignId: proposal.campaignId,
          maintenanceCount: proposal.maintenanceCount,
          maintenancePrice: proposal.maintenancePrice,
          recipientEmail: proposal.recipientEmail,
          recipientPhone: proposal.recipientPhone,
        },
      });
      const recipients = [proposal.recipientEmail];
      if (proposal.recipientPhone) recipients.push(proposal.recipientPhone);
      onSent(recipients);
      snackbar.success('Proposta di abbonamento messa in coda');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare la proposta di abbonamento.'));
    }
  };

  return (
    <AssistantActionFrame
      title={`Proposta abbonamento · ${proposal.customerName ?? `cliente ${proposal.customerId}`}`}
      done={!!sentTo}
    >
      <AssistantActionField label="Impianto">
        {proposal.systemDescription ?? '–'} (n. {proposal.systemId})
      </AssistantActionField>
      <AssistantActionField label="Campagna">{proposal.campaignName}</AssistantActionField>
      <AssistantActionField label="Manutenzioni">
        {formatMaintenances(proposal.maintenanceCount, proposal.maintenancePrice)}
        {isProposedPrice ? ' (proposta di Aries)' : ''}
      </AssistantActionField>
      {!isProposedPrice ? (
        <Typography variant="caption" color="textSecondary">
          Proposta di Aries: {formatMaintenances(proposal.proposedMaintenanceCount, proposal.proposedMaintenancePrice)}
        </Typography>
      ) : null}
      {proposal.hasCurrentSubscription && proposal.currentMaintenanceCount != null ? (
        <Typography variant="caption" color="textSecondary">
          Abbonamento attuale{proposal.currentSubscriptionYear ? ` ${proposal.currentSubscriptionYear}` : ''}:{' '}
          {proposal.currentMaintenancePrice != null
            ? formatMaintenances(proposal.currentMaintenanceCount, proposal.currentMaintenancePrice)
            : `${proposal.currentMaintenanceCount} manutenzioni`}
        </Typography>
      ) : null}
      <AssistantActionField label="A">{proposal.recipientEmail}</AssistantActionField>
      {proposal.recipientPhone ? (
        <AssistantActionField label="WhatsApp">{proposal.recipientPhone}</AssistantActionField>
      ) : null}
      {proposal.lastCampaignSentAt ? (
        <Typography variant="caption" color="textSecondary">
          Ultima proposta: {proposal.lastCampaignName} del {getStringDateByUnixtimestamp(proposal.lastCampaignSentAt)}
          {proposal.lastCampaignStatus ? ` (${proposal.lastCampaignStatus})` : ''}
        </Typography>
      ) : null}
      {sentTo ? (
        <AssistantActionDone>
          Messa in coda: parte con il prossimo invio della campagna “{proposal.campaignName}”.
        </AssistantActionDone>
      ) : (
        <>
          {proposal.warnings.map((warning) => (
            <Alert key={warning} severity="warning" sx={{ py: 0 }}>
              {warning}
            </Alert>
          ))}
          <Box>
            <Button
              variant="contained"
              size="small"
              startIcon={
                createMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <CampaignOutlined />
              }
              disabled={createMutation.isPending}
              onClick={() => void send()}
            >
              Invia proposta
            </Button>
          </Box>
        </>
      )}
    </AssistantActionFrame>
  );
};

export default AssistantSubscriptionCampaignActionCard;
