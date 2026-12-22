import { DashboardTimelineItem } from './dashboard';

/** Dates as "yyyy-MM-dd". */
export interface DeadlineReminderSaveRequest {
  type: DashboardTimelineItem['type'];
  id: number;
  systemId?: number | null;
  productCode?: string | null;
  position?: number | null;
  /** "Richiesta invio promemoria": true = da inviare, false = da gestire. */
  sendRequested: boolean;
  reminderDate: string;
  contactId: number;
}

export interface PeriodicCheckExecutionSaveRequest {
  executedOn: string;
  reportId?: number | null;
  reportYear?: number | null;
  note?: string | null;
}

export interface MaterialReplacementSaveRequest {
  systemId: number;
  productCode: string;
  position: number;
  replacedOn: string;
  /** Null: from the months of the product, if any. */
  expirationDate?: string | null;
}

export interface MaterialReplacementResult {
  replacedCount: number;
}

export interface SimRenewalSaveRequest {
  renewedOn: string;
  amount: number;
  expirationDate: string;
  notes?: string | null;
}
