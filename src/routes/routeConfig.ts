const replaceParams = (template: string, params: Record<string, unknown> = {}) => {
  return Object.keys(params).reduce(
    (acc, key) => acc.replace(`:${key}`, String(params[key])),
    template.replace('*', ''),
  );
};
// Based on https://davidtimms.github.io/programming-languages/typescript/2020/11/20/exploring-template-literal-types-in-typescript-4.1.html
type PathParams<Path extends string> = Path extends `:${infer Param}/${infer Rest}`
  ? Param | PathParams<Rest>
  : Path extends `:${infer Param}`
    ? Param
    : Path extends `${infer _Prefix}:${infer Rest}`
      ? PathParams<`:${Rest}`>
      : never;

type PathArgs<Path extends string> = Record<PathParams<Path>, string>;

const defineRoute = <P extends string>(template: P, options: { exact: boolean } = { exact: true }) => {
  type Params = PathParams<P>;
  return {
    template: options.exact ? template : `${template}/*`,
    buildLink: (params: Params extends never ? void : PathArgs<P>) =>
      `/${replaceParams(template, params as PathArgs<P> | undefined)}`,
    buildLinkWithChildPath: (childPath: string, params: Params extends never ? void : PathArgs<P>) =>
      `/${replaceParams(template, params as PathArgs<P> | undefined)}/${childPath}`,
  } as const;
};

export const RouteConfig = {
  AppRoot: defineRoute(''),
  Dashboard: defineRoute('dashboard'),
  Assistant: defineRoute('assistant'),
  CompanySettings: defineRoute('company'),
  ServiceSettings: defineRoute('settings/services'),
  UserSettingsList: defineRoute('settings/users'),
  UserSettingsNew: defineRoute('settings/users/new'),
  UserSettingsDetail: defineRoute('settings/users/:userId'),
  Profile: defineRoute('profile'),
  Login: defineRoute('login'),
  Logout: defineRoute('logout'),
  LandingUnsubscribeCampaign: defineRoute('landing/unsubscribe-campaign'),
  LandingAcceptSubscriptionProposal: defineRoute('landing/accept-subscription-proposal'),
  LandingRejectSubscriptionProposal: defineRoute('landing/reject-subscription-proposal'),
  LandingSubscriptionProposalAlreadyHandled: defineRoute('landing/subscription-proposal-already-handled'),
  LandingLinkExpired: defineRoute('landing/link-expired'),
  LandingDoneSubscriptionActivated: defineRoute('landing/done-subscription-activated'),
  LandingDoneNonSubscriber: defineRoute('landing/done-non-subscriber'),
  LandingDoneFreeCheckup: defineRoute('landing/done-free-checkup'),
  CustomerList: defineRoute('customers'),
  CustomerNew: defineRoute('customers/new'),
  CustomerDetail: defineRoute('customers/:customerId'),
  SupplierList: defineRoute('suppliers'),
  SupplierNew: defineRoute('suppliers/new'),
  SupplierDetail: defineRoute('suppliers/:supplierId'),
  SystemList: defineRoute('systems'),
  ProductList: defineRoute('products'),
  ProductNew: defineRoute('products/new'),
  ProductPriceCharge: defineRoute('products/price-charge'),
  // Product codes can contain URL-unsafe characters: build links with buildProductDetailLink.
  ProductDetail: defineRoute('products/:productCode'),
  ChecklistList: defineRoute('checklists'),
  ChecklistDetail: defineRoute('checklists/:checklistId'),
  InterventionsNearby: defineRoute('interventions/nearby'),
  CampaignList: defineRoute('campaigns'),
  CampaignNew: defineRoute('campaigns/new'),
  CampaignDetail: defineRoute('campaigns/:campaignId'),
  EmailList: defineRoute('emails'),
  WhatsappMessageList: defineRoute('whatsapp/messages'),
  QuoteList: defineRoute('quotes'),
  QuoteDetail: defineRoute('quotes/:year/:quoteId'),
  QuoteRevisionEdit: defineRoute('quotes/:year/:quoteId/revisions/:revisionId/edit'),
  QuoteLotNew: defineRoute('quotes/:year/:quoteId/revisions/:revisionId/lots/new'),
  QuoteLotEdit: defineRoute('quotes/:year/:quoteId/revisions/:revisionId/lots/:lotPosition/edit'),
  ReportList: defineRoute('reports'),
  ReportNew: defineRoute('reports/new'),
  ReportFromMobile: defineRoute('reports/from-mobile'),
  ReportEdit: defineRoute('reports/:year/:reportId/edit'),
  ReportGroupList: defineRoute('report-groups'),
  DdtList: defineRoute('ddts'),
  DdtNew: defineRoute('ddts/new'),
  DdtSettings: defineRoute('ddts/settings'),
  DdtDetail: defineRoute('ddts/:year/:ddtId'),
  ReceivedDdtList: defineRoute('received-ddts'),
  ReceivedDdtNew: defineRoute('received-ddts/new'),
  ReceivedDdtDetail: defineRoute('received-ddts/:year/:ddtId'),
  InvoiceList: defineRoute('invoices'),
  InvoiceNew: defineRoute('invoices/new'),
  InvoiceSettings: defineRoute('invoices/settings'),
  InvoiceDetail: defineRoute('invoices/:year/:invoiceId'),
  InvoicePayments: defineRoute('invoice-payments'),
  TicketList: defineRoute('tickets'),
  TicketNew: defineRoute('tickets/new'),
  TicketDetail: defineRoute('tickets/:ticketId'),
  Deadlines: defineRoute('deadlines'),
  SupplierInvoiceList: defineRoute('supplier-invoices'),
  SupplierInvoiceNew: defineRoute('supplier-invoices/new'),
  SupplierInvoiceReceived: defineRoute('supplier-invoices/received'),
  SupplierInvoicePayments: defineRoute('supplier-invoice-payments'),
  SupplierInvoiceDetail: defineRoute('supplier-invoices/:year/:invoiceId'),
  SupplierInvoicePeriodicConfigurationList: defineRoute('supplier-invoices/periodic-configurations'),
};
