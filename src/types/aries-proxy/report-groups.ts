/** A status (stato_resoconto) or a type (tipo_resoconto) of report group. */
export interface ReportGroupLookup {
  id: number;
  name: string;
  /** Raw Delphi color (statuses): convert it with DelphiColorChip / color-utils. */
  color?: string | null;
  /** Type ECONOMIA: reports of intervention type 6 with economy rows. */
  isEconomy: boolean;
  /** Type GHOST: no reports can be linked. */
  isGhost: boolean;
}

export interface ReportGroupLookups {
  statuses: ReportGroupLookup[];
  types: ReportGroupLookup[];
  /** configurazione_resoconto.spese: a new report group charges the travel expenses. */
  defaultIncludeExpenses: boolean;
}

/** resoconto.inviato, as the Delphi "invio" dialog writes it. */
export const REPORT_GROUP_SENT_METHODS = [
  { id: 0, label: 'Non spedito' },
  { id: 1, label: 'Mail' },
  { id: 4, label: 'A mano' },
  { id: 5, label: 'Posta' },
  { id: 6, label: 'Fax' },
] as const;

/** DA FATTURARE and PRESENTATO: the open report groups of the dashboard. */
export const REPORT_GROUP_OPEN_STATUS_IDS = [1, 4];

export interface ReportGroupLinkedReport {
  reportId: number;
  reportYear: number;
  /** rapporto.numero, or the id when it is "C". */
  number: string;
  executionDate?: number | null;
  systemDescription?: string | null;
  interventionType?: string | null;
  reportType?: string | null;
  statusId: number;
  statusName?: string | null;
  statusColor?: string | null;
  isCompleted: boolean;
  relation?: string | null;
  totalCost: number;
  totalPrice: number;
}

export interface ReportGroupEmail {
  id: number;
  subject?: string | null;
  sentAt?: number | null;
  recipients?: string | null;
  /** reso, or sollecito_resoconto for the reminders. */
  documentType?: string | null;
  statusId: number;
  isRead: boolean;
}

export interface ReportGroup {
  id: number;
  year: number;
  date: number;
  description?: string | null;
  orderNumber?: string | null;
  customerId: number;
  customerName?: string | null;
  statusId: number;
  status?: ReportGroupLookup | null;
  typeId: number;
  type?: ReportGroupLookup | null;
  invoiceId?: number | null;
  invoiceYear?: number | null;
  sentMethod: number;
  sentAt?: number | null;
  isPrinted: boolean;
  includeExpenses: boolean;
  /** RTF, as Delphi stores it (rtfToHtml / htmlToRtf). */
  notes?: string | null;
  endNotes?: string | null;
  reportCount: number;
  maintenanceCost: number;
  maintenancePrice: number;
  rightCallCost: number;
  rightCallPrice: number;
  workCost: number;
  workPrice: number;
  travelCost: number;
  travelPrice: number;
  productsCost: number;
  productsPrice: number;
  extraCost: number;
  extraPrice: number;
  totalCost: number;
  totalPrice: number;
  /** Detail only. */
  reports?: ReportGroupLinkedReport[];
  /** Detail only. */
  emails?: ReportGroupEmail[];
}

export interface ReportGroupList {
  reportGroups: ReportGroup[];
}

export interface ReportGroupLinkedReportList {
  reports: ReportGroupLinkedReport[];
}

export interface ReportGroupTotals {
  totalPrice: number;
  totalCost: number;
  openPrice: number;
  openCost: number;
  invoicedPrice: number;
  invoicedCost: number;
}

export interface ReportGroupSearchRequest {
  search?: string;
  year?: number;
  statusId?: number;
  /** Any of these statuses (query string statusIds=1&statusIds=4). */
  statusIds?: number[];
  typeId?: number;
  customerId?: number;
  fromDate?: string;
  toDate?: string;
  pageIndex?: number;
  pageSize?: number;
}

export interface ReportGroupSaveRequest {
  customerId: number;
  /** yyyy-MM-dd */
  date: string;
  description: string;
  orderNumber: string;
  typeId: number;
  /** Ignored on insert: a new report group is DA FATTURARE. */
  statusId: number;
  sentMethod: number;
  includeExpenses: boolean;
  extraCost: number;
  extraPrice: number;
  /** RTF (plain text is accepted too). */
  notes: string;
  endNotes: string;
}
