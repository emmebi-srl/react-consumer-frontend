import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ReceivedDdtSaveRequest,
  ReceivedDdtSearchRequest,
  ReceivedDdtSenderType,
} from '~/types/aries-proxy/received-ddts';
import {
  closeReceivedDdt,
  createReceivedDdt,
  deleteReceivedDdt,
  deleteReceivedDdtPdf,
  getReceivedDdtAvailableDocuments,
  getReceivedDdtById,
  getReceivedDdtLookups,
  getReceivedDdtSender,
  getReceivedDdtsMetadata,
  getReceivedDdtsTotals,
  reopenReceivedDdt,
  saveReceivedDdt,
  searchReceivedDdts,
  uploadReceivedDdtPdf,
} from './api/received-ddts';

const PageSize = 50;

const DetailIncludes = 'customer,supplier,causal,destination,system,rows,documents';

export const ReceivedDdtQueryKeys = {
  all: ['ReceivedDdts'] as const,
  search: (params?: ReceivedDdtSearchRequest) => ['ReceivedDdts', 'search', params ?? {}] as const,
  metadata: (params?: ReceivedDdtSearchRequest) => ['ReceivedDdts', 'metadata', params ?? {}] as const,
  totals: (params?: ReceivedDdtSearchRequest) => ['ReceivedDdts', 'totals', params ?? {}] as const,
  byId: (year: number, id: number) => ['ReceivedDdts', 'detail', year, id] as const,
  documents: (type: ReceivedDdtSenderType, personId: number) => ['ReceivedDdts', 'documents', type, personId] as const,
  lookups: ['ReceivedDdtLookups'] as const,
  sender: (type: ReceivedDdtSenderType, personId: number) => ['ReceivedDdtSender', type, personId] as const,
};

export const useReceivedDdtsSearch = (params?: ReceivedDdtSearchRequest) => {
  const pageSize = params?.pageSize ?? PageSize;
  return useInfiniteQuery({
    queryKey: ReceivedDdtQueryKeys.search(params),
    queryFn: async ({ pageParam }) => {
      const res = await searchReceivedDdts({ ...params, pageIndex: pageParam, pageSize });
      return { ...res.data, pageIndex: pageParam };
    },
    initialPageParam: 1,
    getNextPageParam: (data) => (data.receivedDdts.length < pageSize ? undefined : data.pageIndex + 1),
  });
};

export const useReceivedDdtsMetadata = (params?: ReceivedDdtSearchRequest) =>
  useQuery({
    queryKey: ReceivedDdtQueryKeys.metadata(params),
    queryFn: async () => (await getReceivedDdtsMetadata(params)).data,
  });

export const useReceivedDdtsTotals = (params?: ReceivedDdtSearchRequest) =>
  useQuery({
    queryKey: ReceivedDdtQueryKeys.totals(params),
    queryFn: async () => (await getReceivedDdtsTotals(params)).data,
  });

export const useReceivedDdtById = (year?: number, id?: number) =>
  useQuery({
    queryKey: ReceivedDdtQueryKeys.byId(year ?? 0, id ?? 0),
    queryFn: async () =>
      (await getReceivedDdtById(year as number, id as number, DetailIncludes)).data.receivedDdts.at(0) ?? null,
    enabled: !!year && !!id,
  });

export const useReceivedDdtLookups = () =>
  useQuery({ queryKey: ReceivedDdtQueryKeys.lookups, queryFn: async () => (await getReceivedDdtLookups()).data });

/** Destinations, systems and payment condition of who sent the DDT. */
export const useReceivedDdtSender = (type: ReceivedDdtSenderType, personId?: number | null) =>
  useQuery({
    queryKey: ReceivedDdtQueryKeys.sender(type, personId ?? 0),
    queryFn: async () => (await getReceivedDdtSender(type, personId as number)).data,
    enabled: !!personId,
  });

export const useReceivedDdtAvailableDocuments = (
  type: ReceivedDdtSenderType,
  personId: number | null | undefined,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ReceivedDdtQueryKeys.documents(type, personId ?? 0),
    queryFn: async () => (await getReceivedDdtAvailableDocuments(type, personId as number)).data.documents,
    enabled: enabled && !!personId,
  });

interface ReceivedDdtKey {
  year: number;
  id: number;
}

/** A change refreshes the list, the totals, the detail and the documents still to import. */
const useReceivedDdtMutation = <TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ReceivedDdtQueryKeys.all }),
  });
};

/**
 * With a pdf it is attached to the new DDT. If only the upload fails the DDT exists, so it is not an error:
 * pdfFailed tells it.
 */
export const useCreateReceivedDdt = () =>
  useReceivedDdtMutation(async ({ data, pdf }: { data: ReceivedDdtSaveRequest; pdf?: File | null }) => {
    const created = (await createReceivedDdt(data)).data;
    if (!pdf) return { ...created, pdfFailed: false };
    try {
      await uploadReceivedDdtPdf(created.year, created.id, pdf);
      return { ...created, pdfFailed: false };
    } catch {
      return { ...created, pdfFailed: true };
    }
  });

export const useSaveReceivedDdt = () =>
  useReceivedDdtMutation(
    async ({ year, id, data }: ReceivedDdtKey & { data: ReceivedDdtSaveRequest }) =>
      (await saveReceivedDdt(year, id, data)).data,
  );

export const useSetReceivedDdtClosed = () =>
  useReceivedDdtMutation(async ({ year, id, closed }: ReceivedDdtKey & { closed: boolean }) =>
    closed ? closeReceivedDdt(year, id) : reopenReceivedDdt(year, id),
  );

export const useUploadReceivedDdtPdf = () =>
  useReceivedDdtMutation(async ({ year, id, file }: ReceivedDdtKey & { file: File }) =>
    uploadReceivedDdtPdf(year, id, file),
  );

export const useDeleteReceivedDdtPdf = () =>
  useReceivedDdtMutation(async ({ year, id }: ReceivedDdtKey) => deleteReceivedDdtPdf(year, id));

export const useDeleteReceivedDdt = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id }: ReceivedDdtKey) => deleteReceivedDdt(year, id),
    // Not awaited: the page must close before its detail query looks for the deleted DDT.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ReceivedDdtQueryKeys.all });
    },
  });
};
