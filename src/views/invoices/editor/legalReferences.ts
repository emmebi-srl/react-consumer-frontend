import { VatNatureReference, VatType, VatTypeNote } from '~/types/aries-proxy/invoices';
import { toDateInput } from './invoiceFormValues';

/** String100LatinType of the FatturaPA schema. */
export const LEGAL_REFERENCE_MAX_LENGTH = 100;

/** First invoice date of the Testo Unico IVA (D.Lgs. 10/2026). */
const VAT_CODE_START = '2027-01-01';
/** DPR 633/72, DL 331/93 and L. 190/2014, repealed by it. Same rule as EInvoiceLegalReference in the backend. */
const REPEALED_LAW = /\b633\s*\/\s*(19)?72\b|\b331\s*\/\s*(19)?93\b|\b190\s*\/\s*(20)?14\b/;

const isValidAt = (reference: VatNatureReference, invoiceDate: string) =>
  invoiceDate >= toDateInput(reference.startDate) &&
  (!reference.endDate || invoiceDate <= toDateInput(reference.endDate));

/** Suggestions for the nature by the date of the invoice (yyyy-MM-dd), not by today: a 2026 draft keeps the 2026 ones. */
export const getLegalReferences = (
  references: VatNatureReference[],
  natureCode: string | null | undefined,
  invoiceDate: string,
) => references.filter((reference) => reference.eInvoiceCode === natureCode && isValidAt(reference, invoiceDate));

/** True when the text quotes laws not in force at the date of the invoice: only a warning, the text is kept. */
export const isLegalReferenceOutdated = (text: string, references: VatNatureReference[], invoiceDate: string) => {
  const plain = text.trim().replace(/\s+/g, ' ');
  if (!plain) return false;
  const same = references.filter((reference) => reference.text.toLowerCase() === plain.toLowerCase());
  if (same.length) return !same.some((reference) => isValidAt(reference, invoiceDate));
  return invoiceDate >= VAT_CODE_START && REPEALED_LAW.test(plain);
};

/** Note of the VAT type at the date of the invoice: a past text up to its end date, then the current description. */
export const getVatNote = (vat: VatType, notes: VatTypeNote[], invoiceDate: string) =>
  notes
    .filter((note) => note.vatId === vat.id && invoiceDate <= toDateInput(note.endDate))
    .sort((a, b) => a.endDate - b.endDate)
    .at(0)?.description ?? vat.description;
