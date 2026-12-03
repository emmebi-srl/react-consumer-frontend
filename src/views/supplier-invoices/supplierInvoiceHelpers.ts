import { RouteConfig } from '~/routes/routeConfig';
import { SupplierInvoiceEInvoiceFile } from '~/types/aries-proxy/supplier-invoices';

export const E_INVOICE_ACCEPT = '.xml,.p7m';

/** Query string of "Da importare": id of the invoice received by SDICoop. */
export const RECEIVED_ID_PARAM = 'receivedId';

/** Includes of aside and editor. */
export const SUPPLIER_INVOICE_DETAIL_INCLUDES =
  'supplier,status,type,causal,products,payment_condition,activity,documents,vehicles';

export const supplierInvoiceLink = (invoice: { year: number; id: number }) =>
  RouteConfig.SupplierInvoiceDetail.buildLink({ year: String(invoice.year), invoiceId: String(invoice.id) });

/** Base64 without the data url prefix. */
export const readEInvoiceFile = (file: File) =>
  new Promise<SupplierInvoiceEInvoiceFile>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('read error'));
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      resolve({ fileName: file.name, content: url.slice(url.indexOf(',') + 1), bodyIndex: 0 });
    };
    reader.readAsDataURL(file);
  });

export const downloadBlob = (content: BlobPart, fileName: string) => {
  const url = URL.createObjectURL(new Blob([content]));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
