import { RouteConfig } from '~/routes/routeConfig';
import { DashboardAsideItem } from '~/types/aries-proxy/dashboard';
import { AriesModule } from '~/types/aries-proxy/users';
import { buildReportGroupLink } from '~/views/report-groups/list/reportGroupLink';

type DocumentKey = Pick<DashboardAsideItem, 'id' | 'year'>;

interface DocumentDetail {
  moduleId: number;
  buildLink: (item: DocumentKey) => string;
}

/** Detail page of the documents by section key. The jobs have no detail page yet. */
const DOCUMENT_DETAILS: Record<string, DocumentDetail> = {
  'report-groups': { moduleId: AriesModule.ReportGroups, buildLink: buildReportGroupLink },
  reports: {
    moduleId: AriesModule.Reports,
    buildLink: ({ id, year }) => RouteConfig.ReportEdit.buildLink({ reportId: String(id), year: String(year) }),
  },
  invoices: {
    moduleId: AriesModule.Invoices,
    buildLink: ({ id, year }) => RouteConfig.InvoiceDetail.buildLink({ invoiceId: String(id), year: String(year) }),
  },
  quotes: {
    moduleId: AriesModule.Quotes,
    buildLink: ({ id, year }) => RouteConfig.QuoteDetail.buildLink({ quoteId: String(id), year: String(year) }),
  },
};

export const getDocumentDetail = (sectionKey: string): DocumentDetail | undefined => DOCUMENT_DETAILS[sectionKey];
