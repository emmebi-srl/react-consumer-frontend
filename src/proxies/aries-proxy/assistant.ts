import { useMutation, useQuery } from '@tanstack/react-query';
import { isCancel } from 'axios';
import queryClient from '~/clients/query-client';
import useExceptionLogger from '~/hooks/useExceptionLogger';

import {
  deleteAssistantConversation,
  getAssistantConversation,
  getAssistantConversations,
  markAssistantActionSent,
  renameAssistantConversation,
  streamAssistantChat,
  getAssistantStatus,
} from './api/assistant';
import {
  AssistantChatEvent,
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantConversation,
  AssistantConversationDetail,
  AssistantConversationList,
} from '~/types/aries-proxy/assistant';

export const AssistantQueryKeys = {
  status: ['assistant', 'status'] as const,
  list: ['assistant', 'conversations'] as const,
  detail: (id: number) => ['assistant', 'conversations', id] as const,
};

export interface AssistantChatVariables {
  request: AssistantChatRequest;
  onEvent: (event: AssistantChatEvent) => void;
  signal?: AbortSignal;
}

/** Puts the new question and answer in the cached conversation, so it is shown without reading it again. */
const addTurnToCache = (request: AssistantChatRequest, response: AssistantChatResponse) => {
  const now = Math.floor(Date.now() / 1000);
  queryClient.setQueryData<AssistantConversationDetail>(AssistantQueryKeys.detail(response.conversation.id), (old) => ({
    // Only these fields: the dates of the stream are not unix timestamps.
    conversation: {
      id: response.conversation.id,
      title: response.conversation.title,
      isTitleManual: response.conversation.isTitleManual,
      createdAt: old?.conversation.createdAt ?? now,
      updatedAt: now,
    },
    messages: [
      ...(old?.messages ?? []),
      { id: response.questionMessageId, role: 'user', content: request.content, toolCalls: [], actions: [] },
      {
        id: response.messageId,
        role: 'assistant',
        content: response.message.content,
        toolCalls: response.toolCalls,
        actions: response.actions,
      },
    ],
  }));
  void queryClient.invalidateQueries({ queryKey: AssistantQueryKeys.list, exact: true });
};

export const useAssistantChat = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: ({ request, onEvent, signal }: AssistantChatVariables) => streamAssistantChat(request, onEvent, signal),
    onSuccess: (response, { request }) => addTurnToCache(request, response),
    onError: (err) => {
      // Stopped by the user: not an error.
      if (!isCancel(err) && !(err instanceof DOMException && err.name === 'AbortError')) {
        exceptionLogger.captureException(err);
      }
    },
  });
};

/** Whether the user can use the assistant (company configuration + role "AI Assistant"). */
export const useAssistantStatus = () =>
  useQuery({
    queryKey: AssistantQueryKeys.status,
    queryFn: async () => (await getAssistantStatus()).data,
    staleTime: 5 * 60 * 1000,
  });

export const useAssistantConversations = () =>
  useQuery({
    queryKey: AssistantQueryKeys.list,
    queryFn: async () => (await getAssistantConversations()).data,
  });

export const useAssistantConversation = (id: number | undefined) =>
  useQuery({
    queryKey: AssistantQueryKeys.detail(id ?? 0),
    queryFn: async () => (await getAssistantConversation(id ?? 0)).data,
    enabled: !!id,
    // The cache already has every answer received in this page: no need to read it again.
    staleTime: Infinity,
  });

const updateConversationInCaches = (conversation: AssistantConversation) => {
  queryClient.setQueryData<AssistantConversationDetail>(AssistantQueryKeys.detail(conversation.id), (old) =>
    old ? { ...old, conversation } : old,
  );
  queryClient.setQueryData<AssistantConversationList>(AssistantQueryKeys.list, (old) =>
    old ? { conversations: old.conversations.map((item) => (item.id === conversation.id ? conversation : item)) } : old,
  );
};

export const useRenameAssistantConversation = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: async ({ id, title }: { id: number; title: string }) =>
      (await renameAssistantConversation(id, title)).data,
    onSuccess: updateConversationInCaches,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: { data } }),
  });
};

export const useDeleteAssistantConversation = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: async (id: number) => {
      await deleteAssistantConversation(id);
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<AssistantConversationList>(AssistantQueryKeys.list, (old) =>
        old ? { conversations: old.conversations.filter((item) => item.id !== id) } : old,
      );
      queryClient.removeQueries({ queryKey: AssistantQueryKeys.detail(id) });
    },
    onError: (err, id) => exceptionLogger.captureException(err, { extra: { id } }),
  });
};

export const useMarkAssistantActionSent = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: async (variables: { id: number; messageId: number; actionIndex: number; recipients: string[] }) =>
      (await markAssistantActionSent(variables.id, variables.messageId, variables.actionIndex, variables.recipients))
        .data,
    // Right away, before the server answers: the statement is already queued, the button must not offer it again.
    onMutate: ({ id, messageId, actionIndex, recipients }) =>
      queryClient.setQueryData<AssistantConversationDetail>(AssistantQueryKeys.detail(id), (old) =>
        old
          ? {
              ...old,
              messages: old.messages.map((item) =>
                item.id === messageId
                  ? {
                      ...item,
                      actions: item.actions.map((action, index) =>
                        index === actionIndex ? { ...action, sentTo: recipients } : action,
                      ),
                    }
                  : item,
              ),
            }
          : old,
      ),
    onSuccess: (message, { id }) =>
      queryClient.setQueryData<AssistantConversationDetail>(AssistantQueryKeys.detail(id), (old) =>
        old ? { ...old, messages: old.messages.map((item) => (item.id === message.id ? message : item)) } : old,
      ),
    onError: (err, data) => exceptionLogger.captureException(err, { extra: { data } }),
  });
};
