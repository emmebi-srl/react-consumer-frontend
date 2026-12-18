import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdICoopStatus } from '~/types/aries-proxy/invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import SdICoopHealthBanner from './SdICoopHealthBanner';

const useSdICoopStatusMock = vi.fn<() => { data?: SdICoopStatus }>();
const canEditSettings = { value: true };

vi.mock('~/proxies/aries-proxy/invoices', () => ({
  useSdICoopStatus: () => useSdICoopStatusMock(),
  useSaveSdICoopPortalCredentials: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSdICoopBulkDownloadFileToSign: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSendSignedSdICoopBulkDownload: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelSdICoopBulkDownload: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
const showModalMock = vi.fn(() => Promise.resolve({ action: 'SIGNED' }));
vi.mock('~/modals/Modal', () => ({ useModal: () => ({ showModal: showModalMock }) }));
const canEditInvoices = { value: true };
vi.mock('~/proxies/aries-proxy/users', () => ({
  useModulePermission: (module: unknown) => ({
    permission:
      module === AriesModule.Settings ? { canEdit: canEditSettings.value } : { canEdit: canEditInvoices.value },
  }),
}));

const DAY = 24 * 60 * 60;

const expiringStatus = (daysToPasswordExpiry: number): SdICoopStatus => ({
  enabled: true,
  serviceAvailable: true,
  portalDownload: {
    enabled: true,
    running: false,
    blocked: false,
    lastSuccessAt: Math.floor(Date.now() / 1000) - DAY,
    lastListed: 0,
    lastImported: 0,
    lastSkipped: 0,
    lastFailed: 0,
    credentials: {
      configured: true,
      userName: 'ARIESTEST',
      profile: 'Company',
      companyTaxCode: '00000000000',
      daysToPasswordExpiry,
      passwordExpiring: daysToPasswordExpiry <= 15,
    },
  },
});

const renderBanner = () =>
  render(
    <MemoryRouter>
      <SdICoopHealthBanner scope="received" />
    </MemoryRouter>,
  );

describe('SdICoopHealthBanner', () => {
  beforeEach(() => {
    canEditSettings.value = true;
    canEditInvoices.value = true;
    showModalMock.mockClear();
  });

  it('offers the quick password update over the supplier invoices when the password is expiring', () => {
    useSdICoopStatusMock.mockReturnValue({ data: expiringStatus(15) });
    renderBanner();
    expect(screen.getByText(/scade tra 15 giorni/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aggiorna password' }));
    expect(screen.getByText('Aggiorna password Fisconline/Entratel')).toBeTruthy();
    expect(screen.getByText('ARIESTEST')).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Salva e verifica' });
    expect(save.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText(/Nuova password/), { target: { value: 'Nuova-Di-Prova1' } });
    expect(save.hasAttribute('disabled')).toBe(false);
  });

  it('shows no update button before 15 days or without the settings permission', () => {
    useSdICoopStatusMock.mockReturnValue({ data: expiringStatus(16) });
    const { unmount } = renderBanner();
    expect(screen.queryByRole('button', { name: 'Aggiorna password' })).toBeNull();
    unmount();

    canEditSettings.value = false;
    useSdICoopStatusMock.mockReturnValue({ data: expiringStatus(5) });
    renderBanner();
    expect(screen.getByText(/scade tra 5 giorni/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aggiorna password' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Dettagli' })).toBeTruthy();
  });
});

const noCredentialsStatus = (lastSuccessAt?: number): SdICoopStatus => ({
  enabled: true,
  serviceAvailable: true,
  portalDownload: {
    enabled: true,
    running: false,
    blocked: false,
    lastListed: 0,
    lastImported: 0,
    lastSkipped: 0,
    lastFailed: 0,
    credentials: { configured: false },
  },
  bulkDownload: {
    enabled: true,
    running: false,
    lastSuccessAt,
    lastListed: 0,
    lastImported: 0,
    lastSkipped: 0,
    lastFailed: 0,
  },
});

describe('SdICoopHealthBanner without Fisconline/Entratel credentials', () => {
  beforeEach(() => {
    canEditInvoices.value = true;
    showModalMock.mockClear();
  });

  it('offers "Richiedi scarico" when the bulk download was never done, and opens the signature modal', () => {
    useSdICoopStatusMock.mockReturnValue({ data: noCredentialsStatus() });
    renderBanner();
    expect(screen.getByText(/Scarico massivo mai eseguito/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /credenziali/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Richiedi scarico' }));
    expect(showModalMock).toHaveBeenCalledTimes(1);
  });

  it('hides the button without the invoices edit permission and when the last download is recent', () => {
    canEditInvoices.value = false;
    useSdICoopStatusMock.mockReturnValue({ data: noCredentialsStatus(Math.floor(Date.now() / 1000) - 20 * DAY) });
    const { unmount } = renderBanner();
    expect(screen.getByText(/20 giorni fa/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Richiedi scarico' })).toBeNull();
    unmount();

    canEditInvoices.value = true;
    useSdICoopStatusMock.mockReturnValue({ data: noCredentialsStatus(Math.floor(Date.now() / 1000) - 2 * DAY) });
    renderBanner();
    expect(screen.getByText(/ultimo scarico massivo/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Richiedi scarico' })).toBeNull();
  });
});
