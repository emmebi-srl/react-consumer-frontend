import { useState } from 'react';
import { EditOutlined, Send } from '@mui/icons-material';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import EmailComposeModal from '~/components/Modals/EmailComposeModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useSendEmail } from '~/proxies/aries-proxy/emails';
import { AssistantEmailPreview } from '~/types/aries-proxy/assistant';
import { EmailStatusId } from '~/types/aries-proxy/emails';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import AssistantActionFrame, { AssistantActionDone, AssistantActionField } from './AssistantActionFrame';

/** Same layout as the web editor: text, an empty line, the signature. */
export const getAssistantEmailBody = (email: AssistantEmailPreview) =>
  email.signature ? `${email.body}\n\n${email.signature}` : email.body;

interface Props {
  email: AssistantEmailPreview;
  sentTo?: string[];
  onSent: (recipients: string[]) => void;
}

/**
 * An email written by the assistant: the summary the user checks, sent with email/send like an email of the web
 * editor (row in the email list, eml, signature). "Modifica" opens the editor with the same data.
 */
const AssistantEmailActionCard: React.FC<Props> = ({ email, sentTo, onSent }) => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const sendMutation = useSendEmail();
  const [sendError, setSendError] = useState<string | null>(null);

  const send = async () => {
    setSendError(null);
    try {
      const result = await sendMutation.mutateAsync({
        request: {
          senderId: email.senderId,
          to: email.to.join(';'),
          subject: email.subject,
          body: getAssistantEmailBody(email),
          pec: false,
          readConfirmation: email.readConfirmation,
        },
        files: [],
      });
      const sent = result.emails[0];
      if (sent?.statusId === EmailStatusId.Failed) {
        // Saved as failed: it can be sent again from the email list.
        setSendError(sent.errorMessage || "Il server di posta ha rifiutato l'invio.");
        return;
      }
      onSent(email.to);
      snackbar.success('Email inviata');
    } catch (error) {
      setSendError(getApiErrorMessage(error, "Non è stato possibile inviare l'email."));
    }
  };

  const edit = async () => {
    const answer = await modal.showModal({
      component: EmailComposeModal,
      props: {
        initialTo: email.to.join('; '),
        initialSubject: email.subject,
        initialBody: email.body,
        initialSenderEmail: email.senderAddress,
      },
    });
    if (answer.action === 'SENT') onSent(email.to);
  };

  return (
    <AssistantActionFrame title={email.customerName ? `Email · ${email.customerName}` : 'Email'} done={!!sentTo}>
      <AssistantActionField label="Da">
        {email.senderName}
        {email.senderAddress ? ` <${email.senderAddress}>` : ''}
      </AssistantActionField>
      <AssistantActionField label="A">{(sentTo ?? email.to).join(', ')}</AssistantActionField>
      {!sentTo && email.unknownRecipients.length ? (
        <Typography variant="caption" color="warning.main">
          Non tra i contatti del cliente: {email.unknownRecipients.join(', ')}
        </Typography>
      ) : null}
      <AssistantActionField label="Oggetto">{email.subject}</AssistantActionField>
      <Box
        sx={{
          p: 1,
          borderRadius: 1,
          bgcolor: 'grey.50',
          border: '1px solid',
          borderColor: 'divider',
          maxHeight: 280,
          overflowY: 'auto',
        }}
      >
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {email.body}
        </Typography>
        {email.signature ? (
          <Typography variant="body2" color="textSecondary" sx={{ whiteSpace: 'pre-wrap', mt: 1.5 }}>
            {email.signature}
          </Typography>
        ) : null}
      </Box>
      {sentTo ? (
        <AssistantActionDone>Inviata: la trovi nell’elenco email.</AssistantActionDone>
      ) : (
        <>
          {sendError ? (
            <Alert severity="error" sx={{ py: 0 }}>
              {sendError}
            </Alert>
          ) : null}
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              size="small"
              startIcon={sendMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <Send />}
              disabled={sendMutation.isPending}
              onClick={() => void send()}
            >
              Invia email
            </Button>
            <Button
              variant="outlined"
              size="small"
              startIcon={<EditOutlined />}
              disabled={sendMutation.isPending}
              onClick={() => void edit()}
            >
              Modifica
            </Button>
          </Stack>
        </>
      )}
    </AssistantActionFrame>
  );
};

export default AssistantEmailActionCard;
