import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SdICoopStatus } from '~/types/aries-proxy/invoices';
import SdICoopStatusCard from './SdICoopStatusCard';

interface StatusQuery {
  data?: SdICoopStatus;
  isError: boolean;
  error: unknown;
}

const useSdICoopStatusMock = vi.fn<() => StatusQuery>();

vi.mock('~/proxies/aries-proxy/invoices', () => ({
  useSdICoopStatus: () => useSdICoopStatusMock(),
  useStartSdICoopBulkDownload: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const certificate = (daysToExpiry: number) => ({
  subject: 'CN=SDI-04371390263, OU=Client, OU=Fatturazione Elettronica, O=Agenzia delle Entrate, C=IT',
  issuer: 'CN=CA Agenzia delle Entrate, O=Agenzia delle Entrate, C=IT',
  serialNumber: '726BDBC92554B986',
  validFrom: 1795777282,
  validTo: 1890385281,
  daysToExpiry,
});

const mockStatus = (data: SdICoopStatus) => {
  useSdICoopStatusMock.mockReturnValue({ data, isError: false, error: null });
};

describe('SdICoopStatusCard', () => {
  beforeEach(() => {
    useSdICoopStatusMock.mockReset();
  });

  it('renders nothing for installations without a SDICoop channel', () => {
    mockStatus({ enabled: false, serviceAvailable: false });
    const { container } = render(<SdICoopStatusCard />);
    expect(container.innerHTML).toBe('');
  });

  it('shows a valid certificate with its expiry', () => {
    mockStatus({ enabled: true, serviceAvailable: true, clientCertificate: certificate(1094) });
    render(<SdICoopStatusCard />);
    expect(screen.getByText('Valido')).toBeTruthy();
    expect(screen.getByText('SDI-04371390263')).toBeTruthy();
    expect(screen.getByText(/scade tra 1094 giorni/)).toBeTruthy();
  });

  it('warns when the certificate is about to expire', () => {
    mockStatus({ enabled: true, serviceAvailable: true, clientCertificate: certificate(45) });
    render(<SdICoopStatusCard />);
    expect(screen.getByText('In scadenza')).toBeTruthy();
    expect(screen.getByText(/avviare subito il rinnovo/)).toBeTruthy();
  });

  it('reports an expired certificate', () => {
    mockStatus({ enabled: true, serviceAvailable: true, clientCertificate: certificate(-3) });
    render(<SdICoopStatusCard />);
    expect(screen.getByText('Scaduto')).toBeTruthy();
    expect(screen.getByText(/scaduto da 3 giorni/)).toBeTruthy();
  });

  it('reports a service that does not answer', () => {
    mockStatus({ enabled: true, serviceAvailable: false, message: 'Il servizio SDICoop non risponde.' });
    render(<SdICoopStatusCard />);
    expect(screen.getByText('Non attivo')).toBeTruthy();
    expect(screen.getByText('Il servizio SDICoop non risponde.')).toBeTruthy();
  });

  it('shows the bulk download with "Scarica ora"', () => {
    mockStatus({
      enabled: true,
      serviceAvailable: true,
      clientCertificate: certificate(1094),
      bulkDownload: {
        enabled: true,
        running: false,
        lastAttemptAt: 1796454000,
        lastSuccessAt: 1796454060,
        lastFrom: 1795849200,
        lastTo: 1796367600,
        lastListed: 12,
        lastImported: 2,
        lastSkipped: 10,
        lastFailed: 0,
      },
    });
    render(<SdICoopStatusCard canStartDownload />);
    expect(screen.getByText(/Scarico massivo fatture ricevute/)).toBeTruthy();
    expect(screen.getByText(/12 fatture negli archivi/)).toBeTruthy();
    expect(screen.getByText('2 nuove')).toBeTruthy();
    expect(screen.getByText(/10 già presenti/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Scarica ora/ })).toBeTruthy();
  });

  it('reports a failed download and hides "Scarica ora" without permission', () => {
    mockStatus({
      enabled: true,
      serviceAvailable: true,
      clientCertificate: certificate(1094),
      bulkDownload: {
        enabled: true,
        running: false,
        lastAttemptAt: 1796454000,
        lastSuccessAt: null,
        lastListed: 0,
        lastImported: 0,
        lastSkipped: 0,
        lastFailed: 0,
        lastError:
          "[esito] richiesta 1005 scartata dall'Agenzia: 00601 provider non abilitato. Lo scarico automatico è sospeso.",
        blocked: true,
      },
    });
    render(<SdICoopStatusCard />);
    expect(screen.getByText(/non riuscito: .*00601/)).toBeTruthy();
    expect(screen.getByText('Sospeso')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Scarica ora/ })).toBeNull();
  });

  it('shows where a run in progress is and disables "Scarica ora"', () => {
    mockStatus({
      enabled: true,
      serviceAvailable: true,
      clientCertificate: certificate(1094),
      bulkDownload: {
        enabled: true,
        running: true,
        phase: "ricevute: in elaborazione presso l'Agenzia (inviata alle 06:30, controllo 1 di 10)",
        currentRunStartedAt: 1796454000,
        lastAttemptAt: 1796454000,
        lastSuccessAt: 1796367600,
        lastListed: 3,
        lastImported: 1,
        lastSkipped: 2,
        lastFailed: 0,
      },
    });
    render(<SdICoopStatusCard canStartDownload />);
    expect(screen.getByText(/in elaborazione presso l'Agenzia/)).toBeTruthy();
    expect(screen.getByText('In corso')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Scarica ora/ }).disabled).toBe(true);
    expect(screen.queryByText(/non riuscito/)).toBeNull();
  });

  it('explains when the download is not configured', () => {
    mockStatus({
      enabled: true,
      serviceAvailable: true,
      clientCertificate: certificate(1094),
      bulkDownload: { enabled: false, running: false, lastListed: 0, lastImported: 0, lastSkipped: 0, lastFailed: 0 },
    });
    render(<SdICoopStatusCard canStartDownload />);
    expect(screen.getByText(/Non configurato/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Scarica ora/ })).toBeNull();
  });
});
