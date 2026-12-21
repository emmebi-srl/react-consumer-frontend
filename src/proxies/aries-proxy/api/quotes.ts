import ariesServicesClient from '~/clients/aries-services-client';
import {
  QuoteCreate,
  QuoteItemCreate,
  QuoteItemUpdate,
  QuoteList,
  QuoteStatusList,
  QuoteTypeList,
  QuoteLotCreate,
  QuoteLotUpdate,
  QuoteRevisionCreate,
  QuoteRevisionUpdate,
  QuoteSearchRequest,
  QuoteSearchTotals,
  QuoteUpdate,
  QuoteRevisionList,
  QuoteLotList,
  QuoteItemList,
  QuoteItemReplaceRequest,
  QuoteEditorOptions,
  QuoteMarginSetting,
  QuoteMarginSettingSave,
  QuoteProductInfoList,
  QuoteDefaultLotList,
  QuoteDefaultLotSave,
  QuoteLotPdfList,
  QuoteFileList,
  CustomerDocumentList,
} from '~/types/aries-proxy/quotes';
import { SearchMetadata } from '~/types/aries-proxy/shared';

export const getQuotes = (req: QuoteSearchRequest) => {
  return ariesServicesClient.get<QuoteList>('quote', { params: req });
};

export const getQuotesMetadata = (req: QuoteSearchRequest) => {
  return ariesServicesClient.get<SearchMetadata>('quote/metadata', { params: req });
};

/** Requires the totals permission of the module. */
export const getQuotesTotals = (req: QuoteSearchRequest) => {
  return ariesServicesClient.get<QuoteSearchTotals>('quote/totals', { params: req });
};

export const getQuoteById = (year: number, id: number, options?: { includes?: string }) => {
  return ariesServicesClient.get<QuoteList>(`quote/${year}/${id}`, { params: options });
};

export const getQuoteStatuses = () => {
  return ariesServicesClient.get<QuoteStatusList>('quote/status');
};

export const getQuoteTypes = () => {
  return ariesServicesClient.get<QuoteTypeList>('quote/type');
};

export const getQuotePdf = (year: number, id: number) =>
  ariesServicesClient.get<Blob>(`quote/${year}/${id}/pdf`, {
    responseType: 'blob',
    headers: {
      Accept: 'application/pdf',
    },
  });

export const createQuote = (model: QuoteCreate) => {
  return ariesServicesClient.post<QuoteList>('quote', model);
};

export const updateQuote = (year: number, id: number, model: QuoteUpdate) => {
  return ariesServicesClient.patch<QuoteList>(`quote/${year}/${id}`, model);
};

export const getQuoteRevisions = (year: number, id: number) => {
  return ariesServicesClient.get<QuoteRevisionList>(`quote/${year}/${id}/revisions`);
};

export const getQuoteRevisionById = (year: number, id: number, revisionId: number) => {
  return ariesServicesClient.get<QuoteRevisionList>(`quote/${year}/${id}/revisions/${revisionId}`);
};

export const createQuoteRevision = (year: number, id: number, model: QuoteRevisionCreate) => {
  return ariesServicesClient.post<QuoteRevisionList>(`quote/${year}/${id}/revisions`, model);
};

export const createNextQuoteRevision = (year: number, id: number) => {
  return ariesServicesClient.post<QuoteRevisionList>(`quote/${year}/${id}/revisions/from-current`);
};

export const updateQuoteRevision = (year: number, id: number, revisionId: number, model: QuoteRevisionUpdate) => {
  return ariesServicesClient.patch<QuoteRevisionList>(`quote/${year}/${id}/revisions/${revisionId}`, model);
};

export const deleteQuoteRevision = (year: number, id: number, revisionId: number) => {
  return ariesServicesClient.delete(`quote/${year}/${id}/revisions/${revisionId}`);
};

export const getQuoteLots = (year: number, id: number, revisionId: number) => {
  return ariesServicesClient.get<QuoteLotList>(`quote/${year}/${id}/revisions/${revisionId}/lots`);
};

export const getQuoteLotById = (year: number, id: number, revisionId: number, position: number) => {
  return ariesServicesClient.get<QuoteLotList>(`quote/${year}/${id}/revisions/${revisionId}/lots/${position}`);
};

export const createQuoteLot = (year: number, id: number, revisionId: number, model: QuoteLotCreate) => {
  return ariesServicesClient.post<QuoteLotList>(`quote/${year}/${id}/revisions/${revisionId}/lots`, model);
};

export const updateQuoteLot = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  model: QuoteLotUpdate,
) => {
  return ariesServicesClient.patch<QuoteLotList>(`quote/${year}/${id}/revisions/${revisionId}/lots/${position}`, model);
};

export const deleteQuoteLot = (year: number, id: number, revisionId: number, position: number) => {
  return ariesServicesClient.delete(`quote/${year}/${id}/revisions/${revisionId}/lots/${position}`);
};

export const getQuoteItems = (year: number, id: number, revisionId: number, position: number) => {
  return ariesServicesClient.get<QuoteItemList>(`quote/${year}/${id}/revisions/${revisionId}/lots/${position}/items`);
};

export const getQuoteItemById = (year: number, id: number, revisionId: number, position: number, tabId: number) => {
  return ariesServicesClient.get<QuoteItemList>(
    `quote/${year}/${id}/revisions/${revisionId}/lots/${position}/items/${tabId}`,
  );
};

