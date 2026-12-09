import { ActivityType, PaymentCondition } from './supplier-invoices';

export interface CustomerDestination {
  destinationId: number;
  customerId: number;
  province: string | null;
  municipality: string;
  fraction: string;
  comuneId?: number | null;
  frazioneId?: number | null;
  street: string;
  houseNumber: number;
  other: string;
  km: number;
  minutes: number;
  longitude?: number | null;
  latitude?: number | null;
  postalCode?: string | null;
  mainDestination: boolean;
}

export interface CustomerContact {
  contactId: number;
  customerId: number;
  title?: string | null;
  name: string;
  figure?: string | null;
  phone?: string | null;
  mobilePhone?: string | null;
  email?: string | null;
  hasReminderCustomer: boolean;
  isMain: boolean;
  /** Billing contact (riferimento_clienti.Fatturazione): recipient of the invoices statement. */
  isBilling: boolean;
}

export interface Customer {
  id: number;
  companyName: string;
  companyName2?: string | null;
  taxCode: string;
  vat: string;
  attentionTo?: string | null;
  status?: string | null;
  isInsolvent: boolean;
  customerTypeId?: number | null;
  economicStatusId?: number | null;
  paymentConditionId?: number | null;
  website?: string | null;
  relationshipTypeId?: number | null;
  agentId?: number | null;
  subscriptionId?: number | null;
  activityId?: number | null;
  uniqueCode?: string | null;
  recipientCode?: string | null;
  createdAt?: number | null;
  updatedAt?: number | null;
  contacts?: CustomerContact[];
  destinations?: CustomerDestination[];
  customerStatus?: CustomerStatusEntry | null;
}

export interface CustomerList {
  customers: Customer[];
}

export interface CustomerSearchRequest {
  search?: string;
  statusId?: string;
  customerTypeId?: number;
  pageIndex?: number;
  pageSize?: number;
  includes?: string;
}

export interface CustomerType {
  id: number;
  name: string;
  description?: string | null;
}

export interface CustomerTypeList {
  types: CustomerType[];
}

export interface CustomerStatusEntry {
  id: string;
  name: string;
  description?: string | null;
  locked: boolean;
}

export interface CustomerStatusList {
  statuses: CustomerStatusEntry[];
}

export interface CustomerUpdateRequest {
  companyName?: string;
  companyName2?: string;
  vat?: string;
  taxCode?: string;
  attentionTo?: string;
  status?: string;
  customerTypeId?: number;
  website?: string;
  isInsolvent?: boolean;
  uniqueCode?: string;
  recipientCode?: string;
  relationshipTypeId?: number;
  paymentConditionId?: number;
  /** 0 clears the activity. */
  activityId?: number;
  /** 0 clears the agent. */
  agentId?: number;
}

export interface CustomerRelationshipType {
  id: number;
  name: string;
  description?: string | null;
}

export interface CustomerRelationshipTypeList {
  types: CustomerRelationshipType[];
}

export interface CustomerActivityTypeList {
  activities: ActivityType[];
}

export interface CustomerPaymentConditionList {
  paymentConditions: PaymentCondition[];
}

export interface CustomerAgent {
  id: number;
  name: string;
}

export interface CustomerAgentList {
  agents: CustomerAgent[];
}

export interface CustomerSaveRequest extends CustomerUpdateRequest {
  /** Apply the changes to a new copy of the customer and set this one to VARIATO (Delphi "segna come variato"). */
  markAsVaried?: boolean;
}

export interface CustomerCreateRequest extends CustomerUpdateRequest {
  companyName: string;
  mainContact: Omit<CustomerContactCreateRequest, 'figureId'> & { figureId?: number };
  mainDestination: Omit<CustomerDestinationCreateRequest, 'description'>;
}

export interface CustomerContactUpdateRequest {
  title?: string;
  name?: string;
  phone?: string;
  mobilePhone?: string;
  email?: string;
}

export interface CustomerDestinationUpdateRequest {
  street?: string;
  houseNumber?: number;
  other?: string;
  province?: string;
  km?: number;
  minutes?: number;
  /** Changing the comune also resets the frazione to `frazioneId`. */
  comuneId?: number;
  /** 0 clears the frazione. */
  frazioneId?: number;
}

export interface CustomerContactFigure {
  id: number;
  name: string;
}

export interface CustomerContactFigureList {
  figures: CustomerContactFigure[];
}

export interface CustomerContactCreateRequest {
  title?: string;
  name: string;
  figureId: number;
  phone?: string;
  mobilePhone?: string;
  email?: string;
}

export interface CustomerDestinationCreateRequest {
  description: string;
  street?: string;
  houseNumber?: number;
  other?: string;
  province?: string;
  comuneId: number;
  frazioneId?: number;
  km?: number;
  minutes?: number;
}

/**
 * What sending the invoices statement of a customer now would do, through the "Estratto conto cliente" campaign
 * (billing contacts). Prepared by the assistant tool prepare_customer_statement.
 */
export interface CustomerInvoicesStatementSendPreview {
  customerId: number;
  customerName: string;
  recipients: string[];
  /** Billing addresses left out because they unsubscribed from the campaign. */
  unsubscribedRecipients: string[];
  totalAmount: number;
  expiredAmount: number;
  expiringAmount: number;
  alreadySentThisMonth: boolean;
  /** Only for a customer without billing contact: its contacts with an email. */
  contactsWithEmail?: CustomerInvoicesStatementContact[];
  /** Existing contact that becomes the billing contact when the user confirms. */
  billingContactId?: number;
  billingContactName?: string;
  /** New billing contact created when the user confirms. */
  newBillingContactEmail?: string;
  newBillingContactName?: string;
  canSend: boolean;
  reason: string | null;
}

export interface CustomerInvoicesStatementContact {
  contactId: number;
  name?: string;
  email: string;
  isMain: boolean;
}

/**
 * Optional body of customer/{id}/invoices-statement/send, for a customer without billing contact: the contact is set
 * as billing contact (or created) before sending.
 */
export interface CustomerInvoicesStatementSendRequest {
  billingContactId?: number;
  newBillingContactEmail?: string;
  newBillingContactName?: string;
}

/** POST customer/{id}/invoices-statement/send: the statement is queued in the campaign. */
export interface CustomerInvoicesStatementSendResult {
  recipients: string[];
  campaignDispatchIds: number[];
}
