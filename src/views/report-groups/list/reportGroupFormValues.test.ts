import { describe, expect, it } from 'vitest';
import { ReportGroup } from '~/types/aries-proxy/report-groups';
import {
  newReportGroupFormValues,
  parseAmount,
  toReportGroupFormValues,
  toReportGroupSaveRequest,
} from './reportGroupFormValues';

describe('parseAmount', () => {
  it('reads the Italian and the dotted decimals', () => {
    expect(parseAmount('12,5')).toBe(12.5);
    expect(parseAmount('1.234,56')).toBe(1234.56);
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('abc')).toBeNaN();
  });
});

const delphiNotes =
  '{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fnil MS Sans Serif;}}\r\n\\viewkind4\\uc1\\pard\\f0\\fs16\\b riga 1\\b0\\par\r\nriga 2\\par\r\n}';

describe('report group form values', () => {
  it('starts a new report group DA FATTURARE, today, with the default type', () => {
    const values = newReportGroupFormValues(1, true, new Date(2026, 11, 7));
    expect(values).toMatchObject({ date: '2026-12-07', typeId: 1, statusId: 1, sentMethod: 0, includeExpenses: true });
  });

  it('round-trips an existing report group', () => {
    const reportGroup = {
      id: 3,
      year: 2026,
      date: Date.UTC(2026, 11, 7, 12) / 1000,
      description: ' Manutenzione ',
      orderNumber: 'PO-1',
      customerId: 42,
      customerName: 'ACME',
      statusId: 4,
      typeId: 2,
      sentMethod: 1,
      includeExpenses: false,
      extraCost: 10,
      extraPrice: 25.5,
      notes: delphiNotes,
      endNotes: '',
    } as ReportGroup;

    const values = toReportGroupFormValues(reportGroup);
    expect(values.customer).toEqual({ id: 42, name: 'ACME' });
    expect(values.date).toBe('2026-12-07');
    expect(values.notes).toBe(
      '<span style="font-weight: bold;font-size: 8pt;">riga 1</span><br><span style="font-size: 8pt;">riga 2</span>',
    );

    // Notes not edited: the Delphi RTF goes back as it is.
    expect(toReportGroupSaveRequest({ ...values, extraPrice: '30,75' }, reportGroup)).toEqual({
      customerId: 42,
      date: '2026-12-07',
      description: 'Manutenzione',
      orderNumber: 'PO-1',
      typeId: 2,
      statusId: 4,
      sentMethod: 1,
      includeExpenses: false,
      extraCost: 10,
      extraPrice: 30.75,
      notes: delphiNotes,
      endNotes: '',
    });

    // Edited: the RTF of the editor, with the default size of the end notes.
    const edited = toReportGroupSaveRequest({ ...values, endNotes: '<b>Fine</b>' }, reportGroup);
    expect(edited.notes).toBe(delphiNotes);
    expect(edited.endNotes).toContain('\\fs24 \\b Fine');
  });
});
