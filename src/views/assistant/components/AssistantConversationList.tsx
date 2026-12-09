import { AddComment, DeleteOutlined } from '@mui/icons-material';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useAssistantConversations, useDeleteAssistantConversation } from '~/proxies/aries-proxy/assistant';
import { AssistantConversation } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateTimeByUnixtimestamp } from '~/utils/datetime-utils';

interface Props {
  selectedId: number | undefined;
  /** Disabled while an answer is being written. */
  disabled: boolean;
  onSelect: (id: number) => void;
  onNew: () => void;
  /** After the selected conversation was deleted. */
  onDeleted: (id: number) => void;
}

/** The saved conversations of the user, the most recent first. */
const AssistantConversationList: React.FC<Props> = ({ selectedId, disabled, onSelect, onNew, onDeleted }) => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const conversationsQuery = useAssistantConversations();
  const deleteMutation = useDeleteAssistantConversation();
  const conversations = conversationsQuery.data?.conversations ?? [];

  const remove = async (conversation: AssistantConversation) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina conversazione',
        text: `Eliminare "${conversation.title}"?`,
        alertText: 'La conversazione viene eliminata anche dal servizio AI e non si può recuperare.',
        alertSeverity: 'warning',
      },
    });
    if (answer.action !== 'YES') return;

    try {
      await deleteMutation.mutateAsync(conversation.id);
      onDeleted(conversation.id);
      snackbar.success('Conversazione eliminata');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare la conversazione.'));
    }
  };

  return (
    <Stack sx={{ minHeight: 0, height: '100%', gap: 1 }}>
      <Button variant="outlined" startIcon={<AddComment />} onClick={onNew} disabled={disabled || !selectedId}>
        Nuova conversazione
      </Button>

      <Box sx={{ flexGrow: 1, minHeight: 0, overflowY: 'auto' }}>
        {conversationsQuery.isPending ? (
          <Stack sx={{ alignItems: 'center', py: 3 }}>
            <CircularProgress size={20} />
          </Stack>
        ) : conversationsQuery.isError ? (
          <Typography variant="body2" color="error" sx={{ p: 1 }}>
            Non è stato possibile caricare le conversazioni.
          </Typography>
        ) : conversations.length === 0 ? (
          <Typography variant="body2" color="textSecondary" sx={{ p: 1 }}>
            Le conversazioni restano qui, per riprenderle quando vuoi.
          </Typography>
        ) : (
          <List dense disablePadding>
            {conversations.map((conversation) => (
              <ListItemButton
                key={conversation.id}
                selected={conversation.id === selectedId}
                disabled={disabled}
                onClick={() => onSelect(conversation.id)}
                sx={{
                  borderRadius: 1,
                  pr: 5,
                  position: 'relative',
                  '& .assistant-conversation-delete': { opacity: { md: 0 } },
                  '&:hover .assistant-conversation-delete, &.Mui-selected .assistant-conversation-delete': {
                    opacity: 1,
                  },
                }}
              >
                <ListItemText
                  primary={conversation.title}
                  secondary={getStringDateTimeByUnixtimestamp(conversation.updatedAt)}
                  slotProps={{ primary: { noWrap: true, title: conversation.title } }}
                />
                <Tooltip title="Elimina">
                  <IconButton
                    className="assistant-conversation-delete"
                    size="small"
                    aria-label="Elimina"
                    onClick={(event) => {
                      event.stopPropagation();
                      void remove(conversation);
                    }}
                    disabled={deleteMutation.isPending}
                    sx={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}
                  >
                    <DeleteOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              </ListItemButton>
            ))}
          </List>
        )}
      </Box>
    </Stack>
  );
};

export default AssistantConversationList;
