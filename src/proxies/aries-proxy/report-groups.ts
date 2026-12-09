import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import useExceptionLogger from '~/hooks/useExceptionLogger';
import { ReportGroupSaveRequest, ReportGroupSearchRequest } from '~/types/aries-proxy/report-groups';
import {
  createReportGroup,
  deleteReportGroup,
  getReportGroupAvailableReports,
  getReportGroupById,
  getReportGroupLookups,
  getReportGroupPdf,
  getReportGroupsMetadata,
  getReportGroupsTotals,
  linkReportGroupReport,
  saveReportGroup,
  searchReportGroups,
  unlinkReportGroupReport,
} from './api/report-groups';

const ReportGroupSearchPageSize = 50;

export const ReportGroupQueryKeys = {
  all: ['ReportGroups'] as const,
  search: (params?: ReportGroupSearchRequest) => ['ReportGroups', 'search', params ?? {}] as const,
  metadata: (params?: ReportGroupSearchRequest) => ['ReportGroups', 'metadata', params ?? {}] as const,
  totals: (params?: ReportGroupSearchRequest) => ['ReportGroups', 'totals', params ?? {}] as const,
  byId: (year: number, id: number) => ['ReportGroups', 'detail', year, id] as const,
  available: (year: number, id: number, includeInvoiced: boolean, search: string) =>
    ['ReportGroups', 'available', year, id, includeInvoiced, search] as const,
  lookups: ['ReportGroupLookups'] as const,
};

export const useReportGroupPdf = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: async ({ year, id }: { year: number; id: number }) => {
      const result = await getReportGroupPdf(year, id);
      return result.data;
    },
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
  });
};

export const useReportGroupsSearch = (params?: ReportGroupSearchRequest) => {
  const pageSize = params?.pageSize ?? ReportGroupSearchPageSize;
  return useInfiniteQuery({
    queryKey: ReportGroupQueryKeys.search(params),
    queryFn: async ({ pageParam }) => {
      const res = await searchReportGroups({ ...params, pageIndex: pageParam, pageSize });
      return { ...res.data, pageIndex: pageParam };
    },
    initialPageParam: 1,
    getNextPageParam: (data) => (data.reportGroups.length < pageSize ? undefined : data.pageIndex + 1),
  });
};

export const useReportGroupsMetadata = (params?: ReportGroupSearchRequest) =>
  useQuery({
    queryKey: ReportGroupQueryKeys.metadata(params),
    queryFn: async () => (await getReportGroupsMetadata(params)).data,
  });

export const useReportGroupsTotals = (params?: ReportGroupSearchRequest, options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ReportGroupQueryKeys.totals(params),
    queryFn: async () => (await getReportGroupsTotals(params)).data,
    enabled: options?.enabled ?? true,
  });

export const useReportGroupLookups = () =>
  useQuery({
    queryKey: ReportGroupQueryKeys.lookups,
    queryFn: async () => (await getReportGroupLookups()).data,
    staleTime: 5 * 60 * 1000,
  });

export const useReportGroupById = (year?: number, id?: number) =>
  useQuery({
    queryKey: ReportGroupQueryKeys.byId(year ?? 0, id ?? 0),
    queryFn: async () => (await getReportGroupById(year as number, id as number)).data.reportGroups.at(0) ?? null,
    enabled: !!year && !!id,
  });

export const useReportGroupAvailableReports = (
  year: number,
  id: number,
  includeInvoiced: boolean,
  search: string,
  options?: { enabled?: boolean },
) =>
  useQuery({
    queryKey: ReportGroupQueryKeys.available(year, id, includeInvoiced, search),
    queryFn: async () =>
      (await getReportGroupAvailableReports(year, id, { includeInvoiced, search: search || undefined })).data.reports,
    enabled: options?.enabled ?? true,
  });

/** Every change refreshes the list, the totals, the detail and the available reports. */
const useReportGroupMutation = <TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ReportGroupQueryKeys.all }),
  });
};

export const useCreateReportGroup = () =>
  useReportGroupMutation(
    async (data: ReportGroupSaveRequest) => (await createReportGroup(data)).data.reportGroups.at(0) ?? null,
  );

export const useSaveReportGroup = () =>
  useReportGroupMutation(
    async ({ year, id, data }: { year: number; id: number; data: ReportGroupSaveRequest }) =>
      (await saveReportGroup(year, id, data)).data.reportGroups.at(0) ?? null,
  );

export const useDeleteReportGroup = () =>
  useReportGroupMutation(async ({ year, id }: { year: number; id: number }) => {
    await deleteReportGroup(year, id);
  });

interface ReportLinkArgs {
  year: number;
  id: number;
  reportId: number;
  reportYear: number;
}

export const useLinkReportGroupReport = () =>
  useReportGroupMutation(
    async ({ year, id, reportId, reportYear }: ReportLinkArgs) =>
      (await linkReportGroupReport(year, id, { reportId, reportYear })).data.reportGroups.at(0) ?? null,
  );

export const useUnlinkReportGroupReport = () =>
  useReportGroupMutation(
    async ({ year, id, reportId, reportYear }: ReportLinkArgs) =>
      (await unlinkReportGroupReport(year, id, { reportId, reportYear })).data.reportGroups.at(0) ?? null,
  );
