import { RouteConfig } from '~/routes/routeConfig';

/** Report groups have no detail page: the link opens the list with the aside of the report group. */
export const buildReportGroupLink = ({ id, year }: { id: number; year: number }) =>
  `${RouteConfig.ReportGroupList.buildLink()}?year=${year}&id=${id}`;

/** The report group asked by the link, null without (valid) parameters. */
export const parseReportGroupLinkParams = (params: URLSearchParams) => {
  const year = Number(params.get('year'));
  const id = Number(params.get('id'));
  return year > 0 && id > 0 ? { id, year } : null;
};
