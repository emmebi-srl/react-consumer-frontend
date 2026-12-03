import { describe, expect, it } from 'vitest';
import { getInstallmentStatus, parseAmount, parseInstallmentId, toInstallmentId } from './installmentHelpers';

describe('installmentHelpers', () => {
  it('round-trips the selection id', () => {
    const key = { invoiceId: 12, invoiceYear: 2026, paymentId: 20260331 };
    expect(parseInstallmentId(toInstallmentId(key))).toEqual(key);
    expect(parseInstallmentId(null)).toBeNull();
    expect(parseInstallmentId('2026:12')).toBeNull();
  });

  it('gives the status: paid, then unsolved, then overdue', () => {
    expect(getInstallmentStatus({ paidAt: 1767225600, unsolved: true, isOverdue: false }).color).toBe('success');
    expect(getInstallmentStatus({ paidAt: null, unsolved: true, isOverdue: true }).label).toBe('Insoluta');
    expect(getInstallmentStatus({ paidAt: null, unsolved: false, isOverdue: true }).label).toBe('Scaduta');
    expect(getInstallmentStatus({ paidAt: null, unsolved: false, isOverdue: false }).label).toBe('Da pagare');
  });

  it('parses Italian and plain amounts', () => {
    expect(parseAmount('1.234,50')).toBe(1234.5);
    expect(parseAmount('1234.5')).toBe(1234.5);
    expect(parseAmount('-10')).toBe(-10);
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
});
