import { describe, expect, it } from 'vitest';
import { InvoiceSdIStatus } from '~/types/aries-proxy/invoices';
import { getSdIProductionSendBlock, getSdIStatusSeverity, isSdIProblemStatus } from './sdiStatus';

const status = (data: Partial<InvoiceSdIStatus>): InvoiceSdIStatus => ({
  invoiceId: 1,
  invoiceYear: 2026,
  hasReceipt: false,
  canBeSent: true,
  ...data,
});

describe('getSdIProductionSendBlock', () => {
  it('allows an invoice never sent', () => {
    expect(getSdIProductionSendBlock(status({}), 0)).toBeNull();
  });

  it('blocks an invoice the SdI already has', () => {
    expect(getSdIProductionSendBlock(status({ statusCode: 'delivered', canBeSent: false }), 1)).not.toBeNull();
  });

  it('allows a new send after a rejection, even if marked as sent', () => {
    expect(getSdIProductionSendBlock(status({ statusCode: 'rejected', canBeSent: true }), 1)).toBeNull();
  });

  it('blocks an invoice sent by PEC (never through SDICoop)', () => {
    expect(getSdIProductionSendBlock(status({}), 1)).not.toBeNull();
  });
});

describe('status helpers', () => {
  it('flags errors and rejections as problems', () => {
    expect(isSdIProblemStatus('rejected')).toBe(true);
    expect(isSdIProblemStatus('send_error')).toBe(true);
    expect(isSdIProblemStatus('delivered')).toBe(false);
    expect(isSdIProblemStatus(null)).toBe(false);
    expect(getSdIStatusSeverity('delivered')).toBe('success');
    expect(getSdIStatusSeverity('refused')).toBe('error');
    expect(getSdIStatusSeverity('sent')).toBe('info');
  });
});
