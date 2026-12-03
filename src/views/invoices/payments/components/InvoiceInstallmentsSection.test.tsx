import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalProvider } from '~/modals/Modal';
import {
  getInvoiceInstallment,
  recordInvoiceReminder,
  saveInvoicePrepayment,
  searchInvoiceInstallments,
} from '~/proxies/aries-proxy/api/invoice-installments';
import { InvoiceInstallment } from '~/types/aries-proxy/invoice-installments';
import InvoiceInstallmentsSection from './InvoiceInstallmentsSection';

vi.mock('~/proxies/aries-proxy/api/invoice-installments', () => ({
  deleteInstallmentContact: vi.fn(),
  deleteInvoicePrepayment: vi.fn(),
  getInvoiceInstallment: vi.fn(),
  getInvoiceInstallmentsMetadata: vi.fn(),
  getInvoiceInstallmentsTotals: vi.fn(),
  getInvoicePaymentChannels: vi.fn(() => Promise.resolve({ data: { channels: [{ id: 1, name: 'TELEFONO' }] } })),
  printInvoiceReminder: vi.fn(),
  recordInvoiceReminder: vi.fn(() => Promise.resolve({})),
  saveInstallmentContact: vi.fn(),
  saveInvoicePrepayment: vi.fn(() => Promise.resolve({})),
  searchInvoiceInstallments: vi.fn(),
  setInvoiceInstallmentState: vi.fn(),
  setInvoicePaymentCondition: vi.fn(),
}));
vi.mock('~/proxies/aries-proxy/api/payment-types', () => ({
  getPaymentTypes: vi.fn(() => Promise.resolve({ data: { paymentTypes: [{ id: 2, name: 'BONIFICO' }] } })),
}));
vi.mock('~/proxies/aries-proxy/users', () => ({
  useModulePermission: () => ({ permission: { canEdit: true, canPrint: true, canInsert: true } }),
}));

const installment: InvoiceInstallment = {
  invoiceId: 12,
  invoiceYear: 2026,
  paymentId: 20260331,
  invoiceDate: 1769817600,
  customerId: 5,
  customerName: 'ROSSI SRL',
  dueDate: 1774915200,
  paymentConditionId: 3,
  paymentCondition: 'BONIFICO 60 GG',
  isTemporaryCondition: false,
  paymentTypeId: 2,
  paymentType: 'BONIFICO',
  invoiceTotal: 122,
  amount: 122,
  prepaymentsAmount: 22,
  remainingAmount: 100,
  paidAt: null,
  isOverdue: true,
  unsolved: false,
  remindersCount: 1,
  communicationsCount: 0,
};

const key = { invoiceId: 12, invoiceYear: 2026, paymentId: 20260331 };

const renderSection = (disabledReason?: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ModalProvider>
        <InvoiceInstallmentsSection
          year={2026}
          id={12}
          customerId={5}
          customerName="ROSSI SRL"
          disabledReason={disabledReason}
        />
      </ModalProvider>
    </QueryClientProvider>,
  );

describe('InvoiceInstallmentsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(searchInvoiceInstallments).mockResolvedValue({
      data: { installments: [installment] },
    } as Awaited<ReturnType<typeof searchInvoiceInstallments>>);
    vi.mocked(getInvoiceInstallment).mockResolvedValue({
      data: { installment, prepayments: [], communications: [], reminders: [] },
    } as unknown as Awaited<ReturnType<typeof getInvoiceInstallment>>);
  });

  it('blocks the payments while the editor has changes', async () => {
    renderSection('Salva prima');
    expect(await screen.findByText('Scaduta')).toBeTruthy();
    expect(screen.getByText('Salva prima')).toBeTruthy();
    expect(screen.queryByText('Registra pagamento')).toBeNull();
  });

  it('adds a prepayment from the detail', async () => {
    const user = userEvent.setup();
    renderSection();
    await user.click(await screen.findByLabelText('Altre azioni'));
    await user.click(await screen.findByText('Acconti, comunicazioni e solleciti'));
    await user.click((await screen.findAllByText('Aggiungi'))[0]!);
    await user.click(screen.getByLabelText('Tipo pagamento'));
    await user.click(await screen.findByRole('option', { name: 'BONIFICO' }));
    await user.type(screen.getByLabelText('Importo'), '1.050,50');
    await user.click(screen.getByText('Salva'));
    await waitFor(() =>
      expect(saveInvoicePrepayment).toHaveBeenCalledWith(
        key,
        0,
        expect.objectContaining({ amount: 1050.5, paymentTypeId: 2 }),
      ),
    );
  });

  it('records a reminder without email for the overdue installments', async () => {
    const user = userEvent.setup();
    renderSection();
    await user.click(await screen.findByText('Sollecita'));
    await user.click(await screen.findByLabelText('Tramite'));
    await user.click(await screen.findByRole('option', { name: 'TELEFONO' }));
    await user.click(screen.getByText('Registra senza email'));
    await waitFor(() => expect(recordInvoiceReminder).toHaveBeenCalled());
    expect(vi.mocked(recordInvoiceReminder).mock.calls[0]![0]).toMatchObject({ installments: [key], channelId: 1 });
  });
});
