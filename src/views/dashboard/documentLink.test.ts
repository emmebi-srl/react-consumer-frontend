import { describe, expect, it } from 'vitest';
import { parseReportGroupLinkParams } from '~/views/report-groups/list/reportGroupLink';
import { getDocumentDetail } from './documentLink';

describe('getDocumentDetail', () => {
  it.each([
    ['report-groups', 2026, '/report-groups?year=2026&id=12'],
    ['reports', 2026, '/reports/2026/12/edit'],
    ['invoices', 2026, '/invoices/2026/12'],
    // Preinvoices have year 0.
    ['invoices', 0, '/invoices/0/12'],
    ['quotes', 2026, '/quotes/2026/12'],
  ])('links the detail of %s (year %i)', (sectionKey, year, link) => {
    expect(getDocumentDetail(sectionKey)?.buildLink({ id: 12, year })).toBe(link);
  });

  it('has no detail for the jobs', () => {
    expect(getDocumentDetail('jobs')).toBeUndefined();
  });
});

describe('parseReportGroupLinkParams', () => {
  it('reads the report group of the link and ignores anything else', () => {
    expect(parseReportGroupLinkParams(new URLSearchParams('year=2026&id=12'))).toEqual({ id: 12, year: 2026 });
    expect(parseReportGroupLinkParams(new URLSearchParams('year=2026'))).toBeNull();
    expect(parseReportGroupLinkParams(new URLSearchParams('year=x&id=1'))).toBeNull();
  });
});
