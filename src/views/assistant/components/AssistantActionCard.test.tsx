import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalProvider } from '~/modals/Modal';
import { sendCustomerInvoicesStatement } from '~/proxies/aries-proxy/api/customers';
import { sendEmail } from '~/proxies/aries-proxy/api/emails';
import { createSystemSubscriptionCampaignRequest } from '~/proxies/aries-proxy/api/systems';
import { AssistantAction } from '~/types/aries-proxy/assistant';
import { EmailStatusId } from '~/types/aries-proxy/emails';
import AssistantActionCard from './AssistantActionCard';

vi.mock('~/proxies/aries-proxy/api/emails', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendEmail: vi.fn(),
}));
vi.mock('~/proxies/aries-proxy/api/customers', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  sendCustomerInvoicesStatement: vi.fn(() =>
    Promise.resolve({ data: { recipients: ['amministrazione@rossi.it'], campaignDispatchIds: [1] } }),
  ),
}));
vi.mock('~/proxies/aries-proxy/api/systems', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createSystemSubscriptionCampaignRequest: vi.fn(() => Promise.resolve({ data: undefined })),
}));

const emailAction: AssistantAction = {
  type: 'send_email',
  email: {
    customerId: 5,
    customerName: 'ROSSI SRL',
    senderId: 10,
    senderName: 'Mario',
    senderAddress: 'mario@example.com',
    to: ['info@rossi.it'],
    subject: 'Intervento',
    body: 'Buongiorno,\nconfermiamo l’intervento.',
    signature: 'Cordiali saluti\nMario',
    readConfirmation: false,
    unknownRecipients: [],
    customerContacts: [],
    canSend: true,
    reason: null,
  },
};

const campaignAction: AssistantAction = {
  type: 'send_subscription_campaign',
  subscriptionCampaign: {
    systemId: 7,
    systemDescription: 'ANTIFURTO',
    customerId: 5,
    customerName: 'ROSSI SRL',
    campaignId: 3,
    campaignName: 'Abbonamenti 2027',
    campaigns: [{ id: 3, name: 'Abbonamenti 2027', whatsappEnabled: false }],
    maintenanceCount: 2,
    maintenancePrice: 90,
    proposedMaintenanceCount: 2,
    proposedMaintenancePrice: 90,
    hasCurrentSubscription: false,
    activeCampaignCount: 1,
    recipientEmail: 'info@rossi.it',
    emailContacts: [],
    phoneContacts: [],
    warnings: ['Per questo impianto c’è già una proposta di abbonamento in corso.'],
    canSend: true,
    reason: null,
  },
};

const renderCard = (action: AssistantAction, onSent = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ModalProvider>
        <AssistantActionCard action={action} onSent={onSent} />
      </ModalProvider>
    </QueryClientProvider>,
  );
  return onSent;
};

describe('AssistantActionCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the email with the signature and sends it with the signature under the text', async () => {
    vi.mocked(sendEmail).mockResolvedValue({ data: { emails: [{ statusId: EmailStatusId.Sent }] } } as never);
    const onSent = renderCard(emailAction);

    expect(screen.getByText('Intervento')).toBeTruthy();
    expect(screen.getByText(/Cordiali saluti/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Invia email' }));

    await waitFor(() => expect(onSent).toHaveBeenCalledWith(['info@rossi.it']));
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        senderId: 10,
        to: 'info@rossi.it',
        subject: 'Intervento',
        body: 'Buongiorno,\nconfermiamo l’intervento.\n\nCordiali saluti\nMario',
      }),
      [],
    );
  });

  it('keeps the button and shows the reason when the mail server refuses the email', async () => {
    vi.mocked(sendEmail).mockResolvedValue({
      data: { emails: [{ statusId: EmailStatusId.Failed, errorMessage: 'Casella piena' }] },
    } as never);
    const onSent = renderCard(emailAction);

    await userEvent.click(screen.getByRole('button', { name: 'Invia email' }));

    expect(await screen.findByText('Casella piena')).toBeTruthy();
    expect(onSent).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Invia email' })).toBeTruthy();
  });

  it('shows the sent email without buttons', () => {
    renderCard({ ...emailAction, sentTo: ['info@rossi.it'] });

    expect(screen.queryByRole('button', { name: 'Invia email' })).toBeNull();
    expect(screen.getByText(/Inviata/)).toBeTruthy();
  });

  it('creates the subscription proposal with the data of the summary', async () => {
    const onSent = renderCard(campaignAction);

    expect(screen.getByText(/già una proposta/)).toBeTruthy();
    expect(screen.getByText(/proposta di Aries/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Invia proposta' }));

    await waitFor(() => expect(onSent).toHaveBeenCalledWith(['info@rossi.it']));
    expect(createSystemSubscriptionCampaignRequest).toHaveBeenCalledWith(7, {
      campaignId: 3,
      maintenanceCount: 2,
      maintenancePrice: 90,
      recipientEmail: 'info@rossi.it',
      recipientPhone: undefined,
    });
  });

  it('creates the new billing contact together with the statement send', async () => {
    const onSent = renderCard({
      type: 'send_customer_statement',
      customerStatement: {
        customerId: 5,
        customerName: 'ROSSI SRL',
        recipients: ['amministrazione@rossi.it'],
        unsubscribedRecipients: [],
        totalAmount: 100,
        expiredAmount: 100,
        expiringAmount: 0,
        alreadySentThisMonth: false,
        contactsWithEmail: [],
        newBillingContactEmail: 'amministrazione@rossi.it',
        newBillingContactName: 'Amministrazione',
        canSend: true,
        reason: null,
      },
    });

    expect(screen.getByText(/Verrà creato il contatto di fatturazione Amministrazione/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Crea contatto di fatturazione e invia' }));

    await waitFor(() => expect(onSent).toHaveBeenCalledWith(['amministrazione@rossi.it']));
    expect(sendCustomerInvoicesStatement).toHaveBeenCalledWith(5, {
      billingContactId: undefined,
      newBillingContactEmail: 'amministrazione@rossi.it',
      newBillingContactName: 'Amministrazione',
    });
  });
});
