import { formatMoney, newMoney } from '~/utils/money';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';

export const formatEuro = (value: number) => formatMoney(newMoney(Number.isFinite(value) ? value : 0));

const percentFormatter = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });

export const formatPercent = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : `${percentFormatter.format(value)}%`;

export const formatQuoteDate = (unix?: number | null) =>
  unix ? getStringDateByUnixtimestamp({ unixTimestamp: unix, format: 'dd/MM/yyyy' }) : '—';
