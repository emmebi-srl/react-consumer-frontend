import ariesServicesClient from '~/clients/aries-services-client';
import {
  DeadlineReminderSaveRequest,
  MaterialReplacementResult,
  MaterialReplacementSaveRequest,
  PeriodicCheckExecutionSaveRequest,
  SimRenewalSaveRequest,
} from '~/types/aries-proxy/deadlines';

export const setDeadlineReminder = (data: DeadlineReminderSaveRequest) => {
  return ariesServicesClient.put<void>('deadline/reminder', data);
};

export const setPeriodicCheckExecuted = (id: number, data: PeriodicCheckExecutionSaveRequest) => {
  return ariesServicesClient.put<void>(`deadline/periodic-check/${id}/execution`, data);
};

export const replaceMaterials = (data: MaterialReplacementSaveRequest) => {
  return ariesServicesClient.post<MaterialReplacementResult>('deadline/material/replacement', data);
};

export const renewSim = (id: number, data: SimRenewalSaveRequest) => {
  return ariesServicesClient.post<void>(`deadline/sim/${id}/renewal`, data);
};
