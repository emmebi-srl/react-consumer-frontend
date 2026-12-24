import ariesServicesClient from '~/clients/aries-services-client';
import {
  SupplierInvoiceAttachment,
  SupplierInvoiceDocument,
  SupplierInvoiceDocumentKey,
  SupplierInvoiceEInvoiceFile,
  SupplierInvoiceEInvoiceHtml,
  SupplierInvoiceEInvoicePreview,
  SupplierInvoiceEInvoicePreviewRequest,
  SupplierInvoiceLookups,
  SupplierInvoiceNewSupplier,
  SupplierInvoicePriceDecision,
  SupplierInvoicePriceReview,
  SupplierInvoiceProductDefaults,
  SupplierInvoiceProductionCostDecision,
  SupplierInvoiceProductionCostReview,
  SupplierInvoiceReceived,
  SupplierInvoiceRow,
  SupplierInvoiceSaveRequest,
  SupplierInvoiceSaveResult,
  SupplierInvoiceCausalList,
  SupplierInvoiceList,
  SupplierInvoicePeriodicConfigurationCreateRequest,
  SupplierInvoicePeriodicConfigurationList,
  SupplierInvoicePeriodicConfigurationSearchRequest,
  SupplierInvoicePeriodicConfigurationUpdateRequest,
  SupplierInvoiceSearchRequest,
  SupplierInvoiceSearchTotals,
  SupplierInvoiceStatusList,
  SupplierInvoiceTypeList,
} from '~/types/aries-proxy/supplier-invoices';
import { SearchMetadata } from '~/types/aries-proxy/shared';

export const getSupplierInvoices = (req: SupplierInvoiceSearchRequest) => {
  return ariesServicesClient.get<SupplierInvoiceList>('supplier-invoice', { params: req });
};

export const getSupplierInvoicesMetadata = (req: SupplierInvoiceSearchRequest) => {
  return ariesServicesClient.get<SearchMetadata>('supplier-invoice/metadata', { params: req });
};

/** Requires the totals permission of the module. */
export const getSupplierInvoicesTotals = (req: SupplierInvoiceSearchRequest) => {
  return ariesServicesClient.get<SupplierInvoiceSearchTotals>('supplier-invoice/totals', { params: req });
};

export const getSupplierInvoiceById = (year: number, id: number, options?: { includes?: string }) => {
  return ariesServicesClient.get<SupplierInvoiceList>(`supplier-invoice/${year}/${id}`, { params: options });
};

export const getSupplierInvoiceStatuses = () => {
  return ariesServicesClient.get<SupplierInvoiceStatusList>('supplier-invoice/status');
};

export const getSupplierInvoiceTypes = () => {
  return ariesServicesClient.get<SupplierInvoiceTypeList>('supplier-invoice/type');
};

export const getSupplierInvoiceCausals = () => {
  return ariesServicesClient.get<SupplierInvoiceCausalList>('supplier-invoice/causal');
};

export const getSupplierInvoicePeriodicConfigurations = (req?: SupplierInvoicePeriodicConfigurationSearchRequest) => {
  return ariesServicesClient.get<SupplierInvoicePeriodicConfigurationList>('supplier-invoice/periodic-configuration', {
    params: req,
  });
};

export const createSupplierInvoicePeriodicConfiguration = (
  model: SupplierInvoicePeriodicConfigurationCreateRequest,
) => {
  return ariesServicesClient.post<SupplierInvoicePeriodicConfigurationList>(
    'supplier-invoice/periodic-configuration',
    model,
  );
};

export const updateSupplierInvoicePeriodicConfiguration = (
  id: number,
  model: SupplierInvoicePeriodicConfigurationUpdateRequest,
) => {
  return ariesServicesClient.patch<SupplierInvoicePeriodicConfigurationList>(
    `supplier-invoice/periodic-configuration/${id}`,
    model,
  );
};

export const deleteSupplierInvoicePeriodicConfiguration = (id: number) => {
  return ariesServicesClient.delete(`supplier-invoice/periodic-configuration/${id}`);
};

const invoicePath = (year: number, id: number) => `supplier-invoice/${year}/${id}`;

export const getSupplierInvoiceLookups = () =>
  ariesServicesClient.get<SupplierInvoiceLookups>('supplier-invoice/lookups');

export const getSupplierInvoiceProductDefaults = (productCode: string, supplierId?: number) =>
  ariesServicesClient.get<SupplierInvoiceProductDefaults>('supplier-invoice/product-defaults', {
    params: { productCode, supplierId },
  });

export const createSupplierInvoice = (data: SupplierInvoiceSaveRequest) =>
  ariesServicesClient.post<SupplierInvoiceSaveResult>('supplier-invoice', data);

export const saveSupplierInvoice = (year: number, id: number, data: SupplierInvoiceSaveRequest) =>
  ariesServicesClient.put<SupplierInvoiceSaveResult>(invoicePath(year, id), data);

