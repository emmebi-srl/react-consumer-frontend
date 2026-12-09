import { isAxiosError } from 'axios';
import ariesServicesClient from '~/clients/aries-services-client';
import { apiObjToJsonObj } from '~/utils/obj-mapper';
import { readServerSentEvents } from '~/utils/sse-utils';

import {
  AssistantChatEvent,
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantConversation,
  AssistantConversationDetail,
  AssistantConversationList,
  AssistantConversationMessage,
  AssistantStatus,
} from '~/types/aries-proxy/assistant';

/** The answer failed after the stream had started; the message is for the user. */
export class AssistantChatStreamError extends Error {}

/**
 * Answers the last user message (it can take a while: the assistant may search several times), calling onEvent for
 * every event while the answer is built. Goes through the shared client (token, refresh on 401) with the fetch
 * adapter, the only one that can read the body as it arrives.
 * Errors before the stream starts are the usual axios errors with the 400 `{ message }`; errors after it are
 * AssistantChatStreamError.
 */
export const streamAssistantChat = async (
  data: AssistantChatRequest,
  onEvent: (event: AssistantChatEvent) => void,
  signal?: AbortSignal,
): Promise<AssistantChatResponse> => {
  let body: ReadableStream<Uint8Array>;
  try {
    const response = await ariesServicesClient.post<ReadableStream<Uint8Array>>('assistant/chat/stream', data, {
      adapter: 'fetch',
      responseType: 'stream',
      headers: { Accept: 'text/event-stream' },
      signal,
    });
    body = response.data;
  } catch (error) {
    // The error body is a stream too: read it, so getApiErrorMessage finds the message.
    if (isAxiosError(error) && error.response?.data instanceof ReadableStream) {
      const text = await new Response(error.response.data).text();
      try {
        error.response.data = apiObjToJsonObj(JSON.parse(text));
      } catch {
        error.response.data = text;
      }
    }
    throw error;
  }

  let result: AssistantChatResponse | undefined;
  await readServerSentEvents(body, (eventData) => {
    const event = apiObjToJsonObj(JSON.parse(eventData)) as AssistantChatEvent;
    if (event.type === 'error') throw new AssistantChatStreamError(event.message);
    if (event.type === 'done') result = event.response;
    onEvent(event);
  });

  if (!result) throw new AssistantChatStreamError('La risposta si è interrotta. Riprova.');
  return result;
};

// Saved conversations of the user

export const getAssistantStatus = () => ariesServicesClient.get<AssistantStatus>('assistant/status');

export const getAssistantConversations = () =>
  ariesServicesClient.get<AssistantConversationList>('assistant/conversations');

export const getAssistantConversation = (id: number) =>
  ariesServicesClient.get<AssistantConversationDetail>(`assistant/conversations/${id}`);

export const renameAssistantConversation = (id: number, title: string) =>
  ariesServicesClient.put<AssistantConversation>(`assistant/conversations/${id}/title`, { title });

/** Also deletes its sessions on the AI service: fails (and keeps the conversation) if the service can't. */
export const deleteAssistantConversation = (id: number) => ariesServicesClient.delete(`assistant/conversations/${id}`);

export const markAssistantActionSent = (id: number, messageId: number, actionIndex: number, recipients: string[]) =>
  ariesServicesClient.post<AssistantConversationMessage>(
    `assistant/conversations/${id}/messages/${messageId}/actions/${actionIndex}/sent`,
    { recipients },
  );
