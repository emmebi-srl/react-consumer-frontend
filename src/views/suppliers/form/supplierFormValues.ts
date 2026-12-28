import { Supplier, SupplierSaveRequest } from '~/types/aries-proxy/suppliers';
import { getMainContact, getMainDestination } from '../supplierHelpers';

export interface SupplierFormValues {
  companyName: string;
  companyName2: string;
  vatNumber: string;
  fiscalCode: string;
  supplierCode: string;
  statusId: string;
  supplierTypeId: number | '';
  relationshipTypeId: number | '';
  paymentConditionId: number | '';
  vatId: number | '';
  activityId: number | '';
  constructorCode: string;
  website: string;
  siteUsername: string;
  sitePassword: string;
  phone: string;
  mobilePhone: string;
  fax: string;
  switchboard: string;
  email: string;
  pecEmail: string;
  skype: string;
  comuneId: number | '';
  frazioneId: number | '';
  street: string;
  houseNumber: number | '';
  other: string;
  province: string;
  staircase: number | '';
  floor: number | '';
  interior: number | '';
}

export type SupplierFormFieldName = keyof SupplierFormValues;

export const CONTACT_FIELDS = [
  'phone',
  'mobilePhone',
  'fax',
  'switchboard',
  'email',
  'pecEmail',
  'skype',
] as const satisfies SupplierFormFieldName[];

export const DESTINATION_FIELDS = [
  'comuneId',
  'frazioneId',
  'street',
  'houseNumber',
  'other',
  'province',
  'staircase',
  'floor',
  'interior',
] as const satisfies SupplierFormFieldName[];

export const getSupplierFormValues = (supplier?: Supplier | null): SupplierFormValues => {
  const contact = getMainContact(supplier);
  const destination = getMainDestination(supplier);
  return {
    companyName: supplier?.companyName ?? '',
    companyName2: supplier?.companyName2 ?? '',
    vatNumber: supplier?.vatNumber ?? '',
    fiscalCode: supplier?.fiscalCode ?? '',
    supplierCode: supplier?.supplierCode ?? '',
    statusId: supplier?.statusId ?? '',
    supplierTypeId: supplier?.supplierTypeId || '',
    relationshipTypeId: supplier?.relationshipTypeId ?? '',
    paymentConditionId: supplier?.paymentConditionId ?? '',
    vatId: supplier?.vatId ?? '',
    activityId: supplier?.activityId ?? '',
    constructorCode: supplier?.constructorCode ?? '',
    website: supplier?.website ?? '',
    siteUsername: supplier?.siteUsername ?? '',
    sitePassword: supplier?.sitePassword ?? '',
    phone: contact?.phone ?? '',
    mobilePhone: contact?.mobilePhone ?? '',
    fax: contact?.fax ?? '',
    switchboard: contact?.switchboard ?? '',
    email: contact?.email ?? '',
    pecEmail: contact?.pecEmail ?? '',
    skype: contact?.skype ?? '',
    comuneId: destination?.comuneId || '',
    frazioneId: destination?.frazioneId || '',
    street: destination?.street ?? '',
    houseNumber: destination?.houseNumber ?? '',
    other: destination?.other ?? '',
    province: destination?.province ?? '',
    staircase: destination?.staircase ?? '',
    floor: destination?.floor ?? '',
    interior: destination?.interior ?? '',
  };
};

export const toOptionalNumber = (value: number | '') => (value === '' ? undefined : value);

/**
 * The backend saves the whole record. Main contact and main destination are sent only when changed, so saving the other
 * data doesn't touch (or create) them.
 */
export const buildSupplierSaveRequest = (
  values: SupplierFormValues,
  isDirty: (name: SupplierFormFieldName) => boolean,
): SupplierSaveRequest => ({
  companyName: values.companyName,
  companyName2: values.companyName2,
  vatNumber: values.vatNumber,
  fiscalCode: values.fiscalCode,
  supplierCode: values.supplierCode,
  statusId: values.statusId,
  supplierTypeId: toOptionalNumber(values.supplierTypeId),
  relationshipTypeId: toOptionalNumber(values.relationshipTypeId),
  paymentConditionId: toOptionalNumber(values.paymentConditionId),
  vatId: toOptionalNumber(values.vatId),
  activityId: toOptionalNumber(values.activityId),
  constructorCode: values.constructorCode,
  website: values.website,
  siteUsername: values.siteUsername,
  sitePassword: values.sitePassword,
  mainContact: CONTACT_FIELDS.some(isDirty)
    ? {
        phone: values.phone,
        mobilePhone: values.mobilePhone,
        fax: values.fax,
        switchboard: values.switchboard,
        email: values.email,
        pecEmail: values.pecEmail,
        skype: values.skype,
      }
    : undefined,
  mainDestination: DESTINATION_FIELDS.some(isDirty)
    ? {
        comuneId: toOptionalNumber(values.comuneId),
        frazioneId: toOptionalNumber(values.frazioneId),
        street: values.street,
        houseNumber: toOptionalNumber(values.houseNumber),
        other: values.other,
        province: values.province,
        staircase: toOptionalNumber(values.staircase),
        floor: toOptionalNumber(values.floor),
        interior: toOptionalNumber(values.interior),
      }
    : undefined,
});

/** 11 or 16 characters, like Delphi. An old wrong code doesn't block the other changes. */
export const validateFiscalCode = (value: string, savedValue = '') => {
  const length = value.trim().length;
  return (
    value === savedValue ||
    length === 0 ||
    length === 11 ||
    length === 16 ||
    'Il codice fiscale deve avere 11 o 16 caratteri'
  );
};
