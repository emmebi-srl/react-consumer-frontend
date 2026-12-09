import { useEffect, useRef, useState } from 'react';
import { AutoAwesomeOutlined, RestartAlt, Send, Stop } from '@mui/icons-material';
import { Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import ListPageHeader from '~/components/Layout/ListPageHeader';
import PageContainer from '~/components/Layout/PageContainer';
import useSnackbar from '~/hooks/useSnackbar';
import { useAssistantChat } from '~/proxies/aries-proxy/assistant';
import { AssistantChatStreamError } from '~/proxies/aries-proxy/api/assistant';
import { AssistantChatEvent, AssistantToolCall } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import AssistantMessageBubble, { AssistantConversationItem } from './components/AssistantMessageBubble';
import { getAssistantToolLabel } from './assistantToolLabels';

/** Same limit as the server for a message. */
const MaxMessageLength = 8000;

/** The conversation survives page changes and reloads of the tab, not a new tab or a logout. */
const StorageKey = 'aries-assistant-conversation';

const Suggestions = [
  'Quali fatture sono scadute e non ancora pagate?',
  'Quanto ci deve ancora il cliente Rossi?',
  'Mostrami le ultime fatture emesse questo mese',
  'Prepara l’estratto conto del cliente Rossi',
];

/** The answer being built, from the events of the stream. */
interface AnswerDraft {
  content: string;
  toolCalls: AssistantToolCall[];
  runningTool: AssistantToolCall | null;
}

const EmptyDraft: AnswerDraft = { content: '', toolCalls: [], runningTool: null };

const applyEvent = (draft: AnswerDraft, event: AssistantChatEvent): AnswerDraft => {
  switch (event.type) {
    case 'delta':
      return { ...draft, content: draft.content + event.content };
    case 'tool_start':
      // The text so far was only a preamble to the tool call ("Cerco il cliente…"): the answer comes after.
      return { ...draft, content: '', runningTool: event.toolCall };
    case 'tool_end':
      return { ...draft, toolCalls: [...draft.toolCalls, event.toolCall], runningTool: null };
    default:
      return draft;
  }
};

const loadConversation = (): AssistantConversationItem[] => {
  try {
    const value = sessionStorage.getItem(StorageKey);
    return value ? (JSON.parse(value) as AssistantConversationItem[]) : [];
  } catch {
    return [];
  }
};

const AssistantView: React.FC = () => {
  const snackbar = useSnackbar();
  const chatMutation = useAssistantChat();
  const [conversation, setConversation] = useState<AssistantConversationItem[]>(loadConversation);
  const [draft, setDraft] = useState<AnswerDraft>(EmptyDraft);
  const [text, setText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    sessionStorage.setItem(StorageKey, JSON.stringify(conversation));
  }, [conversation]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [conversation.length, chatMutation.isPending, draft]);

  // Leaving the page stops the answer: nobody would read it.
  useEffect(() => () => abortRef.current?.abort(), []);

  const send = async (value: string) => {
    const content = value.trim();
    if (!content || chatMutation.isPending) return;

    const withQuestion: AssistantConversationItem[] = [...conversation, { role: 'user', content }];
    const controller = new AbortController();
    abortRef.current = controller;
    setConversation(withQuestion);
    setDraft(EmptyDraft);
    setText('');
    try {
      const result = await chatMutation.mutateAsync({
        // Only role and text go back to the server, not the tool calls of the previous answers.
        request: {
          messages: withQuestion.map(({ role, content: messageContent }) => ({ role, content: messageContent })),
        },
        onEvent: (event) => setDraft((current) => applyEvent(current, event)),
        signal: controller.signal,
      });
      setConversation([...withQuestion, { ...result.message, toolCalls: result.toolCalls, actions: result.actions }]);
    } catch (error) {
      // Give the question back, so it can be sent again or changed.
      setConversation(conversation);
      setText(content);
      if (!controller.signal.aborted) {
        snackbar.error(
          error instanceof AssistantChatStreamError
            ? error.message
            : getApiErrorMessage(error, 'L’assistente non ha risposto. Riprova.'),
        );
      }
    } finally {
      abortRef.current = null;
      setDraft(EmptyDraft);
    }
  };

  const stop = () => abortRef.current?.abort();

  // Kept with the conversation, so the card still says "sent" after a page change or reload.
  const markActionSent = (itemIndex: number, actionIndex: number, recipients: string[]) =>
    setConversation((current) =>
      current.map((item, index) =>
        index === itemIndex
          ? {
              ...item,
              actions: item.actions?.map((action, i) =>
                i === actionIndex ? { ...action, sentTo: recipients } : action,
              ),
            }
          : item,
      ),
    );

  const restart = () => {
    setConversation([]);
    setText('');
  };

  const showDraft = chatMutation.isPending && (draft.content !== '' || draft.toolCalls.length > 0);
  const status = draft.runningTool
    ? `${getAssistantToolLabel(draft.runningTool.name)}…`
    : draft.content
      ? null
      : 'Sto pensando…';

  return (
    <PageContainer sx={{ height: '100%', minHeight: 0, gap: 2 }}>
      <ListPageHeader
        title="Assistente AI"
        endActions={
          <Button
            variant="outlined"
            startIcon={<RestartAlt />}
            onClick={restart}
            disabled={!conversation.length || chatMutation.isPending}
          >
            Nuova conversazione
          </Button>
        }
      />

      <Box
        ref={scrollRef}
        sx={{
          flexGrow: 1,
          minHeight: 240,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          p: 2,
          borderRadius: 2,
          bgcolor: 'grey.50',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        {conversation.length === 0 ? (
          <Stack sx={{ alignItems: 'center', textAlign: 'center', gap: 2, m: 'auto', maxWidth: 520 }}>
            <AutoAwesomeOutlined color="primary" sx={{ fontSize: 40 }} />
            <Typography variant="h6">Chiedi qualcosa sui dati di Aries</Typography>
            <Typography variant="body2" color="textSecondary">
              Per ora l’assistente può consultare clienti, fatture e scadenze e preparare l’invio di un estratto conto.
              Non modifica nulla e non invia niente da solo: l’estratto conto parte solo quando lo confermi.
            </Typography>
            <Stack sx={{ gap: 1, width: '100%' }}>
              {Suggestions.map((suggestion) => (
                <Button key={suggestion} variant="outlined" size="small" onClick={() => void send(suggestion)}>
                  {suggestion}
                </Button>
              ))}
            </Stack>
          </Stack>
        ) : (
          conversation.map((item, index) => (
            <AssistantMessageBubble
              key={index}
              item={item}
              onActionSent={(actionIndex, recipients) => markActionSent(index, actionIndex, recipients)}
            />
          ))
        )}
        {showDraft ? (
          <AssistantMessageBubble item={{ role: 'assistant', content: draft.content, toolCalls: draft.toolCalls }} />
        ) : null}
        {chatMutation.isPending && status ? (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
            <CircularProgress size={16} />
            <Typography variant="body2">{status}</Typography>
          </Stack>
        ) : null}
      </Box>

      <Stack spacing={0.5}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-end' }}>
          <TextField
            fullWidth
            multiline
            maxRows={6}
            size="small"
            placeholder="Scrivi una domanda"
            value={text}
            disabled={chatMutation.isPending}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter goes to a new line.
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send(text);
              }
            }}
            slotProps={{ htmlInput: { maxLength: MaxMessageLength } }}
          />
          {chatMutation.isPending ? (
            <Button variant="outlined" onClick={stop} sx={{ minWidth: 0, px: 2, height: 40 }} aria-label="Interrompi">
              <Stop fontSize="small" />
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={() => void send(text)}
              disabled={!text.trim()}
              sx={{ minWidth: 0, px: 2, height: 40 }}
              aria-label="Invia"
            >
              <Send fontSize="small" />
            </Button>
          )}
        </Stack>
        <Typography variant="caption" color="textSecondary">
          L’assistente può sbagliare: controlla i dati importanti nelle pagine di Aries. Le domande e i dati consultati
          vengono inviati al servizio AI configurato per questa installazione.
        </Typography>
      </Stack>
    </PageContainer>
  );
};

export default AssistantView;
