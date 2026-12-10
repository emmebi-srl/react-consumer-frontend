import { ConfirmationNumberOutlined } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import useSnackbar from '~/hooks/useSnackbar';
import { useCreateTicket } from '~/proxies/aries-proxy/tickets';
import { RouteConfig } from '~/routes/routeConfig';
import { AssistantTicketPreview } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { formatTicketTitle } from '~/views/tickets/ticketHelpers';
import AssistantActionFrame, { AssistantActionDone, AssistantActionField } from './AssistantActionFrame';

/** yyyy-MM-dd as dd/MM/yyyy. */
const formatDay = (value: string) => value.split('-').reverse().join('/');

interface Props {
  ticket: AssistantTicketPreview;
  /** Once created: the id of the ticket, then its title. */
  sentTo?: string[];
  onSent: (recipients: string[]) => void;
}

/** A ticket prepared by the assistant: the button creates it like the ticket form (POST ticket/new). */
const AssistantTicketActionCard: React.FC<Props> = ({ ticket, sentTo, onSent }) => {
  const snackbar = useSnackbar();
  const createMutation = useCreateTicket();
  const createdId = sentTo?.[0] && /^\d+$/.test(sentTo[0]) ? sentTo[0] : null;
  const createdTitle = sentTo?.[1] ?? sentTo?.[0];

  const create = async () => {
    if (!ticket.description || !ticket.causalId || !ticket.interventionTypeId || !ticket.requestChannelId) return;
    try {
      const created = await createMutation.mutateAsync({
        customerId: ticket.customerId,
        systemId: ticket.systemId ?? null,
        description: ticket.description,
        causalId: ticket.causalId,
        interventionTypeId: ticket.interventionTypeId,
        requestChannelId: ticket.requestChannelId,
        urgency: ticket.urgency,
        expirationDate: ticket.expirationDate ?? null,
        workMinutes: 0,
      });
      onSent(created ? [String(created.id), formatTicketTitle(created)] : ['Ticket creato']);
      snackbar.success('Ticket creato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile creare il ticket.'));
    }
  };

  return (
    <AssistantActionFrame
      title={`Nuovo ticket · ${ticket.customerName ?? `cliente ${ticket.customerId}`}`}
      done={!!sentTo}
    >
      {ticket.systemId ? (
        <AssistantActionField label="Impianto">
          {ticket.systemDescription ?? '–'} (n. {ticket.systemId})
        </AssistantActionField>
      ) : null}
      <AssistantActionField label="Descrizione">
        <Box component="span" sx={{ whiteSpace: 'pre-wrap' }}>
          {ticket.description}
        </Box>
      </AssistantActionField>
      <AssistantActionField label="Tipo">
        {ticket.interventionTypeName} · {ticket.causalName}
      </AssistantActionField>
      <AssistantActionField label="Pervenuta per">{ticket.requestChannelName}</AssistantActionField>
      <AssistantActionField label="Urgenza">{ticket.urgencyName}</AssistantActionField>
      {ticket.expirationDate ? (
        <AssistantActionField label="Scadenza">{formatDay(ticket.expirationDate)}</AssistantActionField>
      ) : null}
      {sentTo ? (
        <AssistantActionDone>
          {createdId ? (
            <Link component={RouterLink} to={RouteConfig.TicketDetail.buildLink({ ticketId: createdId })}>
              {createdTitle}
            </Link>
          ) : (
            createdTitle
          )}{' '}
          creato.
        </AssistantActionDone>
      ) : (
        <>
          {ticket.warnings.map((warning) => (
            <Alert key={warning} severity="warning" sx={{ py: 0 }}>
              {warning}
            </Alert>
          ))}
          {ticket.openTickets?.length ? (
            <Typography variant="caption" color="textSecondary">
              Aperti:{' '}
              {ticket.openTickets
                .slice(0, 3)
                .map((open) => `n. ${open.number ?? open.id}${open.description ? ` – ${open.description}` : ''}`)
                .join('; ')}
            </Typography>
          ) : null}
          <Box>
            <Button
              variant="contained"
              size="small"
              startIcon={
                createMutation.isPending ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <ConfirmationNumberOutlined />
                )
              }
              disabled={createMutation.isPending}
              onClick={() => void create()}
            >
              Crea ticket
            </Button>
          </Box>
        </>
      )}
    </AssistantActionFrame>
  );
};

export default AssistantTicketActionCard;
