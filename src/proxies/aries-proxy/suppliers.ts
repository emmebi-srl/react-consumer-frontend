import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import useExceptionLogger from '~/hooks/useExceptionLogger';
import { SupplierSaveRequest, SupplierSearchRequest } from '~/types/aries-proxy/suppliers';
import {
  createSupplier,
  deleteSupplier,
  getSupplierById,
  getSupplierLookups,
  getSuppliers,
  getSuppliersMetadata,
  searchSupplierBankBranches,
  searchSuppliers,
  updateSupplier,
} from './api/suppliers';

const SupplierAutocompletePageSize = 20;
const SupplierListPageSize = 50;

export const SupplierQueryKeys = {
  all: ['suppliers'] as const,
  search: (searchText: string) => ['suppliers', 'search', searchText] as const,
  list: (params: SupplierSearchRequest) => ['suppliers', 'list', params] as const,
  metadata: (params: SupplierSearchRequest) => ['suppliers', 'metadata', params] as const,
  byId: (id: number) => ['suppliers', 'detail', id] as const,
  lookups: ['suppliers', 'lookups'] as const,
  bankBranches: (search: string) => ['suppliers', 'bank-branches', search] as const,
};

export const useSuppliersSearch = (searchText: string) => {
  return useQuery({
    queryKey: SupplierQueryKeys.search(searchText),
    queryFn: async () => {
      const response = await getSuppliers({
        search: searchText || undefined,
        pageIndex: 1,
        pageSize: SupplierAutocompletePageSize,
      });

      return response.data.suppliers;
    },
  });
};

export const useSupplierList = (params: SupplierSearchRequest) =>
  useInfiniteQuery({
    queryKey: SupplierQueryKeys.list(params),
    queryFn: async ({ pageParam }) =>
      (await searchSuppliers({ ...params, pageIndex: pageParam, pageSize: SupplierListPageSize })).data,
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      lastPage.suppliers.length < SupplierListPageSize ? undefined : lastPageParam + 1,
  });

export const useSuppliersMetadata = (params: SupplierSearchRequest) =>
  useQuery({
    queryKey: SupplierQueryKeys.metadata(params),
    queryFn: async () => (await getSuppliersMetadata(params)).data,
  });

export const useSupplierLookups = () =>
  useQuery({
    queryKey: SupplierQueryKeys.lookups,
    queryFn: async () => (await getSupplierLookups()).data,
  });

export const useSupplierBankBranches = (search: string) =>
  useQuery({
    queryKey: SupplierQueryKeys.bankBranches(search),
    queryFn: async () => (await searchSupplierBankBranches(search)).data.banks,
    enabled: search.length >= 2,
  });

export const useSupplierById = (id: number) =>
  useQuery({
    queryKey: SupplierQueryKeys.byId(id),
    queryFn: async () => (await getSupplierById(id)).data.suppliers.at(0) ?? null,
    enabled: !!id,
  });

export const useCreateSupplier = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: SupplierSaveRequest) => (await createSupplier(data)).data.suppliers.at(0),
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SupplierQueryKeys.all }),
  });
};

export const useUpdateSupplier = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: SupplierSaveRequest }) =>
      (await updateSupplier(id, data)).data.suppliers.at(0),
    onError: (err, { id }) => exceptionLogger.captureException(err, { extra: { id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SupplierQueryKeys.all }),
  });
};

export const useDeleteSupplier = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await deleteSupplier(id);
    },
    onError: (err, id) => exceptionLogger.captureException(err, { extra: { id } }),
    onSuccess: (_data, id) => {
      // The detail is still open: reloading it would only show "not found".
      queryClient.removeQueries({ queryKey: SupplierQueryKeys.byId(id), type: 'inactive' });
      return queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] === SupplierQueryKeys.all[0] && queryKey[1] !== 'detail',
      });
    },
  });
};

/** Any change to contacts, destinations, banks, brands or notes of a supplier: reloads its detail. */
export const useMutateSupplierDetail = () => {
  const exceptionLogger = useExceptionLogger();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: () => Promise<unknown>) => {
      await request();
    },
    onError: (err) => exceptionLogger.captureException(err),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SupplierQueryKeys.all }),
  });
};
