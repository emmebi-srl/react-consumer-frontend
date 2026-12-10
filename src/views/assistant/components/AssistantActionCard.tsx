import { ForwardToInboxOutlined } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useSendCustomerInvoicesStatement } from '~/proxies/aries-proxy/customers';
import { AssistantAction } from '~/types/aries-proxy/assistant';
import { CustomerInvoicesStatementSendPreview } from '~/types/aries-proxy/customers';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { formatMoney, newMoney } from '~/utils/money';
import AssistantActionFrame, { AssistantActionDone, AssistantActionField } from './AssistantActionFrame';
import AssistantEmailActionCard from './AssistantEmailActionCard';
import AssistantSubscriptionCampaignActionCard from './AssistantSubscriptionCampaignActionCard';
import AssistantTicketActionCard from './AssistantTicketActionCard';

/** An action proposed by the assistant, with what happened to it (sentTo, kept with the conversation). */
export type AssistantConversationAction = AssistantAction;

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

interface CardProps {
  sentTo?: string[];
  onSent: (recipients: string[]) => void;
}

/** The statement is queued in the "Estratto conto cliente" campaign, whose sender delivers it. */
const StatementActionCard: React.FC<CardProps & { statement: CustomerInvoicesStatementSendPreview }> = ({
  statement,
  sentTo,
  onSent,
}) => {
  const snackbar = useSnackbar();
  const sendMutation = useSendCustomerInvoicesStatement();
  const setsBillingContact = statement.billingContactId != null || !!statement.newBillingContactEmail;

  const send = async () => {
    try {
      const result = await sendMutation.mutateAsync({
        customerId: statement.customerId,
        // Only for a customer without billing contact: the server sets it (or creates it) before sending.
        request: setsBillingContact
          ? {
              billingContactId: statement.billingContactId,
              newBillingContactEmail: statement.newBillingContactEmail,
              newBillingContactName: statement.newBillingContactName,
            }
          : undefined,
      });
      onSent(result.recipients);
      snackbar.success('Estratto conto messo in coda per l’invio');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile inviare l’estratto conto.'));
    }
  };

  return (
    <AssistantActionFrame title={`Estratto conto · ${statement.customerName}`} done={!!sentTo}>
      <AssistantActionField label="A">{(sentTo ?? statement.recipients).join(', ')}</AssistantActionField>
      <AssistantActionField label="Totale">
        {toEuro(statement.totalAmount)} (scaduto {toEuro(statement.expiredAmount)}, in scadenza{' '}
        {toEuro(statement.expiringAmount)})
      </AssistantActionField>
      {setsBillingContact ? (
        <Typography variant="caption" color={sentTo ? 'textSecondary' : 'warning.main'}>
          {statement.billingContactId != null
            ? `${sentTo ? 'Segnato' : 'Verrà segnato'} come contatto di fatturazione: ${
                statement.billingContactName ?? `contatto ${statement.billingContactId}`
              } (${statement.recipients.join(', ')}).`
            : `${sentTo ? 'Creato' : 'Verrà creato'} il contatto di fatturazione ${
                statement.newBillingContactName ? `${statement.newBillingContactName} ` : ''
              }(${statement.newBillingContactEmail}).`}{' '}
          Riceverà anche gli estratti conto mensili.
        </Typography>
      ) : null}
      {statement.unsubscribedRecipients.length ? (
        <Typography variant="caption" color="textSecondary">
          Esclusi perché disiscritti: {statement.unsubscribedRecipients.join(', ')}
        </Typography>
      ) : null}
      {sentTo ? (
        <AssistantActionDone>
          Messo in coda: parte con il prossimo invio della campagna “Estratto conto cliente”.
        </AssistantActionDone>
      ) : (
        <>
          {statement.alreadySentThisMonth ? (
            <Alert severity="warning" sx={{ py: 0 }}>
              Questo mese l’estratto conto è già stato inviato: confermando, il cliente lo riceve di nuovo.
            </Alert>
          ) : null}
          <Box>
            <Button
              variant="contained"
              size="small"
              startIcon={
                sendMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <ForwardToInboxOutlined />
              }
              disabled={sendMutation.isPending}
              onClick={() => void send()}
            >
              {setsBillingContact
                ? statement.billingContactId != null
                  ? 'Segna contatto di fatturazione e invia'
                  : 'Crea contatto di fatturazione e invia'
                : 'Invia estratto conto'}
            </Button>
          </Box>
        </>
      )}
    </AssistantActionFrame>
  );
};

interface Props {
  action: AssistantConversationAction;
  onSent: (recipients: string[]) => void;
}

/**
 * Confirmation of an action proposed by the assistant: the data comes from the server, and nothing happens until the
 * user presses the button. Each button calls the usual endpoint, which checks everything again.
 */
const AssistantActionCard: React.FC<Props> = ({ action, onSent }) => {
  switch (action.type) {
    case 'send_customer_statement':
      return <StatementActionCard statement={action.customerStatement} sentTo={action.sentTo} onSent={onSent} />;
    case 'send_email':
      return <AssistantEmailActionCard email={action.email} sentTo={action.sentTo} onSent={onSent} />;
    case 'send_subscription_campaign':
      return (
        <AssistantSubscriptionCampaignActionCard
          proposal={action.subscriptionCampaign}
          sentTo={action.sentTo}
          onSent={onSent}
        />
      );
    case 'create_ticket':
      return <AssistantTicketActionCard ticket={action.ticket} sentTo={action.sentTo} onSent={onSent} />;
    default:
      return null;
  }
};

export default AssistantActionCard;
