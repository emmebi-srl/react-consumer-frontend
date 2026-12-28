import ariesServicesClient from '~/clients/aries-services-client';
import { BankBranchList } from '~/types/aries-proxy/invoices';
import { SearchMetadata } from '~/types/aries-proxy/shared';
import {
  SupplierBankSaveRequest,
  SupplierBrandSaveRequest,
  SupplierContactSaveRequest,
  SupplierDestinationSaveRequest,
  SupplierList,
  SupplierLookups,
  SupplierNoteSaveRequest,
  SupplierSaveRequest,
  SupplierSearchRequest,
} from '~/types/aries-proxy/suppliers';

/** Supplier picker: open to every user, unlike the others which need the suppliers module. */
export const getSuppliers = (req?: SupplierSearchRequest) => {
  return ariesServicesClient.get<SupplierList>('supplier', { params: req });
};

export const searchSuppliers = (params: SupplierSearchRequest) =>
  ariesServicesClient.get<SupplierList>('supplier/search', { params });

export const getSuppliersMetadata = (params: SupplierSearchRequest) =>
  ariesServicesClient.get<SearchMetadata>('supplier/metadata', { params });

export const getSupplierLookups = () => ariesServicesClient.get<SupplierLookups>('supplier/lookups');

export const searchSupplierBankBranches = (search: string) =>
  ariesServicesClient.get<BankBranchList>('supplier/bank-branch', { params: { search } });

export const getSupplierById = (id: number) =>
  ariesServicesClient.get<SupplierList>(`supplier/${id}`, {
    params: { includes: 'contacts,destinations,banks,brands,notes' },
  });

export const createSupplier = (model: SupplierSaveRequest) => ariesServicesClient.post<SupplierList>('supplier', model);

export const updateSupplier = (id: number, model: SupplierSaveRequest) =>
  ariesServicesClient.put<SupplierList>(`supplier/${id}`, model);

export const deleteSupplier = (id: number) => ariesServicesClient.delete(`supplier/${id}`);

/** Without id it creates. */
export const saveSupplierContact = (
  supplierId: number,
  contactId: number | undefined,
  model: SupplierContactSaveRequest,
) =>
  contactId
    ? ariesServicesClient.put(`supplier/${supplierId}/contact/${contactId}`, model)
    : ariesServicesClient.post(`supplier/${supplierId}/contact`, model);

export const deleteSupplierContact = (supplierId: number, contactId: number) =>
  ariesServicesClient.delete(`supplier/${supplierId}/contact/${contactId}`);

/** Without id it creates. */
export const saveSupplierDestination = (
  supplierId: number,
  destinationId: number | undefined,
  model: SupplierDestinationSaveRequest,
) =>
  destinationId
    ? ariesServicesClient.put(`supplier/${supplierId}/destination/${destinationId}`, model)
    : ariesServicesClient.post(`supplier/${supplierId}/destination`, model);

export const setMainSupplierDestination = (supplierId: number, destinationId: number) =>
  ariesServicesClient.put(`supplier/${supplierId}/destination/${destinationId}/main`);

export const deleteSupplierDestination = (supplierId: number, destinationId: number) =>
  ariesServicesClient.delete(`supplier/${supplierId}/destination/${destinationId}`);

/** A bank is identified by branch and iban: without the current one it creates. */
export const saveSupplierBank = (
  supplierId: number,
  current: SupplierBankSaveRequest | undefined,
  model: SupplierBankSaveRequest,
) =>
  current
    ? ariesServicesClient.put(`supplier/${supplierId}/bank/${current.branchId}`, model, {
        params: { iban: current.iban },
      })
    : ariesServicesClient.post(`supplier/${supplierId}/bank`, model);

export const dismissSupplierBank = (supplierId: number, bank: SupplierBankSaveRequest) =>
  ariesServicesClient.delete(`supplier/${supplierId}/bank/${bank.branchId}`, { params: { iban: bank.iban } });

export const saveSupplierBrand = (supplierId: number, model: SupplierBrandSaveRequest) =>
  ariesServicesClient.put(`supplier/${supplierId}/brand`, model);

export const deleteSupplierBrand = (supplierId: number, brandId: string) =>
  ariesServicesClient.delete(`supplier/${supplierId}/brand/${encodeURIComponent(brandId)}`);

/** Without id it creates. */
export const saveSupplierNote = (supplierId: number, noteId: number | undefined, model: SupplierNoteSaveRequest) =>
  noteId
    ? ariesServicesClient.put(`supplier/${supplierId}/note/${noteId}`, model)
    : ariesServicesClient.post(`supplier/${supplierId}/note`, model);

export const deleteSupplierNote = (supplierId: number, noteId: number) =>
  ariesServicesClient.delete(`supplier/${supplierId}/note/${noteId}`);
