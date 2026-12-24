import { QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ProductsQueryKeys } from './products';
import {
  applySupplierInvoicePriceReview,
  applySupplierInvoiceProductionCostReview,
  createSupplierInvoice,
  deleteSupplierInvoice,
  getReceivedSupplierEInvoices,
  getSupplierInvoiceAttachments,
  getSupplierInvoiceEInvoiceHtml,
  renderSupplierEInvoice,
  getSupplierInvoiceAvailableDocuments,
  getSupplierInvoiceLookups,
  saveSupplierInvoice,
  saveSupplierInvoiceSettings,
  setReceivedSupplierEInvoiceIgnored,
  updateSupplierInvoiceAttachments,
  uploadSupplierInvoicePdf,
  createSupplierInvoicePeriodicConfiguration,
  deleteSupplierInvoicePeriodicConfiguration,
  getSupplierInvoiceById,
  getSupplierInvoiceCausals,
  getSupplierInvoicePeriodicConfigurations,
  getSupplierInvoiceStatuses,
  getSupplierInvoiceTypes,
  getSupplierInvoices,
  getSupplierInvoicesMetadata,
  getSupplierInvoicesTotals,
  updateSupplierInvoicePeriodicConfiguration,
} from './api/supplier-invoices';
import {
  SupplierEInvoiceSource,
  SupplierInvoiceEInvoiceFile,
  SupplierInvoicePriceDecision,
  SupplierInvoiceProductionCostDecision,
  SupplierInvoiceSaveRequest,
  SupplierInvoicePeriodicConfigurationCreateRequest,
  SupplierInvoicePeriodicConfigurationSearchRequest,
  SupplierInvoicePeriodicConfigurationUpdateRequest,
  SupplierInvoiceSearchRequest,
} from '~/types/aries-proxy/supplier-invoices';

const SupplierInvoiceSearchPageSize = 50;

export const SupplierInvoiceQueryKeys = {
  all: ['SupplierInvoices'] as const,
  search: (params: SupplierInvoiceSearchRequest) => ['SupplierInvoices', 'search', params] as const,
  metadata: (params: SupplierInvoiceSearchRequest) => ['SupplierInvoices', 'metadata', params] as const,
  totals: (params: SupplierInvoiceSearchRequest) => ['SupplierInvoices', 'totals', params] as const,
  byId: (year: number, id: number) => ['SupplierInvoice', year, id] as const,
  lookups: ['SupplierInvoiceLookups'] as const,
  received: ['SupplierInvoices', 'received'] as const,
  receivedList: (ignored: boolean) => ['SupplierInvoices', 'received', { ignored }] as const,
  availableDocuments: (supplierId: number) => ['SupplierInvoices', 'availableDocuments', supplierId] as const,
  attachments: (year: number, id: number) => ['SupplierInvoice', year, id, 'attachments'] as const,
  eInvoiceHtml: (source: SupplierEInvoiceSource) =>
    source.type === 'invoice'
      ? (['SupplierInvoice', source.year, source.id, 'eInvoiceHtml'] as const)
      : (['SupplierEInvoiceFileHtml', source.key] as const),
  statuses: ['SupplierInvoiceStatuses'] as const,
  types: ['SupplierInvoiceTypes'] as const,
  causals: ['SupplierInvoiceCausals'] as const,
  periodicConfigurations: ['SupplierInvoicePeriodicConfigurations'] as const,
  periodicConfigurationsSearch: (params: SupplierInvoicePeriodicConfigurationSearchRequest) =>
    ['SupplierInvoicePeriodicConfigurations', 'search', params] as const,
};

