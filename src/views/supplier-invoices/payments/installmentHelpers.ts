import { format } from 'date-fns';
import {
  SupplierInvoiceInstallment,
  SupplierInvoiceInstallmentKey,
} from '~/types/aries-proxy/supplier-invoice-installments';
import { getDateByUnixtimestamp, getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { formatMoney, newMoney } from '~/utils/money';

export const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));

/** Value of a date input. */
export const toInputDate = (unixTimestamp?: number | null) =>
  unixTimestamp ? format(getDateByUnixtimestamp({ unixTimestamp }), 'yyyy-MM-dd') : '';

export const todayInputDate = () => format(new Date(), 'yyyy-MM-dd');

export const toInstallmentId = (key: SupplierInvoiceInstallmentKey) =>
  `${key.invoiceYear}:${key.invoiceId}:${key.paymentId}`;

export const parseInstallmentId = (id: string | null): SupplierInvoiceInstallmentKey | null => {
  const [invoiceYear, invoiceId, paymentId] = (id ?? '').split(':').map(Number);
  return invoiceYear && invoiceId && paymentId ? { invoiceYear, invoiceId, paymentId } : null;
};

export const toInstallmentKey = ({ invoiceId, invoiceYear, paymentId }: SupplierInvoiceInstallmentKey) => ({
  invoiceId,
  invoiceYear,
  paymentId,
});

/** Unsolved wins over overdue: an unsolved installment is almost always overdue too. */
export const getInstallmentStatus = (
  installment: Pick<SupplierInvoiceInstallment, 'paidAt' | 'unsolved' | 'isOverdue'>,
): { label: string; color: 'success' | 'error' | 'warning' | 'default' } => {
  if (installment.paidAt)
    return { label: `Pagata il ${getStringDateByUnixtimestamp(installment.paidAt)}`, color: 'success' };
  if (installment.unsolved) return { label: 'Insoluta', color: 'error' };
  if (installment.isOverdue) return { label: 'Scaduta', color: 'warning' };
  return { label: 'Da pagare', color: 'default' };
};

/** Accepts "1.234,50" and "1234.50"; null when it isn't a number. */
export const parseAmount = (value: string) => {
  const text = value.trim();
  const amount = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
  return text && Number.isFinite(amount) ? amount : null;
};
