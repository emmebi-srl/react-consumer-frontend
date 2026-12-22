import { useMutation, useQueryClient } from '@tanstack/react-query';
import { renewSim, replaceMaterials, setDeadlineReminder, setPeriodicCheckExecuted } from './api/deadlines';
import { DashboardQueryKeys } from './dashboard';
import {
  DeadlineReminderSaveRequest,
  MaterialReplacementSaveRequest,
  PeriodicCheckExecutionSaveRequest,
  SimRenewalSaveRequest,
} from '~/types/aries-proxy/deadlines';

/** Every action changes the deadlines: the dashboard (timeline and its counters) is read again. */
const useDeadlineMutation = <TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DashboardQueryKeys.all }),
  });
};

export const useSetDeadlineReminder = () =>
  useDeadlineMutation(async (data: DeadlineReminderSaveRequest) => {
    await setDeadlineReminder(data);
  });

export const useSetPeriodicCheckExecuted = () =>
  useDeadlineMutation(async ({ id, data }: { id: number; data: PeriodicCheckExecutionSaveRequest }) => {
    await setPeriodicCheckExecuted(id, data);
  });

export const useReplaceMaterials = () =>
  useDeadlineMutation(async (data: MaterialReplacementSaveRequest) => (await replaceMaterials(data)).data);

export const useRenewSim = () =>
  useDeadlineMutation(async ({ id, data }: { id: number; data: SimRenewalSaveRequest }) => {
    await renewSim(id, data);
  });
