import { describe, expect, it, vi } from 'vitest';
import {
  SdICoopBulkDownload,
  SdICoopPortalCredentials,
  SdICoopPortalDownload,
  SdICoopStatus,
} from '~/types/aries-proxy/invoices';
import { BULK_DOWNLOAD_REMINDER_DAYS, getSdICoopHealth } from './SdICoopHealthBanner';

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

const credentials = (data: Partial<SdICoopPortalCredentials> = {}): SdICoopPortalCredentials => ({
  configured: true,
  userName: 'ARIESTEST',
  profile: 'Company',
  daysToPasswordExpiry: 60,
  passwordExpiring: false,
  ...data,
});

const download = (data: Partial<SdICoopPortalDownload>): SdICoopPortalDownload => ({
  enabled: true,
  running: false,
  blocked: false,
  credentials: credentials(),
  lastListed: 0,
  lastImported: 0,
  lastSkipped: 0,
  lastFailed: 0,
  ...data,
});

const bulk = (data: Partial<SdICoopBulkDownload>): SdICoopBulkDownload => ({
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
    const health = getSdICoopHealth(
      status({ portalDownload: download({ lastSuccessAt: now - DAY }) }),
      'received',
      now,
    );
    expect(health?.severity).toBe('success');
    expect(health?.text).toMatch(/ultimo scarico da Fatture e Corrispettivi/);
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

  it('is yellow on the supplier invoices when the download stopped for more than 3 days', () => {
    const stale = status({
      portalDownload: download({ lastSuccessAt: now - 5 * DAY, lastError: 'Portale non raggiungibile.' }),
    });
    const health = getSdICoopHealth(stale, 'received', now);
    expect(health?.severity).toBe('warning');
    expect(health?.text).toMatch(/non riesce da 5 giorni.*Portale non raggiungibile\./);
    // Not a problem of the issued invoices.
    expect(getSdICoopHealth(stale, 'issued', now)?.severity).toBe('success');
    // 3 days are still fine (retried every hour).
    expect(
      getSdICoopHealth(status({ portalDownload: download({ lastSuccessAt: now - 3 * DAY }) }), 'received', now)
        ?.severity,
    ).toBe('success');
  });

  it('is red when the credentials were refused, even before the 3 days', () => {
    const blocked = status({
      portalDownload: download({ lastSuccessAt: now - DAY, blocked: true, lastError: 'Login rifiutato.' }),
    });
    const health = getSdICoopHealth(blocked, 'received', now);
    expect(health?.severity).toBe('error');
    expect(health?.text).toMatch(/sospeso.*Login rifiutato/);
  });

  it('warns before the password expires and is red once expired', () => {
    const expiring = status({
      portalDownload: download({
        lastSuccessAt: now - DAY,
        credentials: credentials({ daysToPasswordExpiry: 5, passwordExpiring: true }),
      }),
    });
    const health = getSdICoopHealth(expiring, 'received', now);
    expect(health?.severity).toBe('warning');
    expect(health?.text).toMatch(/scade tra 5 giorni/);
    expect(health?.credentials).toBe('renew');
    const expired = status({
      portalDownload: download({
        lastSuccessAt: now - DAY,
        credentials: credentials({ daysToPasswordExpiry: -1, passwordExpiring: true }),
      }),
    });
    expect(getSdICoopHealth(expired, 'received', now)?.severity).toBe('error');
  });

  it('is red when the saved credentials are not readable', () => {
    const unreadable = status({
      portalDownload: download({ credentials: { configured: false, error: 'Credenziali salvate non leggibili.' } }),
    });
    expect(getSdICoopHealth(unreadable, 'received', now)?.severity).toBe('error');
    expect(getSdICoopHealth(unreadable, 'received', now)?.credentials).toBe('edit');
  });

  describe('without Fisconline/Entratel credentials (Servizi massivi)', () => {
    const noCredentials = download({ credentials: { configured: false } });
    const withBulk = (data: Partial<SdICoopBulkDownload>) =>
      status({ portalDownload: noCredentials, bulkDownload: bulk(data) });

    it('never asks to insert the credentials', () => {
      const health = getSdICoopHealth(status({ portalDownload: noCredentials }), 'received', now);
      expect(health?.severity).toBe('success');
      expect(health?.credentials).toBeUndefined();
    });

    it('asks for the first bulk download', () => {
      const health = getSdICoopHealth(withBulk({}), 'received', now);
      expect(health?.severity).toBe('warning');
      expect(health?.text).toMatch(/mai eseguito/);
      expect(health?.bulkRequest).toBe(true);
    });

    it(`asks again after ${BULK_DOWNLOAD_REMINDER_DAYS} days`, () => {
      const recent = withBulk({ lastSuccessAt: now - BULK_DOWNLOAD_REMINDER_DAYS * DAY });
      expect(getSdICoopHealth(recent, 'received', now)?.severity).toBe('success');
      expect(getSdICoopHealth(recent, 'received', now)?.text).toMatch(/ultimo scarico massivo/);
      const old = withBulk({ lastSuccessAt: now - (BULK_DOWNLOAD_REMINDER_DAYS + 1) * DAY });
      expect(getSdICoopHealth(old, 'received', now)?.text).toMatch(/11 giorni fa/);
      expect(getSdICoopHealth(old, 'received', now)?.bulkRequest).toBe(true);
    });

    it('shows the failed request and nothing while one is running', () => {
      const failed = withBulk({ lastSuccessAt: now - DAY, lastAttemptAt: now - 60, lastError: 'Richiesta rifiutata.' });
      expect(getSdICoopHealth(failed, 'received', now)?.text).toMatch(/non è riuscita: Richiesta rifiutata/);
      expect(getSdICoopHealth(withBulk({ running: true }), 'received', now)?.severity).toBe('success');
    });

    it('is not shown on the issued invoices nor when the credentials are saved', () => {
      expect(getSdICoopHealth(withBulk({}), 'issued', now)?.severity).toBe('success');
      const saved = status({ portalDownload: download({ lastSuccessAt: now - DAY }), bulkDownload: bulk({}) });
      expect(getSdICoopHealth(saved, 'received', now)?.severity).toBe('success');
      expect(getSdICoopHealth(saved, 'received', now)?.bulkRequest).toBeUndefined();
    });
  });

  it('warns when the first download failed', () => {
    const failed = status({ portalDownload: download({ lastAttemptAt: now - DAY, lastError: 'Errore.' }) });
    expect(getSdICoopHealth(failed, 'received', now)?.severity).toBe('warning');
  });

  it('ignores the download when it is disabled on the service', () => {
    const disabled = status({ portalDownload: download({ enabled: false, credentials: { configured: false } }) });
    expect(getSdICoopHealth(disabled, 'received', now)?.severity).toBe('success');
  });
});
