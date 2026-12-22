import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import { AriesModule } from '~/types/aries-proxy/users';
import DeadlineItemMenu from './DeadlineItemMenu';
import MaterialReplacementModal from './MaterialReplacementModal';
import DeadlineReminderModal from './DeadlineReminderModal';

const showModalMock = vi.fn<(options: unknown) => Promise<{ action: string }>>(() =>
  Promise.resolve({ action: 'CLOSE' }),
);
vi.mock('~/modals/Modal', () => ({ useModal: () => ({ showModal: showModalMock }) }));

const permissions = { systems: true, tickets: true };
vi.mock('~/proxies/aries-proxy/users', () => ({
  useModulePermission: (module: unknown) => ({
    permission: { canEdit: module === AriesModule.Systems ? permissions.systems : permissions.tickets },
  }),
}));

const material: DashboardTimelineItem = {
  id: 2000003,
  type: 'expiring-material',
  typeLabel: 'Materiale in scadenza',
  title: 'Batteria',
  dueDate: 0,
  customerId: 10,
  customerName: 'Cliente',
  systemId: 20,
  isOpen: true,
  productCode: 'BATT',
  position: 3,
  quantity: 2,
};

const renderMenu = (item: DashboardTimelineItem, onClose = vi.fn()) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DeadlineItemMenu anchor={{ anchorPosition: { left: 10, top: 10 } }} item={item} onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('DeadlineItemMenu', () => {
  beforeEach(() => {
    showModalMock.mockClear();
    permissions.systems = true;
    permissions.tickets = true;
  });

  it('opens the reminder editor', () => {
    const onClose = vi.fn();
    renderMenu(material, onClose);

    fireEvent.click(screen.getByText('Richiedi invio promemoria…'));

    expect(onClose).toHaveBeenCalled();
    expect(showModalMock).toHaveBeenCalledWith({ component: DeadlineReminderModal, props: { item: material } });
  });

  it('opens the closing of the kind of the deadline', () => {
    renderMenu(material);

    fireEvent.click(screen.getByText('Segna come sostituito…'));

    expect(showModalMock).toHaveBeenCalledWith({ component: MaterialReplacementModal, props: { item: material } });
  });

  it('does not close a deadline already closed', () => {
    renderMenu({ ...material, isOpen: false });

    expect(screen.getByText('Già chiusa')).toBeTruthy();
    expect(screen.getByText('Segna come sostituito…').closest('li')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('closes tickets with the tickets permission only', () => {
    permissions.systems = false;
    renderMenu({ ...material, type: 'expiring-ticket', id: 7 });

    expect(screen.queryByText('Richiedi invio promemoria…')).toBeNull();
    expect(screen.getByText('Chiudi ticket…')).toBeTruthy();
    expect(screen.getByText('Apri ticket')).toBeTruthy();
    expect(screen.getByText('Vai al cliente')).toBeTruthy();
  });
});
