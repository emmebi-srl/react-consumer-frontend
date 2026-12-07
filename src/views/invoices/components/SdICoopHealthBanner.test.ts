import { describe, expect, it, vi } from 'vitest';
import { SdICoopBulkDownload, SdICoopStatus } from '~/types/aries-proxy/invoices';
import { getSdICoopHealth } from './SdICoopHealthBanner';

vi.mock('~/proxies/aries-proxy/invoices', () => ({ useSdICoopStatus: vi.fn() }));
vi.mock('~/proxies/aries-proxy/users', () => ({ useModulePermission: vi.fn() }));

const DAY = 24 * 60 * 60;
const now = 1_900_000_000;

const certificate = (daysToExpiry: number) => ({
  subject: 'CN=SDI-TEST',
  issuer: 'CN=CA',
  serialNumber: '1',
  validFrom: 0,
  validTo: 0,
  daysToExpiry,
});

const download = (data: Partial<SdICoopBulkDownload>): SdICoopBulkDownload => ({
  enabled: true,
  running: false,
  lastListed: 0,
  lastImported: 0,
  lastSkipped: 0,
  lastFailed: 0,
  ...data,
});

const status = (data: Partial<SdICoopStatus> = {}): SdICoopStatus => ({
  enabled: true,
  serviceAvailable: true,
  clientCertificate: certificate(400),
  ...data,
});

describe('getSdICoopHealth', () => {
  it('shows nothing without a SDICoop channel or before the status arrives', () => {
    expect(getSdICoopHealth(undefined, 'issued', now)).toBeNull();
    expect(getSdICoopHealth(status({ enabled: false }), 'received', now)).toBeNull();
  });

  it('is green when the channel works', () => {
    expect(getSdICoopHealth(status(), 'issued', now)?.severity).toBe('success');
    const health = getSdICoopHealth(status({ bulkDownload: download({ lastSuccessAt: now - DAY }) }), 'received', now);
    expect(health?.severity).toBe('success');
    expect(health?.text).toMatch(/ultimo scarico massivo/);
  });

  it('is red when the service is down', () => {
    const health = getSdICoopHealth(status({ serviceAvailable: false, message: 'Timeout.' }), 'issued', now);
    expect(health?.severity).toBe('error');
    expect(health?.text).toMatch(/non raggiungibile.*Timeout\./);
  });

  it('warns about the certificate expiry', () => {
    expect(getSdICoopHealth(status({ clientCertificate: certificate(20) }), 'issued', now)?.severity).toBe('warning');
    expect(getSdICoopHealth(status({ clientCertificate: certificate(-1) }), 'issued', now)?.severity).toBe('error');
  });

  it('is yellow on the supplier invoices when the bulk download stopped for more than 3 days', () => {
    const stale = status({ bulkDownload: download({ lastSuccessAt: now - 5 * DAY, lastError: 'Firma rifiutata.' }) });
    const health = getSdICoopHealth(stale, 'received', now);
    expect(health?.severity).toBe('warning');
    expect(health?.text).toMatch(/non riesce da 5 giorni.*Firma rifiutata\./);
    // Not a problem of the issued invoices.
    expect(getSdICoopHealth(stale, 'issued', now)?.severity).toBe('success');
    // 3 days are still fine (a run can be retried).
    expect(
      getSdICoopHealth(status({ bulkDownload: download({ lastSuccessAt: now - 3 * DAY }) }), 'received', now)?.severity,
    ).toBe('success');
  });

  it('is red when the bulk download is suspended, even before the 3 days', () => {
    const blocked = status({ bulkDownload: download({ lastSuccessAt: now - DAY, blocked: true }) });
    expect(getSdICoopHealth(blocked, 'received', now)?.severity).toBe('error');
  });

  it('warns when the first bulk download failed', () => {
    const failed = status({ bulkDownload: download({ lastAttemptAt: now - DAY, lastError: 'Errore.' }) });
    expect(getSdICoopHealth(failed, 'received', now)?.severity).toBe('warning');
  });
});
