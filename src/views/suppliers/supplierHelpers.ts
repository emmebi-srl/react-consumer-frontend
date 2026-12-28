import { Supplier, SupplierContact, SupplierDestination } from '~/types/aries-proxy/suppliers';

export const getMainDestination = (supplier?: Pick<Supplier, 'destinations'> | null): SupplierDestination | undefined =>
  supplier?.destinations?.find((destination) => destination.isMain);

export const getMainContact = (supplier?: Pick<Supplier, 'contacts'> | null): SupplierContact | undefined =>
  supplier?.contacts?.find((contact) => contact.isMain);

export const formatDestinationAddress = (destination?: SupplierDestination) =>
  destination
    ? [destination.street, destination.houseNumber || null, destination.other].filter(Boolean).join(' ').trim()
    : '';
