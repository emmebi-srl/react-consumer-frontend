import { format } from 'date-fns';
import { ReportGroup, ReportGroupSaveRequest } from '~/types/aries-proxy/report-groups';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';
import { htmlToRtf, rtfToHtml } from '~/utils/rtf-utils/rtf-html';

export interface ReportGroupCustomerOption {
  id: number;
  name: string;
}

export interface ReportGroupFormValues {
  customer: ReportGroupCustomerOption | null;
  /** yyyy-MM-dd */
  date: string;
  description: string;
  orderNumber: string;
  typeId: number | '';
  statusId: number;
  sentMethod: number;
  includeExpenses: boolean;
  extraCost: string;
  extraPrice: string;
  /** HTML of the RichTextField. */
  notes: string;
  endNotes: string;
}

/** Size of the text without one, as the Delphi memos: 8pt the notes, 12pt the end notes (half points). */
const NOTES_FONT_SIZE = 16;
const END_NOTES_FONT_SIZE = 24;

/** A new report group: today, type RESOCONTO (the first one), DA FATTURARE, travel expenses from the settings. */
export const newReportGroupFormValues = (
  defaultTypeId: number | undefined,
  includeExpenses: boolean,
  today = new Date(),
): ReportGroupFormValues => ({
  customer: null,
  date: format(today, 'yyyy-MM-dd'),
  description: '',
  orderNumber: '',
  typeId: defaultTypeId ?? '',
  statusId: 1,
  sentMethod: 0,
  includeExpenses,
  extraCost: '0',
  extraPrice: '0',
  notes: '',
  endNotes: '',
});

export const toReportGroupFormValues = (reportGroup: ReportGroup): ReportGroupFormValues => ({
  customer: { id: reportGroup.customerId, name: reportGroup.customerName ?? `Cliente ${reportGroup.customerId}` },
  date: format(getDateByUnixtimestamp({ unixTimestamp: reportGroup.date }), 'yyyy-MM-dd'),
  description: reportGroup.description ?? '',
  orderNumber: reportGroup.orderNumber ?? '',
  typeId: reportGroup.typeId,
  statusId: reportGroup.statusId,
  sentMethod: reportGroup.sentMethod,
  includeExpenses: reportGroup.includeExpenses,
  extraCost: String(reportGroup.extraCost),
  extraPrice: String(reportGroup.extraPrice),
  notes: rtfToHtml(reportGroup.notes),
  endNotes: rtfToHtml(reportGroup.endNotes),
});

/** The RTF loaded when the HTML wasn't edited, so the Delphi RTF stays as it is; otherwise the RTF of the HTML. */
const toRtf = (html: string, original: string | null | undefined, defaultFontSize: number) =>
  original != null && html === rtfToHtml(original) ? original : htmlToRtf(html, defaultFontSize);

/** Amounts typed with the Italian comma: "12,5" is 12.5; empty is 0. */
export const parseAmount = (value: string) => {
  const normalized = value.trim().replace(/\./g, '').replace(',', '.');
  if (!normalized) return 0;
  const amount = Number(value.includes(',') ? normalized : value.trim());
  return Number.isFinite(amount) ? amount : NaN;
};

/** original: the report group being edited, missing for a new one. */
export const toReportGroupSaveRequest = (
  values: ReportGroupFormValues,
  original?: Pick<ReportGroup, 'notes' | 'endNotes'>,
): ReportGroupSaveRequest => ({
  customerId: values.customer?.id ?? 0,
  date: values.date,
  description: values.description.trim(),
  orderNumber: values.orderNumber.trim(),
  typeId: Number(values.typeId),
  statusId: values.statusId,
  sentMethod: values.sentMethod,
  includeExpenses: values.includeExpenses,
  extraCost: parseAmount(values.extraCost),
  extraPrice: parseAmount(values.extraPrice),
  notes: toRtf(values.notes, original?.notes, NOTES_FONT_SIZE),
  endNotes: toRtf(values.endNotes, original?.endNotes, END_NOTES_FONT_SIZE),
});
