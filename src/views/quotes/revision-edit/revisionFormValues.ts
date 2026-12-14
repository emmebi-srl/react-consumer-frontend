import { format } from 'date-fns';
import { Quote, QuoteRevision, QuoteRevisionUpdate, QuoteUpdate } from '~/types/aries-proxy/quotes';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';
import { decodeRtf } from '~/utils/rtf-utils';
import { htmlToRtf, rtfToHtml } from '~/utils/rtf-utils/rtf-html';
import { parseNumber } from '../lot-edit/lotEditorState';

export interface RevisionCustomerOption {
  id: number;
  name: string;
}

/** Revision editor (Delphi TFQuoteEditor): quote fields and revision fields, saved together. */
export interface RevisionFormValues {
  customer: RevisionCustomerOption | null;
  destinationId: number | '';
  // Quote (preventivo)
  statusId: number | '';
  createdAt: string;
  /** `tipo_preventivo` column: NUOVO, AMPLIAMENTO… (`tipo_intprev`). */
  quoteTypeId: number | '';
  /** `tipo` column: "Documento per" (`tipo_preventivo` table). */
  typeId: number | '';
  agentId: number | '';
  forEmployeeId: number | '';
  fromEmployeeId: number | '';
  reportedBy: string;
  internalNote: string;
  // Revision conditions
  revisionDate: string;
  subscriptionId: number | '';
  hourPrice: string;
  hourCost: string;
  discountPercent: string;
  vatId: number | '';
  markUpType: number;
  markUpPercentage: string;
  // Document
  /** "Impianti predefiniti", sorted by id. */
  defaultSystemIds: number[];
  courtesy: string;
  subject: string;
  siteIn: string;
  /** HTML of the rich text editor. */
  bodyHtml: string;
  noteHtml: string;
}

const toDateInput = (unix?: number | null) =>
  unix ? format(getDateByUnixtimestamp({ unixTimestamp: unix }), 'yyyy-MM-dd') : '';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, '<br>');

/** HTML of the body: the RTF when there is one, else the plain text (old revisions). */
export const bodyHtmlOf = (revision: QuoteRevision) =>
  revision.bodyRtf?.trim() ? rtfToHtml(revision.bodyRtf) : escapeHtml(revision.body ?? '');

export const noteHtmlOf = (revision: QuoteRevision) => rtfToHtml(revision.note);

const idOrEmpty = (value?: number | null): number | '' => (value ? value : '');

export const toRevisionFormValues = (
  quote: Quote,
  revision: QuoteRevision,
  defaultSystemIds: number[],
  customerName?: string | null,
): RevisionFormValues => ({
  customer: revision.customerId
    ? {
        id: revision.customerId,
        name: customerName ?? revision.customer?.companyName ?? `Cliente ${revision.customerId}`,
      }
    : null,
  destinationId: idOrEmpty(revision.destinationId),
  statusId: idOrEmpty(quote.statusId),
  createdAt: toDateInput(quote.createdAt),
  quoteTypeId: idOrEmpty(quote.quoteTypeId),
  typeId: idOrEmpty(quote.typeId),
  agentId: idOrEmpty(quote.agentId),
  forEmployeeId: idOrEmpty(quote.forEmployeeId),
  fromEmployeeId: idOrEmpty(quote.fromEmployeeId),
  reportedBy: quote.reportedBy ?? '',
  internalNote: quote.note ?? '',
  revisionDate: toDateInput(revision.revisionDate),
  subscriptionId: idOrEmpty(revision.subscriptionId),
  hourPrice: String(revision.hourPrice),
  hourCost: String(revision.hourCost),
  discountPercent: String(revision.discountPercent),
  vatId: idOrEmpty(revision.vatId),
  markUpType: revision.markUpType ?? 0,
  markUpPercentage: String(revision.markUpPercentage ?? 0),
  defaultSystemIds: [...defaultSystemIds].sort((a, b) => a - b),
  courtesy: revision.courtesy ?? '',
  subject: revision.subject ?? '',
  siteIn: revision.siteIn ?? '',
  bodyHtml: bodyHtmlOf(revision),
  noteHtml: noteHtmlOf(revision),
});

/** The PATCH keeps a field when it is null: 0 and '' clear it. */
const idOrZero = (value: number | '') => (value === '' ? 0 : value);

export const toQuoteUpdate = (values: RevisionFormValues): QuoteUpdate => ({
  statusId: idOrZero(values.statusId),
  createdAt: values.createdAt || undefined,
  quoteTypeId: idOrZero(values.quoteTypeId),
  typeId: idOrZero(values.typeId),
  agentId: idOrZero(values.agentId),
  forEmployeeId: idOrZero(values.forEmployeeId),
  fromEmployeeId: idOrZero(values.fromEmployeeId),
  reportedBy: values.reportedBy.trim(),
  note: values.internalNote.trim(),
});

/** Body and notes are sent only when edited, so the RTF written by Delphi stays as it is. */
export const toRevisionUpdate = (values: RevisionFormValues, revision: QuoteRevision): QuoteRevisionUpdate => {
  const update: QuoteRevisionUpdate = {
    customerId: values.customer?.id,
    destinationId: idOrZero(values.destinationId),
    revisionDate: values.revisionDate || null,
    subscriptionId: idOrZero(values.subscriptionId),
    hourPrice: parseNumber(values.hourPrice),
    hourCost: parseNumber(values.hourCost),
    discountPercent: parseNumber(values.discountPercent),
    vatId: values.vatId === '' ? undefined : values.vatId,
    markUpType: values.markUpType,
    markUpPercentage: parseNumber(values.markUpPercentage),
    courtesy: values.courtesy.trim(),
    subject: values.subject.trim(),
    siteIn: values.siteIn.trim(),
  };
  if (values.bodyHtml !== bodyHtmlOf(revision)) {
    const rtf = htmlToRtf(values.bodyHtml);
    update.bodyRtf = rtf;
    update.body = rtf ? decodeRtf(rtf) : '';
  }
  if (values.noteHtml !== noteHtmlOf(revision)) update.note = htmlToRtf(values.noteHtml);
  return update;
};
