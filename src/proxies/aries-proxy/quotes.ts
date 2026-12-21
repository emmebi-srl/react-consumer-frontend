import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import useExceptionLogger from '~/hooks/useExceptionLogger';
import {
  createQuote,
  createQuoteItem,
  createQuoteLot,
  createNextQuoteRevision,
  createQuoteRevision,
  deleteQuoteItem,
  deleteQuoteLot,
  deleteQuoteRevision,
  getQuoteById,
  getQuoteItemById,
  getQuoteItems,
  getQuoteLotById,
  getQuoteLots,
  getQuotePdf,
  getQuoteRevisionById,
  getQuoteRevisions,
  getQuoteStatuses,
  getQuoteTypes,
  getQuoteDefaultExclusionIds,
  getQuoteEditorOptions,
  getQuoteProductInfos,
  replaceQuoteItems,
  saveQuoteMarginSetting,
  getQuotes,
  getQuotesMetadata,
  getQuotesTotals,
  updateQuote,
  updateQuoteItem,
  updateQuoteLot,
  updateQuoteRevision,
  deleteQuoteDefaultLot,
  deleteQuoteFile,
  deleteQuoteLotPdf,
  getCustomerDocuments,
  getQuoteDefaultLotById,
  getQuoteDefaultLots,
  getQuoteFiles,
  getQuoteLotPdfs,
  getQuoteRevisionDefaultSystems,
  saveQuoteDefaultLot,
  saveQuoteRevisionDefaultSystems,
  uploadQuoteFile,
  uploadQuoteLotPdf,
} from './api/quotes';
import {
  QuoteCreate,
  QuoteItemCreate,
  QuoteItemUpdate,
  QuoteItemReplaceRequest,
  QuoteMarginSettingSave,
  QuoteLotCreate,
  QuoteLotUpdate,
  QuoteRevisionCreate,
  QuoteRevisionUpdate,
  QuoteSearchRequest,
  QuoteUpdate,
  QuoteDefaultLotSave,
} from '~/types/aries-proxy/quotes';

const QuoteSearchPageSize = 50;

export const QuoteQueryKeys = {
  all: ['Quotes'] as const,
  search: (params: QuoteSearchRequest) => ['Quotes', 'search', params] as const,
  metadata: (params: QuoteSearchRequest) => ['Quotes', 'metadata', params] as const,
  totals: (params: QuoteSearchRequest) => ['Quotes', 'totals', params] as const,
  byId: (year: number, id: number) => ['Quote', year, id] as const,
  statuses: ['QuoteStatuses'] as const,
  types: ['QuoteTypes'] as const,
  editorOptions: ['QuoteEditorOptions'] as const,
  defaultExclusions: (year: number, id: number) => ['Quote', year, id, 'default-exclusions'] as const,
  productInfos: (codes: string[]) => ['QuoteProductInfos', codes] as const,
  defaultLots: ['QuoteDefaultLots'] as const,
  defaultLotById: (id: number) => ['QuoteDefaultLots', id] as const,
  defaultSystems: (year: number, id: number, revisionId: number) =>
    ['Quote', year, id, 'revision', revisionId, 'default-systems'] as const,
  lotPdfs: (year: number, id: number, revisionId: number, position: number) =>
    ['Quote', year, id, 'revision', revisionId, 'lot', position, 'pdfs'] as const,
  files: (year: number, id: number) => ['Quote', year, id, 'files'] as const,
  customerDocuments: (customerId: number) => ['QuoteCustomerDocuments', customerId] as const,
  revisions: (year: number, id: number) => ['Quote', year, id, 'revisions'] as const,
  revisionById: (year: number, id: number, revisionId: number) => ['Quote', year, id, 'revision', revisionId] as const,
  lots: (year: number, id: number, revisionId: number) => ['Quote', year, id, 'revision', revisionId, 'lots'] as const,
  lotById: (year: number, id: number, revisionId: number, position: number) =>
    ['Quote', year, id, 'revision', revisionId, 'lot', position] as const,
  items: (year: number, id: number, revisionId: number, position: number) =>
    ['Quote', year, id, 'revision', revisionId, 'lot', position, 'items'] as const,
  itemById: (year: number, id: number, revisionId: number, position: number, tabId: number) =>
    ['Quote', year, id, 'revision', revisionId, 'lot', position, 'item', tabId] as const,
};

