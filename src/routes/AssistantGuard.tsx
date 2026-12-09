import { ReactNode } from 'react';
import { Alert } from '@mui/material';
import PageContainer from '~/components/Layout/PageContainer';
import LoadingScreen from '~/components/Loading/LoadingScreen';
import { useAssistantStatus } from '~/proxies/aries-proxy/assistant';

/** Shows the assistant only when it is active for the company and the user has the role "AI Assistant". */
export const AssistantGuard: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { data: status, isLoading } = useAssistantStatus();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (!status?.available) {
    return (
      <PageContainer>
        <Alert severity="warning">
          {status && !status.enabled
            ? 'L’assistente AI non è attivo per questa azienda.'
            : 'Non hai accesso all’assistente AI: chiedilo a un amministratore (ruolo "AI Assistant").'}
        </Alert>
      </PageContainer>
    );
  }

  return <>{children}</>;
};