export const useSupplierInvoicesSearch = (params: SupplierInvoiceSearchRequest) => {
  return useInfiniteQuery({
    queryKey: SupplierInvoiceQueryKeys.search(params),
    queryFn: async ({ pageParam }) => {
      const pageSize = params.pageSize ?? SupplierInvoiceSearchPageSize;
      const pageIndex = pageParam ? Number(pageParam) : (params.pageIndex ?? 1);
      const res = await getSupplierInvoices({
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
      if (data.supplierInvoices.length < (params.pageSize ?? SupplierInvoiceSearchPageSize)) {
        return undefined;
      }

      const args = data.pageParam;
      return (Number(args.pageIndex) + 1).toString();
    },
  });
};

export const useSupplierInvoicesMetadata = (params: SupplierInvoiceSearchRequest) => {
  return useQuery({
    queryKey: SupplierInvoiceQueryKeys.metadata(params),
    queryFn: async () => (await getSupplierInvoicesMetadata(params)).data,
  });
};

export const useSupplierInvoicesTotals = (params: SupplierInvoiceSearchRequest) => {
  return useQuery({
    queryKey: SupplierInvoiceQueryKeys.totals(params),
    queryFn: async () => (await getSupplierInvoicesTotals(params)).data,
  });
};

export const useSupplierInvoiceById = (year: number, id: number, options?: { includes?: string }) => {
  return useQuery({
    queryKey: SupplierInvoiceQueryKeys.byId(year, id),
    queryFn: async () => (await getSupplierInvoiceById(year, id, options)).data,
    enabled: !!year && !!id,
  });
};

export const useSupplierInvoiceStatuses = () => {
  return useQuery({
    queryKey: SupplierInvoiceQueryKeys.statuses,
    queryFn: async () => (await getSupplierInvoiceStatuses()).data,
  });
};

export const useSupplierInvoiceTypes = () => {
  return useQuery({
    queryKey: SupplierInvoiceQueryKeys.types,
    queryFn: async () => (await getSupplierInvoiceTypes()).data,
  });
};

export const useSupplierInvoiceCausals = () => {
  return useQuery({
    queryKey: SupplierInvoiceQueryKeys.causals,
    queryFn: async () => (await getSupplierInvoiceCausals()).data,
  });
};

export const useSupplierInvoicePeriodicConfigurationsSearch = (
  params: SupplierInvoicePeriodicConfigurationSearchRequest,
) => {
  return useInfiniteQuery({
    queryKey: SupplierInvoiceQueryKeys.periodicConfigurationsSearch(params),
    queryFn: async ({ pageParam }) => {
      const pageSize = params.pageSize ?? SupplierInvoiceSearchPageSize;
      const pageIndex = pageParam ? Number(pageParam) : (params.pageIndex ?? 1);
      const res = await getSupplierInvoicePeriodicConfigurations({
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
      if (data.periodicConfigurations.length < (params.pageSize ?? SupplierInvoiceSearchPageSize)) {
        return undefined;
      }

      const args = data.pageParam;
      return (Number(args.pageIndex) + 1).toString();
    },
  });
};

export const useCreateSupplierInvoicePeriodicConfiguration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SupplierInvoicePeriodicConfigurationCreateRequest) =>
      (await createSupplierInvoicePeriodicConfiguration(data)).data,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.periodicConfigurations }),
        queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.all }),
      ]),
  });
};

export const useUpdateSupplierInvoicePeriodicConfiguration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: SupplierInvoicePeriodicConfigurationUpdateRequest }) =>
      (await updateSupplierInvoicePeriodicConfiguration(id, data)).data,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.periodicConfigurations }),
        queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.all }),
      ]),
  });
};

export const useDeleteSupplierInvoicePeriodicConfiguration = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSupplierInvoicePeriodicConfiguration,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.periodicConfigurations }),
        queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.all }),
      ]),
  });
};

export const useSupplierInvoiceLookups = () =>
  useQuery({
    queryKey: SupplierInvoiceQueryKeys.lookups,
    queryFn: async () => (await getSupplierInvoiceLookups()).data,
    staleTime: 5 * 60 * 1000,
  });

export const useSupplierInvoiceAvailableDocuments = (supplierId: number) =>
  useQuery({
    queryKey: SupplierInvoiceQueryKeys.availableDocuments(supplierId),
    queryFn: async () => (await getSupplierInvoiceAvailableDocuments(supplierId)).data.documents,
    refetchOnMount: 'always',
  });