export const useQuotesSearch = (params: QuoteSearchRequest) => {
  return useInfiniteQuery({
    queryKey: QuoteQueryKeys.search(params),
    queryFn: async ({ pageParam }) => {
      const pageSize = params.pageSize ?? QuoteSearchPageSize;
      const pageIndex = pageParam ? Number(pageParam) : (params.pageIndex ?? 1);
      const res = await getQuotes({
        ...params,
        pageIndex,
        pageSize,
      });
      return {
        ...res.data,
        pageParam: {
          pageIndex,
          pageSize,
        },
      };
    },
    initialPageParam: '',
    getNextPageParam: (data) => {
      if (data.quotes.length < (params.pageSize ?? QuoteSearchPageSize)) {
        return undefined;
      }

      const args = data.pageParam;
      return (Number(args.pageIndex) + 1).toString();
    },
  });
};

export const useQuotesMetadata = (params: QuoteSearchRequest) => {
  return useQuery({
    queryKey: QuoteQueryKeys.metadata(params),
    queryFn: async () => (await getQuotesMetadata(params)).data,
  });
};

export const useQuotesTotals = (params: QuoteSearchRequest) => {
  return useQuery({
    queryKey: QuoteQueryKeys.totals(params),
    queryFn: async () => (await getQuotesTotals(params)).data,
  });
};

export const useQuoteById = (year: number, id: number, options?: { includes?: string }) => {
  return useQuery({
    // Includes in the key: the list panel and the editors ask for different data. Invalidating byId still matches.
    queryKey: [...QuoteQueryKeys.byId(year, id), options?.includes ?? ''] as const,
    queryFn: async () => (await getQuoteById(year, id, options)).data,
    enabled: !!year && !!id,
  });
};

export const useQuotePdf = () => {
  const exceptionLogger = useExceptionLogger();
  return useMutation({
    mutationFn: async ({ year, id }: { year: number; id: number }) => {
      const result = await getQuotePdf(year, id);
      return result.data;
    },
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
  });
};

export const useQuoteStatuses = () => {
  return useQuery({
    queryKey: QuoteQueryKeys.statuses,
    queryFn: async () => (await getQuoteStatuses()).data,
  });
};

export const useQuoteTypes = () => {
  return useQuery({
    queryKey: QuoteQueryKeys.types,
    queryFn: async () => (await getQuoteTypes()).data,
  });
};

export const useCreateQuote = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: QuoteCreate) => (await createQuote(payload)).data,
    onError: (err, data) =>
      exceptionLogger.captureException(err, {
        extra: {
          data,
        },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QuoteQueryKeys.all,
      }),
  });
};

export const useUpdateQuote = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, data }: { year: number; id: number; data: QuoteUpdate }) =>
      (await updateQuote(year, id, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_data, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.all }),
      ]),
  });
};

export const useQuoteRevisions = (year: number, id: number) => {
  return useQuery({
    queryKey: QuoteQueryKeys.revisions(year, id),
    queryFn: async () => (await getQuoteRevisions(year, id)).data,
    enabled: !!year && !!id,
  });
};

export const useQuoteRevisionById = (year: number, id: number, revisionId: number) => {
  return useQuery({
    queryKey: QuoteQueryKeys.revisionById(year, id, revisionId),
    queryFn: async () => (await getQuoteRevisionById(year, id, revisionId)).data,
    enabled: year > 0 && id > 0 && revisionId >= 0,
  });
};

export const useCreateQuoteRevision = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, data }: { year: number; id: number; data: QuoteRevisionCreate }) =>
      (await createQuoteRevision(year, id, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.revisions(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

export const useCreateNextQuoteRevision = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id }: { year: number; id: number }) => (await createNextQuoteRevision(year, id)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.revisions(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.all }),
      ]),
  });
};

