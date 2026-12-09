import { useState } from 'react';
import { Check, Close, EditOutlined } from '@mui/icons-material';
import { IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import useSnackbar from '~/hooks/useSnackbar';
import { useRenameAssistantConversation } from '~/proxies/aries-proxy/assistant';
import { AssistantConversation } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';

/** Same limit as the server. */
const TitleMaxLength = 200;

interface Props {
  conversation: AssistantConversation;
}

/** Title of the open conversation: set from the first question, the user can change it. */
const AssistantConversationTitle: React.FC<Props> = ({ conversation }) => {
  const snackbar = useSnackbar();
  const renameMutation = useRenameAssistantConversation();
  const [editing, setEditing] = useState<string | null>(null);

  const save = async () => {
    const title = editing?.trim() ?? '';
    if (!title || title === conversation.title) {
      setEditing(null);
      return;
    }
    try {
      await renameMutation.mutateAsync({ id: conversation.id, title });
      setEditing(null);
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile rinominare la conversazione.'));
    }
  };

  if (editing !== null) {
    return (
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          value={editing}
          disabled={renameMutation.isPending}
          onChange={(event) => setEditing(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void save();
            } else if (event.key === 'Escape') {
              setEditing(null);
            }
          }}
          slotProps={{ htmlInput: { maxLength: TitleMaxLength, 'aria-label': 'Titolo della conversazione' } }}
        />
        <Tooltip title="Salva">
          <IconButton size="small" onClick={() => void save()} disabled={renameMutation.isPending} aria-label="Salva">
            <Check fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title="Annulla">
          <IconButton size="small" onClick={() => setEditing(null)} aria-label="Annulla">
            <Close fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    );
  }

  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', minWidth: 0 }}>
      <Typography variant="subtitle1" noWrap title={conversation.title} sx={{ fontWeight: 600 }}>
        {conversation.title}
      </Typography>
      <Tooltip title="Rinomina">
        <IconButton size="small" onClick={() => setEditing(conversation.title)} aria-label="Rinomina">
          <EditOutlined fontSize="small" />
        </IconButton>
      </Tooltip>
    </Stack>
  );
};

export default AssistantConversationTitle;