export const useReceivedSupplierEInvoices = ({
  enabled = true,
  ignored = false,
}: { enabled?: boolean; ignored?: boolean } = {}) =>
  useQuery({
    queryKey: SupplierInvoiceQueryKeys.receivedList(ignored),
    queryFn: async () => (await getReceivedSupplierEInvoices(ignored)).data.invoices,
    enabled,
  });

export const useSetReceivedSupplierEInvoiceIgnored = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ignored }: { id: string; ignored: boolean }) => setReceivedSupplierEInvoiceIgnored(id, ignored),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SupplierInvoiceQueryKeys.received }),
  });
};

export const useSupplierEInvoiceHtml = (source: SupplierEInvoiceSource) =>
  useQuery({
    queryKey: SupplierInvoiceQueryKeys.eInvoiceHtml(source),
    queryFn: async () =>
      (source.type === 'invoice'
        ? await getSupplierInvoiceEInvoiceHtml(source.year, source.id)
        : await renderSupplierEInvoice(source.file)
      ).data,
    // The file doesn't change: a refetch would only reload the frame and lose its scroll.
    staleTime: Infinity,
    retry: false,
  });

export const useSupplierInvoiceAttachments = (year: number, id: number) =>
  useQuery({
    queryKey: SupplierInvoiceQueryKeys.attachments(year, id),
    queryFn: async () => (await getSupplierInvoiceAttachments(year, id)).data.attachments,
  });

/** An invoice changes lists, details, installments, dashboard, product prices and the DDTs to invoice. */
const invalidateInvoices = (queryClient: QueryClient) =>
  Promise.all(
    [['SupplierInvoices'], ['SupplierInvoice'], ['SupplierInvoiceInstallments'], SupplierInvoiceQueryKeys.lookups].map(
      (queryKey) => queryClient.invalidateQueries({ queryKey }),
    ),
  );

const useInvoiceMutation = <T, R>(mutationFn: (args: T) => Promise<R>) => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => invalidateInvoices(queryClient) });
};

export const useCreateSupplierInvoice = () =>
  useInvoiceMutation(async (data: SupplierInvoiceSaveRequest) => (await createSupplierInvoice(data)).data);

export const useSaveSupplierInvoice = () =>
  useInvoiceMutation(
    async ({ year, id, data }: { year: number; id: number; data: SupplierInvoiceSaveRequest }) =>
      (await saveSupplierInvoice(year, id, data)).data,
  );

export const useDeleteSupplierInvoice = () =>
  useInvoiceMutation(({ year, id }: { year: number; id: number }) => deleteSupplierInvoice(year, id));

export const useApplySupplierInvoicePriceReview = () =>
  useInvoiceMutation(
    ({
      year,
      id,
      data,
    }: {
      year: number;
      id: number;
      data: { prices: SupplierInvoicePriceDecision[]; preferredProductCodes: string[] };
    }) => applySupplierInvoicePriceReview(year, id, data),
  );

/** Sets the production cost type of products of the invoice: the products change, not the invoice. */
export const useApplySupplierInvoiceProductionCostReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      year,
      id,
      products,
    }: {
      year: number;
      id: number;
      products: SupplierInvoiceProductionCostDecision[];
    }) => applySupplierInvoiceProductionCostReview(year, id, products),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ProductsQueryKeys.all }),
  });
};

export const useUploadSupplierInvoicePdf = () =>
  useInvoiceMutation(({ year, id, file }: { year: number; id: number; file: File }) =>
    uploadSupplierInvoicePdf(year, id, file),
  );

export const useUpdateSupplierInvoiceAttachments = () =>
  useInvoiceMutation(({ year, id, data }: { year: number; id: number; data: SupplierInvoiceEInvoiceFile }) =>
    updateSupplierInvoiceAttachments(year, id, data),
  );

export const useSaveSupplierInvoiceSettings = () => useInvoiceMutation(saveSupplierInvoiceSettings);