export const useUpdateQuoteRevision = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      data,
    }: {
      year: number;
      id: number;
      revisionId: number;
      data: QuoteRevisionUpdate;
    }) => (await updateQuoteRevision(year, id, revisionId, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.revisionById(variables.year, variables.id, variables.revisionId),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.revisions(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

export const useDeleteQuoteRevision = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, revisionId }: { year: number; id: number; revisionId: number }) => {
      await deleteQuoteRevision(year, id, revisionId);
    },
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.revisions(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.all }),
      ]),
  });
};

export const useQuoteLots = (year: number, id: number, revisionId: number) => {
  return useQuery({
    queryKey: QuoteQueryKeys.lots(year, id, revisionId),
    queryFn: async () => (await getQuoteLots(year, id, revisionId)).data,
    enabled: year > 0 && id > 0 && revisionId >= 0,
  });
};

export const useQuoteLotById = (year: number, id: number, revisionId: number, position: number) => {
  return useQuery({
    queryKey: QuoteQueryKeys.lotById(year, id, revisionId, position),
    queryFn: async () => (await getQuoteLotById(year, id, revisionId, position)).data,
    enabled: year > 0 && id > 0 && revisionId >= 0 && position > 0,
  });
};

export const useCreateQuoteLot = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      data,
    }: {
      year: number;
      id: number;
      revisionId: number;
      data: QuoteLotCreate;
    }) => (await createQuoteLot(year, id, revisionId, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.lots(variables.year, variables.id, variables.revisionId),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

export const useUpdateQuoteLot = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      position,
      data,
    }: {
      year: number;
      id: number;
      revisionId: number;
      position: number;
      data: QuoteLotUpdate;
    }) => (await updateQuoteLot(year, id, revisionId, position, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.lotById(variables.year, variables.id, variables.revisionId, variables.position),
        }),
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.lots(variables.year, variables.id, variables.revisionId),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

export const useDeleteQuoteLot = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      position,
    }: {
      year: number;
      id: number;
      revisionId: number;
      position: number;
    }) => {
      await deleteQuoteLot(year, id, revisionId, position);
    },
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.lots(variables.year, variables.id, variables.revisionId),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.all }),
      ]),
  });
};

export const useQuoteItems = (year: number, id: number, revisionId: number, position: number) => {
  return useQuery({
    queryKey: QuoteQueryKeys.items(year, id, revisionId, position),
    queryFn: async () => (await getQuoteItems(year, id, revisionId, position)).data,
    enabled: year > 0 && id > 0 && revisionId >= 0 && position > 0,
  });
};

export const useDeleteQuoteItem = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      position,
      tabId,
    }: {
      year: number;
      id: number;
      revisionId: number;
      position: number;
      tabId: number;
    }) => {
      await deleteQuoteItem(year, id, revisionId, position, tabId);
    },
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.items(variables.year, variables.id, variables.revisionId, variables.position),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

export const useQuoteItemById = (year: number, id: number, revisionId: number, position: number, tabId: number) => {
  return useQuery({
    queryKey: QuoteQueryKeys.itemById(year, id, revisionId, position, tabId),
    queryFn: async () => (await getQuoteItemById(year, id, revisionId, position, tabId)).data,
    enabled: year > 0 && id > 0 && revisionId >= 0 && position > 0 && tabId > 0,
  });
};

export const useCreateQuoteItem = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      position,
      data,
    }: {
      year: number;
      id: number;
      revisionId: number;
      position: number;
      data: QuoteItemCreate;
    }) => (await createQuoteItem(year, id, revisionId, position, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.items(variables.year, variables.id, variables.revisionId, variables.position),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

export const useUpdateQuoteItem = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      position,
      tabId,
      data,
    }: {
      year: number;
      id: number;
      revisionId: number;
      position: number;
      tabId: number;
      data: QuoteItemUpdate;
    }) => {
      const result = await updateQuoteItem(year, id, revisionId, position, tabId, data);
      return result.data;
    },
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.itemById(
            variables.year,
            variables.id,
            variables.revisionId,
            variables.position,
            variables.tabId,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.items(variables.year, variables.id, variables.revisionId, variables.position),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
      ]),
  });
};

