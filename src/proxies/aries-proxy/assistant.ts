import { useMutation } from '@tanstack/react-query';
import { isCancel } from 'axios';
import useExceptionLogger from '~/hooks/useExceptionLogger';

import { streamAssistantChat } from './api/assistant';
import { AssistantChatEvent, AssistantChatRequest } from '~/types/aries-proxy/assistant';

export interface AssistantChatVariables {
  request: AssistantChatRequest;
  onEvent: (event: AssistantChatEvent) => void;
  signal?: AbortSignal;
}

export const useAssistantChat = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: ({ request, onEvent, signal }: AssistantChatVariables) => streamAssistantChat(request, onEvent, signal),
    onError: (err) => {
      // Stopped by the user: not an error.
      if (!isCancel(err) && !(err instanceof DOMException && err.name === 'AbortError')) {
        exceptionLogger.captureException(err);
      }
    },
  });
};
