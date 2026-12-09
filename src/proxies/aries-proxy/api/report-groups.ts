import ariesServicesClient from '~/clients/aries-services-client';
import {
  ReportGroupLinkedReportList,
  ReportGroupList,
  ReportGroupLookups,
  ReportGroupSaveRequest,
  ReportGroupSearchRequest,
  ReportGroupTotals,
} from '~/types/aries-proxy/report-groups';
import { SearchMetadata } from '~/types/aries-proxy/shared';

/** The PDF archived by Delphi: 404 when it was never printed. */
export const getReportGroupPdf = (year: number, id: number) =>
  ariesServicesClient.get<Blob>(`report-group/${year}/${id}/pdf`, {
    responseType: 'blob',
    headers: {
      Accept: 'application/pdf',
    },
  });

/**
 * The Delphi print generated now: "customer" (report1), "order" (report1 asking for the order number) or "internal"
 * (report2 with costs and margin, needs the prices permission).
 */
export type ReportGroupPrintKind = 'customer' | 'order' | 'internal';

export const printReportGroup = (year: number, id: number, kind: ReportGroupPrintKind) =>
  ariesServicesClient.get<Blob>(
    kind === 'internal' ? `report-group/${year}/${id}/print/internal` : `report-group/${year}/${id}/print`,
    {
      params: kind === 'order' ? { byOrder: true } : undefined,
      responseType: 'blob',
      headers: {
        Accept: 'application/pdf',
      },
    },
  );

/** Newest first: by year, then by number. */
export const searchReportGroups = (req?: ReportGroupSearchRequest) =>
  ariesServicesClient.get<ReportGroupList>('report-group/search', { params: req });

export const getReportGroupsMetadata = (req?: ReportGroupSearchRequest) =>
  ariesServicesClient.get<SearchMetadata>('report-group/metadata', { params: req });

/** Requires the totals permission of the report group module. */
export const getReportGroupsTotals = (req?: ReportGroupSearchRequest) =>
  ariesServicesClient.get<ReportGroupTotals>('report-group/totals', { params: req });

export const getReportGroupLookups = () => ariesServicesClient.get<ReportGroupLookups>('report-group/lookups');

/** Header, totals, linked reports and emails. */
export const getReportGroupById = (year: number, id: number) =>
  ariesServicesClient.get<ReportGroupList>(`report-group/${year}/${id}`);

export const createReportGroup = (data: ReportGroupSaveRequest) =>
  ariesServicesClient.post<ReportGroupList>('report-group', data);

export const saveReportGroup = (year: number, id: number, data: ReportGroupSaveRequest) =>
  ariesServicesClient.put<ReportGroupList>(`report-group/${year}/${id}`, data);

/** The reports still A RESOCONTO go back DA FATTURARE. */
export const deleteReportGroup = (year: number, id: number) => ariesServicesClient.delete(`report-group/${year}/${id}`);

/** Reports of the customer that can be linked; includeInvoiced like the Delphi "mostra fatturati". */
export const getReportGroupAvailableReports = (
  year: number,
  id: number,
  params: { includeInvoiced?: boolean; search?: string },
) => ariesServicesClient.get<ReportGroupLinkedReportList>(`report-group/${year}/${id}/available-reports`, { params });

/** The report becomes A RESOCONTO. */
export const linkReportGroupReport = (year: number, id: number, report: { reportId: number; reportYear: number }) =>
  ariesServicesClient.post<ReportGroupList>(`report-group/${year}/${id}/reports`, report);

/** The report goes back DA FATTURARE. */
export const unlinkReportGroupReport = (year: number, id: number, report: { reportId: number; reportYear: number }) =>
  ariesServicesClient.delete<ReportGroupList>(
    `report-group/${year}/${id}/reports/${report.reportYear}/${report.reportId}`,
  );
