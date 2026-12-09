import { CheckCircleOutlined, ForwardToInboxOutlined } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useSendCustomerInvoicesStatement } from '~/proxies/aries-proxy/customers';
import { AssistantAction } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { formatMoney, newMoney } from '~/utils/money';

/** An action proposed by the assistant, with what happened to it (kept with the conversation). */
export interface AssistantConversationAction extends AssistantAction {
  /** Recipients the statement was queued for, once the user confirmed. */
  sentTo?: string[];
}

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

interface Props {
  action: AssistantConversationAction;
  onSent: (recipients: string[]) => void;
}

/**
 * Confirmation of an action proposed by the assistant: the data comes from the server, and nothing happens until the
 * user presses the button. The statement is queued in the "Estratto conto cliente" campaign, whose sender delivers it.
 */
const AssistantActionCard: React.FC<Props> = ({ action, onSent }) => {
  const snackbar = useSnackbar();
  const sendMutation = useSendCustomerInvoicesStatement();
  const statement = action.customerStatement;

  const send = async () => {
    try {
      const result = await sendMutation.mutateAsync(statement.customerId);
      onSent(result.recipients);
      snackbar.success('Estratto conto messo in coda per l’invio');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile inviare l’estratto conto.'));
    }
  };

  return (
    <Box
      sx={{
        mt: 1,
        p: 1.5,
        borderRadius: 2,
        border: '1px solid',
        borderColor: action.sentTo ? 'success.light' : 'primary.light',
        bgcolor: 'background.paper',
      }}
    >
      <Stack spacing={0.75}>
        <Typography variant="subtitle2">Estratto conto · {statement.customerName}</Typography>
        <Typography variant="body2">
          <strong>A:</strong> {(action.sentTo ?? statement.recipients).join(', ')}
        </Typography>
        <Typography variant="body2">
          <strong>Totale:</strong> {toEuro(statement.totalAmount)} (scaduto {toEuro(statement.expiredAmount)}, in
          scadenza {toEuro(statement.expiringAmount)})
        </Typography>
        {statement.unsubscribedRecipients.length ? (
          <Typography variant="caption" color="textSecondary">
            Esclusi perché disiscritti: {statement.unsubscribedRecipients.join(', ')}
          </Typography>
        ) : null}
        {action.sentTo ? (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'success.main' }}>
            <CheckCircleOutlined fontSize="small" />
            <Typography variant="body2">
              Messo in coda: parte con il prossimo invio della campagna “Estratto conto cliente”.
            </Typography>
          </Stack>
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
                Invia estratto conto
              </Button>
            </Box>
          </>
        )}
      </Stack>
    </Box>
  );
};

export default AssistantActionCard;
