import { Box, Chip, Stack, Tooltip, Typography } from '@mui/material';
import { AssistantMessage, AssistantToolCall } from '~/types/aries-proxy/assistant';
import { getAssistantToolLabel } from '../assistantToolLabels';
import AssistantActionCard, { AssistantConversationAction } from './AssistantActionCard';
import AssistantMarkdown from './AssistantMarkdown';

export interface AssistantConversationItem extends AssistantMessage {
  /** Only on assistant answers: what it looked up to answer. */
  toolCalls?: AssistantToolCall[];
  /** Only on assistant answers: actions proposed to the user, each with its confirmation button. */
  actions?: AssistantConversationAction[];
}

const formatArguments = (value: string) => {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
};

const ToolCallChips: React.FC<{ toolCalls: AssistantToolCall[] }> = ({ toolCalls }) => (
  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
    {toolCalls.map((call, index) => (
      <Tooltip
        key={index}
        title={
          <Box sx={{ whiteSpace: 'pre', fontFamily: 'monospace', fontSize: 11 }}>{formatArguments(call.arguments)}</Box>
        }
      >
        <Chip
          size="small"
          variant="outlined"
          color={call.isError ? 'error' : 'default'}
          label={getAssistantToolLabel(call.name)}
          sx={{ height: 20, fontSize: 11 }}
        />
      </Tooltip>
    ))}
  </Stack>
);

interface Props {
  item: AssistantConversationItem;
  /** Called when the user confirmed an action of the answer. */
  onActionSent?: (actionIndex: number, recipients: string[]) => void;
  /** The answer is still arriving. */
  isStreaming?: boolean;
}

const AssistantMessageBubble: React.FC<Props> = ({ item, onActionSent, isStreaming }) => {
  const isUser = item.role === 'user';

  return (
    <Stack sx={{ alignItems: isUser ? 'flex-end' : 'flex-start' }}>
      <Box
        sx={{
          maxWidth: isUser ? { xs: '90%', sm: '75%' } : { xs: '95%', sm: '85%' },
          px: 1.5,
          py: 1,
          borderRadius: 2,
          borderTopLeftRadius: isUser ? 8 : 2,
          borderTopRightRadius: isUser ? 2 : 8,
          bgcolor: isUser ? 'primary.main' : 'common.white',
          color: isUser ? 'primary.contrastText' : 'text.primary',
          border: '1px solid',
          borderColor: isUser ? 'primary.main' : 'grey.200',
          boxShadow: '0 1px 1px rgba(0,0,0,0.06)',
        }}
      >
        {isUser ? (
          <Typography variant="body2" sx={{ whiteSpace: 'pre-line', wordBreak: 'break-word' }}>
            {item.content}
          </Typography>
        ) : (
          <AssistantMarkdown content={item.content} isStreaming={isStreaming} />
        )}
        {item.toolCalls?.length ? <ToolCallChips toolCalls={item.toolCalls} /> : null}
        {item.actions?.map((action, index) => (
          <AssistantActionCard key={index} action={action} onSent={(recipients) => onActionSent?.(index, recipients)} />
        ))}
      </Box>
    </Stack>
  );
};

export default AssistantMessageBubble;