/** Saves all the rows of a lot (order included); the lot itself is saved with {@link useUpdateQuoteLot}. */
export const useReplaceQuoteItems = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      year,
      id,
      revisionId,
      position,
      data,
    }: {
      year: number;
      id: number;
      revisionId: number;
      position: number;
      data: QuoteItemReplaceRequest;
    }) => (await replaceQuoteItems(year, id, revisionId, position, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: (_res, variables) =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.lots(variables.year, variables.id, variables.revisionId),
        }),
        queryClient.invalidateQueries({
          queryKey: QuoteQueryKeys.lotById(variables.year, variables.id, variables.revisionId, variables.position),
        }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.byId(variables.year, variables.id) }),
        queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.all }),
      ]),
  });
};

/** VAT types, subscriptions, quote types, exclusions and margin parameters of the editors. */
export const useQuoteEditorOptions = () => {
  return useQuery({
    queryKey: QuoteQueryKeys.editorOptions,
    queryFn: async () => (await getQuoteEditorOptions()).data,
    staleTime: 5 * 60 * 1000,
  });
};

export const useQuoteDefaultExclusionIds = (year: number, id: number, enabled = true) => {
  return useQuery({
    queryKey: QuoteQueryKeys.defaultExclusions(year, id),
    queryFn: async () => (await getQuoteDefaultExclusionIds(year, id)).data,
    enabled: enabled && year > 0 && id > 0,
  });
};

/**
 * Price, cost, installation time and description of the products shown in a lot. Prices are read at the time,
 * so the editor can show the internal price date and reload a row from the price list.
 */
export const useQuoteProductInfos = (productCodes: string[]) => {
  const codes = [...new Set(productCodes.filter((code) => !!code))].sort();
  return useQuery({
    queryKey: QuoteQueryKeys.productInfos(codes),
    queryFn: async () => (await getQuoteProductInfos(codes)).data.products,
    enabled: codes.length > 0,
    staleTime: 60 * 1000,
    placeholderData: (previous) => previous,
  });
};

/** Reads product infos on demand (new rows, reload price). */
export const useFetchQuoteProductInfos = () => {
  const queryClient = useQueryClient();
  return (productCodes: string[]) => {
    const codes = [...new Set(productCodes.filter((code) => !!code))].sort();
    return queryClient.fetchQuery({
      queryKey: QuoteQueryKeys.productInfos(codes),
      queryFn: async () => (await getQuoteProductInfos(codes)).data.products,
      staleTime: 0,
    });
  };
};

export const useSaveQuoteMarginSetting = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ categoryId, data }: { categoryId: number; data: QuoteMarginSettingSave }) =>
      (await saveQuoteMarginSetting(categoryId, data)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: data }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.editorOptions }),
  });
};

export const useQuoteDefaultLots = (enabled = true) =>
  useQuery({
    queryKey: QuoteQueryKeys.defaultLots,
    queryFn: async () => (await getQuoteDefaultLots()).data.defaultLots,
    enabled,
  });

const defaultLotQuery = (id: number) => ({
  queryKey: QuoteQueryKeys.defaultLotById(id),
  // null when the lot has no rows (not a default lot any more).
  queryFn: async () => (await getQuoteDefaultLotById(id)).data.defaultLots.at(0) ?? null,
});

/** The default lot with its rows; null when it is not there any more. */
export const useQuoteDefaultLotById = (id: number) => useQuery({ ...defaultLotQuery(id), enabled: id > 0 });

export const useFetchQuoteDefaultLot = () => {
  const queryClient = useQueryClient();
  return (id: number) => queryClient.fetchQuery({ ...defaultLotQuery(id), staleTime: 0 });
};

