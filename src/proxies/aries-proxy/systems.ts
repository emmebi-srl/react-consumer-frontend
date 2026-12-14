import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import _isEmpty from 'lodash/isEmpty';
import {
  createSystemSubscriptionCampaignRequest,
  getExpiringSystemComponents,
  getSystemPeriodicChecks,
  getSystems,
  getSystemsMetadata,
} from './api/systems';
import {
  System,
  SystemExpiringComponentRequest,
  SystemPeriodicCheckRequest,
  SystemSearchRequest,
  SystemSubscriptionCampaignRequest,
} from '~/types/aries-proxy/systems';

const SystemListPageSize = 100;
const SystemAutocompletePageSize = 20;

export const SystemsQueryKeys = {
  list: (params: SystemSearchRequest) => ['systems', 'list', params] as const,
  metadata: (params: SystemSearchRequest) => ['systems', 'metadata', params] as const,
  search: (searchText: string) => ['systems', 'search', searchText] as const,
  byIds: (systemIds: number[]) => ['systems', 'byIds', [...systemIds].sort((a, b) => a - b)] as const,
  periodicChecks: (params: SystemPeriodicCheckRequest) => ['systems', 'periodic-checks', params] as const,
  expiringComponents: (params: SystemExpiringComponentRequest) => ['systems', 'expiring-components', params] as const,
};

/** Creates the subscription proposal of a system (confirmed from the assistant chat). */
export const useCreateSystemSubscriptionCampaignRequest = () => {
  return useMutation({
    mutationFn: async ({ systemId, request }: { systemId: number; request: SystemSubscriptionCampaignRequest }) =>
      (await createSystemSubscriptionCampaignRequest(systemId, request)).data,
  });
};

export const useSystemPeriodicChecks = (params: SystemPeriodicCheckRequest) => {
  return useQuery({
    queryKey: SystemsQueryKeys.periodicChecks(params),
    queryFn: async () => (await getSystemPeriodicChecks(params)).data.periodicChecks,
  });
};

export const useExpiringSystemComponents = (params: SystemExpiringComponentRequest) => {
  return useQuery({
    queryKey: SystemsQueryKeys.expiringComponents(params),
    queryFn: async () => (await getExpiringSystemComponents(params)).data.components,
    enabled: !!params.toDate,
  });
};

export const useSystems = (params: SystemSearchRequest) => {
  return useInfiniteQuery({
    queryKey: SystemsQueryKeys.list(params),
    queryFn: async ({ pageParam }) => {
      const pageIndex = pageParam ? Number(pageParam) : (params.pageIndex ?? 1);
      const pageSize = params.pageSize ?? SystemListPageSize;
      const response = await getSystems({
        ...params,
        pageIndex,
        pageSize,
      });

      return {
        ...response.data,
        pageParam: {
          pageIndex,
          pageSize,
        },
      };
    },
    initialPageParam: '',
    getNextPageParam: (data) => {
      if (data.systems.length < (params.pageSize ?? SystemListPageSize)) {
        return undefined;
      }

      return (Number(data.pageParam.pageIndex) + 1).toString();
    },
  });
};

export const useSystemsMetadata = (params: SystemSearchRequest) => {
  return useQuery({
    queryKey: SystemsQueryKeys.metadata(params),
    queryFn: async () => (await getSystemsMetadata(params)).data,
  });
};

export const useSystemsSearch = (searchText: string) => {
  return useQuery({
    queryKey: SystemsQueryKeys.search(searchText),
    queryFn: async () => {
      const response = await getSystems({
        search: searchText,
        pageIndex: 1,
        pageSize: SystemAutocompletePageSize,
      });
      return response.data;
    },
    enabled: !_isEmpty(searchText),
  });
};

export const useSystemsByIds = (systemIds: number[]) => {
  return useQuery({
    queryKey: SystemsQueryKeys.byIds(systemIds),
    queryFn: async () => {
      const uniqueIds = [...new Set(systemIds)].sort((a, b) => a - b);
      const responses = await Promise.all(
        uniqueIds.map(
          async (systemId) =>
            (
              await getSystems({
                search: String(systemId),
                pageIndex: 1,
                pageSize: SystemAutocompletePageSize,
              })
            ).data,
        ),
      );

      return responses.reduce<Record<number, System>>((acc, response, index) => {
        const requestedId = uniqueIds[index];
        if (!requestedId) {
          return acc;
        }

        const system = response.systems.find((item) => item.id === requestedId);
        if (system) {
          acc[requestedId] = system;
        }

        return acc;
      }, {});
    },
    enabled: systemIds.length > 0,
  });
};

/** Systems of a customer (e.g. to link a quote lot to one of them). */
export const useCustomerSystems = (customerId?: number | null) => {
  return useQuery({
    queryKey: ['systems', 'customer', customerId ?? 0] as const,
    queryFn: async () =>
      (await getSystems({ customerId: customerId as number, pageIndex: 1, pageSize: 100 })).data.systems,
    enabled: !!customerId,
  });
};
