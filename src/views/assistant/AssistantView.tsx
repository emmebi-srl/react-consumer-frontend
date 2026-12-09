import { useEffect, useRef, useState } from 'react';
import { AutoAwesomeOutlined, History, Send, Stop } from '@mui/icons-material';
import {
  Box,
  Button,
  CircularProgress,
  Drawer,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import ListPageHeader from '~/components/Layout/ListPageHeader';
import PageContainer from '~/components/Layout/PageContainer';
import useSnackbar from '~/hooks/useSnackbar';
import {
  useAssistantChat,
  useAssistantConversation,
  useMarkAssistantActionSent,
} from '~/proxies/aries-proxy/assistant';
import { AssistantChatStreamError } from '~/proxies/aries-proxy/api/assistant';
import { AssistantChatEvent, AssistantToolCall } from '~/types/aries-proxy/assistant';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import AssistantConversationList from './components/AssistantConversationList';
import AssistantConversationTitle from './components/AssistantConversationTitle';
import AssistantMessageBubble from './components/AssistantMessageBubble';
import { getAssistantToolLabel } from './assistantToolLabels';

/** Same limit as the server for a message. */
const MaxMessageLength = 8000;

/** The open conversation, in the address: it survives reloads and can be bookmarked. */
const ConversationParam = 'c';

/** Where the conversation was kept before it was saved on the server. */
const LegacyStorageKey = 'aries-assistant-conversation';

/** One per kind of thing the assistant can do: data, customer overview, charts, the three prepared sends. */
const Suggestions = [
  'Fammi il prospetto del cliente Rossi: è affidabile?',
  'Quali fatture sono scadute e non ancora pagate?',
  'Fammi un grafico dei 10 clienti con più scaduto',
  'Scrivi un’email al cliente Rossi per fissare l’intervento',
  'Prepara una proposta di abbonamento per un impianto del cliente Rossi',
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

const AssistantView: React.FC = () => {
  const snackbar = useSnackbar();
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down('md'));
  const [searchParams, setSearchParams] = useSearchParams();
  const conversationId = Number(searchParams.get(ConversationParam)) || undefined;

  const conversationQuery = useAssistantConversation(conversationId);
  const chatMutation = useAssistantChat();
  const markActionSentMutation = useMarkAssistantActionSent();
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [draft, setDraft] = useState<AnswerDraft>(EmptyDraft);
  const [text, setText] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const conversation = conversationQuery.data?.conversation;
  const messages = conversationId ? (conversationQuery.data?.messages ?? []) : [];

  useEffect(() => sessionStorage.removeItem(LegacyStorageKey), []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [conversationId, messages.length, pendingQuestion, draft]);

  // Leaving the page stops the answer: nobody would read it.
  useEffect(() => () => abortRef.current?.abort(), []);

  const openConversation = (id: number | undefined) => {
    setListOpen(false);
    setText('');
    setSearchParams(id ? { [ConversationParam]: String(id) } : {});
  };

  const send = async (value: string) => {
    const content = value.trim();
    if (!content || chatMutation.isPending) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setPendingQuestion(content);
    setDraft(EmptyDraft);
    setText('');
    try {
      const result = await chatMutation.mutateAsync({
        request: { conversationId, content },
        onEvent: (event) => setDraft((current) => applyEvent(current, event)),
        signal: controller.signal,
      });
      // The first answer creates the conversation: open it (the cache already has its messages).
      if (!conversationId) setSearchParams({ [ConversationParam]: String(result.conversation.id) }, { replace: true });
    } catch (error) {
      // Not saved: give the question back, so it can be sent again or changed.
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
      setPendingQuestion(null);
      setDraft(EmptyDraft);
    }
  };

  const stop = () => abortRef.current?.abort();

  // Saved with the conversation, so the card still says "sent" when it is opened again.
  const markActionSent = (messageId: number, actionIndex: number, recipients: string[]) => {
    if (!conversationId) return;
    markActionSentMutation.mutate(
      { id: conversationId, messageId, actionIndex, recipients },
      {
        onError: () =>
          snackbar.warning(
            'L’estratto conto è in coda, ma non sono riuscito a segnarlo come inviato nella conversazione.',
          ),
      },
    );
  };

  const isPending = chatMutation.isPending;
  const showDraft = isPending && (draft.content !== '' || draft.toolCalls.length > 0);
  const status = draft.runningTool
    ? `${getAssistantToolLabel(draft.runningTool.name)}…`
    : draft.content
      ? null
      : 'Sto pensando…';
  const isEmpty = messages.length === 0 && pendingQuestion === null;

  const list = (
    <AssistantConversationList
      selectedId={conversationId}
      disabled={isPending}
      onSelect={openConversation}
      onNew={() => openConversation(undefined)}
      onDeleted={(id) => {
        if (id === conversationId) openConversation(undefined);
      }}
    />
  );

  const renderBody = () => {
    if (conversationId && conversationQuery.isPending) {
      return (
        <Stack sx={{ m: 'auto' }}>
          <CircularProgress size={28} />
        </Stack>
      );
    }
    if (conversationId && conversationQuery.isError) {
      return (
        <Stack sx={{ alignItems: 'center', textAlign: 'center', gap: 2, m: 'auto' }}>
          <Typography variant="body2" color="textSecondary">
            {getApiErrorMessage(conversationQuery.error, 'Non è stato possibile aprire la conversazione.')}
          </Typography>
          <Button variant="outlined" onClick={() => openConversation(undefined)}>
            Nuova conversazione
          </Button>
        </Stack>
      );
    }
    if (isEmpty) {
      return (
        <Stack sx={{ alignItems: 'center', textAlign: 'center', gap: 2, m: 'auto', maxWidth: 640 }}>
          <AutoAwesomeOutlined color="primary" sx={{ fontSize: 40 }} />
          <Typography variant="h6">Chiedi qualcosa sui dati di Aries</Typography>
          <Typography variant="body2" color="textSecondary">
            Consulta clienti, fatture e pagamenti, impianti e controlli periodici, ticket, rapporti, resoconti e
            preventivi, fa il prospetto di un cliente e disegna grafici. Può preparare email, proposte di abbonamento ed
            estratti conto: non modifica nulla e non invia niente finché non premi il pulsante di conferma.
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1, width: '100%' }}>
            {Suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                variant="outlined"
                size="small"
                sx={{ textTransform: 'none', justifyContent: 'flex-start', textAlign: 'left', py: 1 }}
                onClick={() => void send(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </Box>
        </Stack>
      );
    }
    return (
      <>
        {messages.map((message) => (
          <AssistantMessageBubble
            key={message.id}
            item={message}
            onActionSent={(actionIndex, recipients) => markActionSent(message.id, actionIndex, recipients)}
          />
        ))}
        {pendingQuestion !== null ? <AssistantMessageBubble item={{ role: 'user', content: pendingQuestion }} /> : null}
        {showDraft ? (
          <AssistantMessageBubble
            item={{ role: 'assistant', content: draft.content, toolCalls: draft.toolCalls }}
            isStreaming
          />
        ) : null}
        {isPending && status ? (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
            <CircularProgress size={16} />
            <Typography variant="body2">{status}</Typography>
          </Stack>
        ) : null}
      </>
    );
  };

  return (
    <PageContainer sx={{ height: '100%', minHeight: 0, gap: 2 }}>
      <ListPageHeader
        title="Assistente AI"
        endActions={
          isNarrow ? (
            <Button variant="outlined" startIcon={<History />} onClick={() => setListOpen(true)}>
              Conversazioni
            </Button>
          ) : null
        }
      />

      <Stack direction="row" sx={{ flexGrow: 1, minHeight: 0, gap: 2 }}>
        {isNarrow ? (
          <Drawer anchor="left" open={listOpen} onClose={() => setListOpen(false)}>
            <Box sx={{ width: 300, height: '100%', p: 2 }}>{list}</Box>
          </Drawer>
        ) : (
          <Box sx={{ width: 280, flexShrink: 0, minHeight: 0 }}>{list}</Box>
        )}

        <Stack sx={{ flexGrow: 1, minWidth: 0, minHeight: 0, gap: 1 }}>
          {conversation ? <AssistantConversationTitle conversation={conversation} /> : null}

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
            {renderBody()}
          </Box>

          <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-end' }}>
            <TextField
              fullWidth
              multiline
              maxRows={6}
              size="small"
              placeholder="Scrivi una domanda"
              value={text}
              disabled={isPending || (!!conversationId && !conversationQuery.isSuccess)}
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
            {isPending ? (
              <Button variant="outlined" onClick={stop} sx={{ minWidth: 0, px: 2, height: 40 }} aria-label="Interrompi">
                <Stop fontSize="small" />
              </Button>
            ) : (
              <Button
                variant="contained"
                onClick={() => void send(text)}
                disabled={!text.trim() || (!!conversationId && !conversationQuery.isSuccess)}
                sx={{ minWidth: 0, px: 2, height: 40 }}
                aria-label="Invia"
              >
                <Send fontSize="small" />
              </Button>
            )}
          </Stack>
        </Stack>
      </Stack>
    </PageContainer>
  );
};

export default AssistantView;