export const useSaveQuoteDefaultLot = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: QuoteDefaultLotSave) => (await saveQuoteDefaultLot(data)).data,
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.defaultLots }),
  });
};

export const useDeleteQuoteDefaultLot = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await deleteQuoteDefaultLot(id);
    },
    onError: (err, id) => exceptionLogger.captureException(err, { extra: { id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QuoteQueryKeys.defaultLots }),
  });
};

export const useQuoteRevisionDefaultSystems = (year: number, id: number, revisionId: number) =>
  useQuery({
    queryKey: QuoteQueryKeys.defaultSystems(year, id, revisionId),
    queryFn: async () => (await getQuoteRevisionDefaultSystems(year, id, revisionId)).data,
    enabled: year > 0 && id > 0 && revisionId >= 0,
  });

export const useSaveQuoteRevisionDefaultSystems = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, revisionId, systemIds }: RevisionKey & { systemIds: number[] }) =>
      (await saveQuoteRevisionDefaultSystems(year, id, revisionId, systemIds)).data,
    onError: (err, data) => exceptionLogger.captureException(err, { extra: { ...data } }),
    onSuccess: (data, { year, id, revisionId }) =>
      queryClient.setQueryData(QuoteQueryKeys.defaultSystems(year, id, revisionId), data),
  });
};

interface RevisionKey {
  year: number;
  id: number;
  revisionId: number;
}

interface LotPdfKey extends RevisionKey {
  position: number;
  pdfPosition: number;
}

/** PDFs printed before and after the lot. */
export const useQuoteLotPdfs = (year: number, id: number, revisionId: number, position: number) =>
  useQuery({
    queryKey: QuoteQueryKeys.lotPdfs(year, id, revisionId, position),
    queryFn: async () => (await getQuoteLotPdfs(year, id, revisionId, position)).data.pdfs,
    enabled: year > 0 && id > 0 && revisionId >= 0 && position > 0,
  });

export const useUploadQuoteLotPdf = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, revisionId, position, pdfPosition, file }: LotPdfKey & { file: File }) =>
      (await uploadQuoteLotPdf(year, id, revisionId, position, pdfPosition, file)).data.pdfs,
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: (pdfs, { year, id, revisionId, position }) =>
      queryClient.setQueryData(QuoteQueryKeys.lotPdfs(year, id, revisionId, position), pdfs),
  });
};

export const useDeleteQuoteLotPdf = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, revisionId, position, pdfPosition }: LotPdfKey) =>
      (await deleteQuoteLotPdf(year, id, revisionId, position, pdfPosition)).data.pdfs,
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: (pdfs, { year, id, revisionId, position }) =>
      queryClient.setQueryData(QuoteQueryKeys.lotPdfs(year, id, revisionId, position), pdfs),
  });
};

/** Files of the quote folder. */
export const useQuoteFiles = (year: number, id: number) =>
  useQuery({
    queryKey: QuoteQueryKeys.files(year, id),
    queryFn: async () => (await getQuoteFiles(year, id)).data,
    enabled: year > 0 && id > 0,
  });

export const useUploadQuoteFile = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, file }: { year: number; id: number; file: File }) =>
      (await uploadQuoteFile(year, id, file)).data,
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: (data, { year, id }) => queryClient.setQueryData(QuoteQueryKeys.files(year, id), data),
  });
};

export const useDeleteQuoteFile = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ year, id, path }: { year: number; id: number; path: string }) =>
      (await deleteQuoteFile(year, id, path)).data,
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: (data, { year, id }) => queryClient.setQueryData(QuoteQueryKeys.files(year, id), data),
  });
};

export const useCustomerDocuments = (customerId: number, enabled = true) =>
  useQuery({
    queryKey: QuoteQueryKeys.customerDocuments(customerId),
    queryFn: async () => (await getCustomerDocuments(customerId)).data.documents,
    enabled: enabled && customerId > 0,
    staleTime: 60 * 1000,
  });
