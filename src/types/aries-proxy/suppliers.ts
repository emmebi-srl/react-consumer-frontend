export interface SupplierList {
  suppliers: Supplier[];
}

export interface Supplier {
  id: number;
  companyName?: string | null;
  companyName2?: string | null;
  vatNumber?: string | null;
  fiscalCode?: string | null;
  statusId?: string | null;
  status?: string | null;
  paymentConditionId?: number | null;
  paymentCondition?: string | null;
  supplierTypeId: number;
  supplierType?: string | null;
  supplierCode?: string | null;
  vatId?: number | null;
  activity?: string | null;
  activityId?: number | null;
  vat?: string | null;
  website?: string | null;
  siteUsername?: string | null;
  sitePassword?: string | null;
  constructorCode?: string | null;
  relationshipTypeId?: number | null;
  /** Unix seconds. */
  insertDate?: number | null;
  contacts?: SupplierContact[];
  destinations?: SupplierDestination[];
  banks?: SupplierBank[];
  brands?: SupplierBrand[];
  notes?: SupplierNote[];
}

export interface SupplierContactSaveRequest {
  title?: string | null;
  name?: string | null;
  figureId?: number;
  phone?: string | null;
  mobilePhone?: string | null;
  fax?: string | null;
  switchboard?: string | null;
  email?: string | null;
  pecEmail?: string | null;
  skype?: string | null;
  website?: string | null;
  siteUsername?: string | null;
  sitePassword?: string | null;
  externalReference?: string | null;
  note?: string | null;
  isBilling?: boolean;
}

export interface SupplierContact extends SupplierContactSaveRequest {
  contactId: number;
  supplierId: number;
  figure?: string | null;
  /** Phone numbers and emails of the supplier itself: edited in the supplier form. */
  isMain: boolean;
}

export interface SupplierDestinationSaveRequest {
  description?: string | null;
  province?: string | null;
  comuneId?: number | null;
  frazioneId?: number | null;
  street?: string | null;
  houseNumber?: number | null;
  other?: string | null;
  staircase?: number | null;
  floor?: number | null;
  interior?: number | null;
  note?: string | null;
  isActive?: boolean;
}

export interface SupplierDestination extends SupplierDestinationSaveRequest {
  supplierId: number;
  destinationId: number;
  municipality?: string | null;
  fraction?: string | null;
  isMain: boolean;
  isActive: boolean;
}

export interface SupplierBankSaveRequest {
  branchId: number;
  iban: string;
}

export interface SupplierBank extends SupplierBankSaveRequest {
  supplierId: number;
  branchName?: string | null;
  bankName?: string | null;
  abi?: string | null;
  cab?: string | null;
  /** Unix seconds. */
  startDate?: number | null;
}

export interface SupplierBrandSaveRequest {
  brandId: string;
  /** Percentage. */
  discount: number;
}

export interface SupplierBrand extends SupplierBrandSaveRequest {
  supplierId: number;
  brandName?: string | null;
}

export interface SupplierNoteSaveRequest {
  title: string;
  text: string;
}

export interface SupplierNote {
  supplierId: number;
  noteId: number;
  title?: string | null;
  text?: string | null;
  /** Unix seconds. */
  updatedAt?: number | null;
}

/** Full record: a missing field is emptied. Main contact and destination are left as they are when missing. */
export interface SupplierSaveRequest {
  companyName: string;
  companyName2?: string;
  vatNumber?: string;
  fiscalCode?: string;
  supplierCode?: string;
  statusId: string;
  supplierTypeId?: number;
  relationshipTypeId?: number;
  paymentConditionId?: number;
  vatId?: number;
  activityId?: number;
  constructorCode?: string;
  website?: string;
  siteUsername?: string;
  sitePassword?: string;
  mainContact?: SupplierContactSaveRequest;
  mainDestination?: SupplierDestinationSaveRequest;
}

export interface SupplierLookup<TId = number> {
  id: TId;
  name?: string | null;
}

export interface SupplierLookups {
  statuses: SupplierLookup<string>[];
  types: SupplierLookup[];
  relationshipTypes: SupplierLookup[];
  paymentConditions: SupplierLookup[];
  vatTypes: (SupplierLookup & { isDefault: boolean })[];
  activities: SupplierLookup[];
  figures: SupplierLookup[];
  brands: SupplierLookup<string>[];
  noteTitles: string[];
}

export interface SupplierSearchRequest {
  search?: string;
  statusId?: string;
  supplierTypeId?: number;
  pageIndex?: number;
  pageSize?: number;
  includes?: string;
}