export const createQuoteItem = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  model: QuoteItemCreate,
) => {
  return ariesServicesClient.post<QuoteItemList>(
    `quote/${year}/${id}/revisions/${revisionId}/lots/${position}/items`,
    model,
  );
};

export const updateQuoteItem = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  tabId: number,
  model: QuoteItemUpdate,
) => {
  return ariesServicesClient.patch<QuoteItemList>(
    `quote/${year}/${id}/revisions/${revisionId}/lots/${position}/items/${tabId}`,
    model,
  );
};

export const deleteQuoteItem = (year: number, id: number, revisionId: number, position: number, tabId: number) => {
  return ariesServicesClient.delete(`quote/${year}/${id}/revisions/${revisionId}/lots/${position}/items/${tabId}`);
};

/** Replaces every row of the lot, in the given order (rows are renumbered from 1). */
export const replaceQuoteItems = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  model: QuoteItemReplaceRequest,
) => {
  return ariesServicesClient.put<QuoteItemList>(
    `quote/${year}/${id}/revisions/${revisionId}/lots/${position}/items`,
    model,
  );
};

export const getQuoteEditorOptions = () => {
  return ariesServicesClient.get<QuoteEditorOptions>('quote/editor-options');
};

/** Exclusions proposed for a new lot, from the quote's "documento per" type. */
export const getQuoteDefaultExclusionIds = (year: number, id: number) => {
  return ariesServicesClient.get<number[]>(`quote/${year}/${id}/default-exclusions`);
};

export const getQuoteProductInfos = (productCodes: string[]) => {
  return ariesServicesClient.get<QuoteProductInfoList>('quote/product-info', { params: { productCodes } });
};

/** Admin only: returns every category. */
export const saveQuoteMarginSetting = (categoryId: number, model: QuoteMarginSettingSave) => {
  return ariesServicesClient.put<QuoteMarginSetting[]>(`quote/margin-settings/${categoryId}`, model);
};

export const getQuoteDefaultLots = () => ariesServicesClient.get<QuoteDefaultLotList>('quote/default-lots');

/** With rows and exclusions. */
export const getQuoteDefaultLotById = (id: number) =>
  ariesServicesClient.get<QuoteDefaultLotList>(`quote/default-lots/${id}`);

export const saveQuoteDefaultLot = (model: QuoteDefaultLotSave) =>
  ariesServicesClient.put<QuoteDefaultLotList>('quote/default-lots', model);

export const deleteQuoteDefaultLot = (id: number) => ariesServicesClient.delete(`quote/default-lots/${id}`);

export const getQuoteRevisionDefaultSystems = (year: number, id: number, revisionId: number) =>
  ariesServicesClient.get<number[]>(`quote/${year}/${id}/revisions/${revisionId}/default-systems`);

export const saveQuoteRevisionDefaultSystems = (year: number, id: number, revisionId: number, systemIds: number[]) =>
  ariesServicesClient.put<number[]>(`quote/${year}/${id}/revisions/${revisionId}/default-systems`, { systemIds });

const lotPdfsPath = (year: number, id: number, revisionId: number, position: number) =>
  `quote/${year}/${id}/revisions/${revisionId}/lots/${position}/pdfs`;

export const getQuoteLotPdfs = (year: number, id: number, revisionId: number, position: number) =>
  ariesServicesClient.get<QuoteLotPdfList>(lotPdfsPath(year, id, revisionId, position));

const uploadBody = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return formData;
};
const uploadConfig = { headers: { 'Content-Type': 'multipart/form-data' } };

export const uploadQuoteLotPdf = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  pdfPosition: number,
  file: File,
) =>
  ariesServicesClient.post<QuoteLotPdfList>(
    `${lotPdfsPath(year, id, revisionId, position)}/${pdfPosition}`,
    uploadBody(file),
    uploadConfig,
  );

export const getQuoteLotPdfFile = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  pdfPosition: number,
) =>
  ariesServicesClient.get<Blob>(`${lotPdfsPath(year, id, revisionId, position)}/${pdfPosition}/file`, {
    responseType: 'blob',
  });

export const deleteQuoteLotPdf = (
  year: number,
  id: number,
  revisionId: number,
  position: number,
  pdfPosition: number,
) => ariesServicesClient.delete<QuoteLotPdfList>(`${lotPdfsPath(year, id, revisionId, position)}/${pdfPosition}`);

export const getQuoteFiles = (year: number, id: number) =>
  ariesServicesClient.get<QuoteFileList>(`quote/${year}/${id}/files`);

export const uploadQuoteFile = (year: number, id: number, file: File) =>
  ariesServicesClient.post<QuoteFileList>(`quote/${year}/${id}/files`, uploadBody(file), uploadConfig);

export const getQuoteFileContent = (year: number, id: number, path: string) =>
  ariesServicesClient.get<Blob>(`quote/${year}/${id}/files/content`, { params: { path }, responseType: 'blob' });

export const deleteQuoteFile = (year: number, id: number, path: string) =>
  ariesServicesClient.delete<QuoteFileList>(`quote/${year}/${id}/files`, { params: { path } });

export const getCustomerDocuments = (customerId: number) =>
  ariesServicesClient.get<CustomerDocumentList>(`quote/customer-documents/${customerId}`);
