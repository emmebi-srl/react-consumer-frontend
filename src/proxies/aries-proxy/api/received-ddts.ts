import ariesServicesClient from '~/clients/aries-services-client';
import { DdtTotals } from '~/types/aries-proxy/ddts';
import {
  ReceivedDdtDocumentKey,
  ReceivedDdtDocumentList,
  ReceivedDdtImport,
  ReceivedDdtList,
  ReceivedDdtLookups,
  ReceivedDdtProductDefaults,
  ReceivedDdtSaveRequest,
  ReceivedDdtSaveResult,
  ReceivedDdtSearchRequest,
  ReceivedDdtSender,
  ReceivedDdtSenderType,
} from '~/types/aries-proxy/received-ddts';
import { SearchMetadata } from '~/types/aries-proxy/shared';

const ddtPath = (year: number, id: number) => `received-ddt/${year}/${id}`;

/** Newest first: by year, then by internal number. */
export const searchReceivedDdts = (req?: ReceivedDdtSearchRequest) =>
  ariesServicesClient.get<ReceivedDdtList>('received-ddt', { params: req });

export const getReceivedDdtsMetadata = (req?: ReceivedDdtSearchRequest) =>
  ariesServicesClient.get<SearchMetadata>('received-ddt/metadata', { params: req });

/** Requires the totals permission of the module. */
export const getReceivedDdtsTotals = (req?: ReceivedDdtSearchRequest) =>
  ariesServicesClient.get<DdtTotals>('received-ddt/totals', { params: req });

export const getReceivedDdtLookups = () => ariesServicesClient.get<ReceivedDdtLookups>('received-ddt/lookups');

/** DDTs of the year with the same number of the sender. */
export const getReceivedDdtsByNumber = (number: string, year: number) =>
  ariesServicesClient.get<ReceivedDdtList>('received-ddt/by-number', { params: { number, year } });

export const getReceivedDdtSender = (type: ReceivedDdtSenderType, personId: number) =>
  ariesServicesClient.get<ReceivedDdtSender>(`received-ddt/sender/${type}/${personId}`);

/** Issued DDTs still to give back and, for a supplier, orders still to deliver. */
export const getReceivedDdtAvailableDocuments = (type: ReceivedDdtSenderType, personId: number) =>
  ariesServicesClient.get<ReceivedDdtDocumentList>(`received-ddt/sender/${type}/${personId}/documents`);

/** Rows for the editor: nothing is saved. */
export const importReceivedDdtDocument = (
  type: ReceivedDdtSenderType,
  personId: number,
  document: ReceivedDdtDocumentKey,
  depotId?: number | null,
) =>
  ariesServicesClient.get<ReceivedDdtImport>(
    `received-ddt/sender/${type}/${personId}/documents/${document.type}/${document.year}/${document.id}`,
    { params: { depotId: depotId ?? undefined } },
  );

export const getReceivedDdtProductDefaults = (
  productCode: string,
  supplierId?: number | null,
  depotId?: number | null,
) =>
  ariesServicesClient.get<ReceivedDdtProductDefaults>('received-ddt/product-defaults', {
    params: { productCode, supplierId: supplierId ?? undefined, depotId: depotId ?? undefined },
  });

export const getReceivedDdtById = (year: number, id: number, includes?: string) =>
  ariesServicesClient.get<ReceivedDdtList>(ddtPath(year, id), { params: { includes } });

export const createReceivedDdt = (data: ReceivedDdtSaveRequest) =>
  ariesServicesClient.post<ReceivedDdtSaveResult>('received-ddt', data);

/** A date in another year gives the DDT a new internal number: the response has the new key. */
export const saveReceivedDdt = (year: number, id: number, data: ReceivedDdtSaveRequest) =>
  ariesServicesClient.put<ReceivedDdtSaveResult>(ddtPath(year, id), data);

export const deleteReceivedDdt = (year: number, id: number) => ariesServicesClient.delete(ddtPath(year, id));

export const closeReceivedDdt = (year: number, id: number) =>
  ariesServicesClient.put<ReceivedDdtList>(`${ddtPath(year, id)}/closed`);

export const reopenReceivedDdt = (year: number, id: number) =>
  ariesServicesClient.delete<ReceivedDdtList>(`${ddtPath(year, id)}/closed`);

/** ArrayBuffer: the client response interceptor would mangle a Blob. */
export const getReceivedDdtPdf = (year: number, id: number) =>
  ariesServicesClient.get<ArrayBuffer>(`${ddtPath(year, id)}/pdf`, { responseType: 'arraybuffer' });

/** Replaces the existing one. */
export const uploadReceivedDdtPdf = (year: number, id: number, file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return ariesServicesClient.post(`${ddtPath(year, id)}/pdf`, formData);
};

export const deleteReceivedDdtPdf = (year: number, id: number) =>
  ariesServicesClient.delete(`${ddtPath(year, id)}/pdf`);