export const deleteSupplierInvoice = (year: number, id: number) => ariesServicesClient.delete(invoicePath(year, id));

export const saveSupplierInvoiceSettings = (warnCollectionCosts: boolean) =>
  ariesServicesClient.put('supplier-invoice/settings', undefined, { params: { warnCollectionCosts } });

export const getSupplierInvoicePriceReview = (year: number, id: number) =>
  ariesServicesClient.get<SupplierInvoicePriceReview>(`${invoicePath(year, id)}/price-review`);

export const applySupplierInvoicePriceReview = (
  year: number,
  id: number,
  data: { prices: SupplierInvoicePriceDecision[]; preferredProductCodes: string[] },
) => ariesServicesClient.post(`${invoicePath(year, id)}/price-review`, data);

/** Products of the invoice without production cost type. */
export const getSupplierInvoiceProductionCostReview = (year: number, id: number) =>
  ariesServicesClient.get<SupplierInvoiceProductionCostReview>(`${invoicePath(year, id)}/production-cost-review`);

export const applySupplierInvoiceProductionCostReview = (
  year: number,
  id: number,
  products: SupplierInvoiceProductionCostDecision[],
) => ariesServicesClient.post(`${invoicePath(year, id)}/production-cost-review`, { products });

/** The PDF the accountants receive, as it would be sent now. */
export const getSupplierInvoiceAccountantPdf = (year: number, id: number) =>
  ariesServicesClient.get<ArrayBuffer>(`${invoicePath(year, id)}/accountant-pdf`, { responseType: 'arraybuffer' });

/** DDTs of the supplier still to invoice. */
export const getSupplierInvoiceAvailableDocuments = (supplierId: number) =>
  ariesServicesClient.get<{ documents: SupplierInvoiceDocument[] }>('supplier-invoice/available-documents', {
    params: { supplierId },
  });

/** Rows of a DDT: nothing is saved. */
export const importSupplierInvoiceDocument = (
  data: SupplierInvoiceDocumentKey & { onlyReference: boolean; vatRate: number | null },
) =>
  ariesServicesClient.post<{ document: SupplierInvoiceDocument; rows: SupplierInvoiceRow[] }>(
    'supplier-invoice/import-document',
    data,
  );

export const previewSupplierEInvoice = (data: SupplierInvoiceEInvoicePreviewRequest) =>
  ariesServicesClient.post<SupplierInvoiceEInvoicePreview>('supplier-invoice/e-invoice/preview', data);

/** The electronic invoice of a registered invoice, as HTML. */
export const getSupplierInvoiceEInvoiceHtml = (year: number, id: number) =>
  ariesServicesClient.get<SupplierInvoiceEInvoiceHtml>(`${invoicePath(year, id)}/e-invoice/html`);

/** A file not saved yet, as HTML. */
export const renderSupplierEInvoice = (file: SupplierInvoiceEInvoiceFile) =>
  ariesServicesClient.post<SupplierInvoiceEInvoiceHtml>('supplier-invoice/e-invoice/html', file);

/** Received and not imported yet; ignored = the ones hidden by the user. */
export const getReceivedSupplierEInvoices = (ignored: boolean) =>
  ariesServicesClient.get<{ invoices: SupplierInvoiceReceived[] }>('supplier-invoice/e-invoice/received', {
    params: { ignored },
  });

/** Hides a received invoice from the ones to import, or shows it again. The file is kept on the server. */
export const setReceivedSupplierEInvoiceIgnored = (id: string, ignored: boolean) => {
  const path = `supplier-invoice/e-invoice/received/${id}/ignored`;
  return ignored ? ariesServicesClient.put(path) : ariesServicesClient.delete(path);
};

export const createSupplierForInvoice = (data: SupplierInvoiceNewSupplier) =>
  ariesServicesClient.post<{ id: number }>('supplier-invoice/supplier', data);

/** Archived PDF, the same file of the Delphi client. */
export const getSupplierInvoicePdf = (year: number, id: number) =>
  ariesServicesClient.get<ArrayBuffer>(`${invoicePath(year, id)}/pdf`, { responseType: 'arraybuffer' });

export const uploadSupplierInvoicePdf = (year: number, id: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return ariesServicesClient.post(`${invoicePath(year, id)}/pdf`, formData);
};

export const getSupplierInvoiceAttachments = (year: number, id: number) =>
  ariesServicesClient.get<{ attachments: SupplierInvoiceAttachment[] }>(`${invoicePath(year, id)}/attachments`);

export const getSupplierInvoiceAttachment = (year: number, id: number, attachmentId: number) =>
  ariesServicesClient.get<ArrayBuffer>(`${invoicePath(year, id)}/attachments/${attachmentId}`, {
    responseType: 'arraybuffer',
  });

/** "Aggiorna allegati" from the e-invoice file. */
export const updateSupplierInvoiceAttachments = (year: number, id: number, data: SupplierInvoiceEInvoiceFile) =>
  ariesServicesClient.post(`${invoicePath(year, id)}/attachments`, data);
