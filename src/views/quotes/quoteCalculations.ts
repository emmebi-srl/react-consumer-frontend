/**
 * Quote math, ported from the Delphi editor:
 * - rows: Bol/Entities/QuoteReviewLotProduct.pas,
 * - lot totals: Components/QuoteBodyDetails.pas,
 * - prices of new rows and formula re-charge: AgentSettingPercentages.pas (ChargingValue),
 * - margin analysis: UFAgentsFinalPercentages.pas.
 * Every amount is rounded to cents at the same steps as Delphi (RoundTo(x, -2)).
 */
import { QuoteItem, QuoteItemType, QuoteMarginSetting, QuotePriceType } from '~/types/aries-proxy/quotes';

/** Rounds half away from zero, with a small correction for binary fractions (1.005 → 1.01). */
export const roundTo = (value: number, decimals = 2) => {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const rounded = Math.round(Math.abs(value) * factor * (1 + Number.EPSILON)) / factor;
  return value < 0 ? -rounded : rounded;
};

const round2 = (value: number) => roundTo(value, 2);

/** The numbers of a row that the math needs. */
export interface QuoteRowAmounts {
  type: string;
  quantity: number;
  price: number;
  cost: number;
  /** Minutes per unit. */
  installationTime: number;
  hourPrice: number;
  hourCost: number;
  mounted: boolean;
  /** Discount % on the product price. */
  discount: number;
  /** Discount % on labour. */
  laborDiscount: number;
  /** Row discount %, on product and labour. */
  rowDiscount: number;
}

export interface QuoteRowTotals {
  /** Labour price of one unit, before discounts. */
  unitWorkPrice: number;
  /** Labour cost of one unit. */
  unitWorkCost: number;
  /** Product price of one unit after product and row discount. */
  unitProductNet: number;
  /** Labour price of one unit after labour and row discount. */
  unitWorkNet: number;
  /** Price of one unit shown in the row (product + labour, discounted). */
  unitTotal: number;
  productTotal: number;
  workTotal: number;
  total: number;
  productTotalCost: number;
  workTotalCost: number;
  totalCost: number;
  profit: number;
  /** Labour minutes of the row (0 when not mounted). */
  installationMinutes: number;
  totalWithoutDiscount: number;
  totalDiscount: number;
}

const EMPTY_TOTALS: QuoteRowTotals = {
  unitWorkPrice: 0,
  unitWorkCost: 0,
  unitProductNet: 0,
  unitWorkNet: 0,
  unitTotal: 0,
  productTotal: 0,
  workTotal: 0,
  total: 0,
  productTotalCost: 0,
  workTotalCost: 0,
  totalCost: 0,
  profit: 0,
  installationMinutes: 0,
  totalWithoutDiscount: 0,
  totalDiscount: 0,
};

/** True for rows with amounts: products and notes with amount (plain notes have none). */
export const hasAmounts = (type: string) => type !== QuoteItemType.Note;

const discounted = (value: number, percentage: number) => value - round2((value * percentage) / 100);

export const computeRow = (row: QuoteRowAmounts): QuoteRowTotals => {
  if (!hasAmounts(row.type)) return EMPTY_TOTALS;
  const { quantity, price, cost, mounted } = row;
  const time = mounted ? row.installationTime : 0;

  const unitWorkPrice = mounted ? round2((time / 60) * row.hourPrice) : 0;
  const unitWorkCost = mounted ? round2((time / 60) * row.hourCost) : 0;
  const unitProductNet = discounted(discounted(price, row.discount), row.rowDiscount);
  const unitWorkNet = mounted ? discounted(discounted(unitWorkPrice, row.laborDiscount), row.rowDiscount) : 0;

  const productTotal = round2(unitProductNet * quantity);
  const workTotal = round2(unitWorkNet * quantity);
  const total = round2(productTotal + workTotal);
  const productTotalCost = round2(quantity * cost);
  const workTotalCost = round2(quantity * unitWorkCost);
  const totalCost = round2(productTotalCost + workTotalCost);
  const totalWithoutDiscount = round2(round2(quantity * price) + round2(quantity * unitWorkPrice));

  return {
    unitWorkPrice,
    unitWorkCost,
    unitProductNet,
    unitWorkNet,
    unitTotal: round2(unitProductNet + unitWorkNet),
    productTotal,
    workTotal,
    total,
    productTotalCost,
    workTotalCost,
    totalCost,
    profit: round2(total - totalCost),
    installationMinutes: time * quantity,
    totalWithoutDiscount,
    totalDiscount: round2(totalWithoutDiscount - total),
  };
};

export interface QuoteRowWarnings {
  /** Unit price below unit cost. */
  priceBelowCost: boolean;
  /** Labour hour cost not below the hour price. */
  hourCostNotBelowPrice: boolean;
  /** The row is sold at cost (orange in Delphi). */
  soldAtCost: boolean;
  /** The row is sold below cost (red in Delphi). */
  soldBelowCost: boolean;
  /** Labour is on but the installation time is 0. */
  mountedWithoutTime: boolean;
}

export const getRowWarnings = (row: QuoteRowAmounts, totals: QuoteRowTotals): QuoteRowWarnings => {
  if (!hasAmounts(row.type))
    return {
      priceBelowCost: false,
      hourCostNotBelowPrice: false,
      soldAtCost: false,
      soldBelowCost: false,
      mountedWithoutTime: false,
    };
  const hasTotals = totals.total !== 0 || totals.totalCost !== 0;
  return {
    priceBelowCost: row.price < row.cost,
    hourCostNotBelowPrice: row.mounted && row.hourCost > 0 && row.hourCost >= row.hourPrice,
    soldAtCost: hasTotals && totals.totalCost === totals.total,
    soldBelowCost: totals.totalCost > totals.total,
    mountedWithoutTime: row.mounted && row.installationTime === 0 && row.type === QuoteItemType.Product,
  };
};

export interface QuoteAmountsSummary {
  price: number;
  cost: number;
  profit: number;
}

export interface QuoteLotTotals {
  material: QuoteAmountsSummary;
  labor: QuoteAmountsSummary;
  total: QuoteAmountsSummary;
  /** Labour minutes. */
  installationMinutes: number;
  /** Discount given on the whole lot, from list prices to sold prices. */
  discount: number;
}

const summary = (price: number, cost: number): QuoteAmountsSummary => ({
  price: round2(price),
  cost: round2(cost),
  profit: round2(price - cost),
});

export const computeLotTotals = (rows: QuoteRowAmounts[]): QuoteLotTotals => {
  let materialPrice = 0;
  let materialCost = 0;
  let laborPrice = 0;
  let laborCost = 0;
  let minutes = 0;
  let discount = 0;
  for (const row of rows) {
    const totals = computeRow(row);
    materialPrice += totals.productTotal;
    materialCost += totals.productTotalCost;
    laborPrice += totals.workTotal;
    laborCost += totals.workTotalCost;
    minutes += totals.installationMinutes;
    discount += totals.totalDiscount;
  }
  return {
    material: summary(materialPrice, materialCost),
    labor: summary(laborPrice, laborCost),
    total: summary(materialPrice + laborPrice, materialCost + laborCost),
    installationMinutes: minutes,
    discount: round2(discount),
  };
};

/** Totals of a revision: the sum of its lots. */
export const sumLotTotals = (lots: QuoteLotTotals[]): QuoteLotTotals => {
  const add = (pick: (lot: QuoteLotTotals) => QuoteAmountsSummary) =>
    summary(
      lots.reduce((sum, lot) => sum + pick(lot).price, 0),
      lots.reduce((sum, lot) => sum + pick(lot).cost, 0),
    );
  return {
    material: add((lot) => lot.material),
    labor: add((lot) => lot.labor),
    total: add((lot) => lot.total),
    installationMinutes: lots.reduce((sum, lot) => sum + lot.installationMinutes, 0),
    discount: round2(lots.reduce((sum, lot) => sum + lot.discount, 0)),
  };
};

/** Colour of a profit as in Delphi: red below zero, green above, yellow (warning) at zero. */
export const profitTone = (profit: number): 'error' | 'success' | 'warning' =>
  profit < 0 ? 'error' : profit > 0 ? 'success' : 'warning';

/** Margin % on the sale price, or null without a price. */
export const marginPercentage = (amounts: QuoteAmountsSummary) =>
  amounts.price ? round2((amounts.profit / amounts.price) * 100) : null;

/** Parameters of a margin category, neutral when not configured. */
export const marginSettingOf = (settings: QuoteMarginSetting[], categoryId: number): QuoteMarginSetting =>
  settings.find((setting) => setting.categoryId === categoryId) ?? {
    categoryId,
    fixedCostsPercentage: 0,
    profitPercentage: 0,
    agentsPercentage: 0,
    salePercentage: 0,
    firstFactor: 1,
    secondFactor: 1,
  };

/** 100 − (profit + agents + fixed costs): the share of the price that pays cost. */
export const valueOfMaterialAndLabor = (setting: QuoteMarginSetting) =>
  100 - (setting.profitPercentage + setting.agentsPercentage + setting.fixedCostsPercentage);

/**
 * Price that leaves the setting's profit, agents and fixed costs on top of the cost, rounded up to the given
 * decimals. Delphi adds 1/(decimals·10) instead of one unit of the last decimal, so with 2 decimals it can be a
 * few cents higher than here; with 0 or 1 decimals the result is the same.
 */
export const chargingValue = (setting: QuoteMarginSetting, value: number, decimals = 2) => {
  const share = valueOfMaterialAndLabor(setting);
  if (share <= 0) return round2(value);
  const finalPrice = (value / share) * 100;
  const factor = 10 ** Math.max(0, Math.trunc(decimals));
  // Ceil with the same tolerance as roundTo, so an exact 12.30 stays 12.30.
  return Math.ceil(roundTo(finalPrice * factor, 6)) / factor;
};

export interface QuotePriceContext {
  priceType: number;
  /** Mark-up % (cost re-charge) or decimals (formula), as stored in `perc_ric`. */
  chargePercentage: number;
  materialSetting: QuoteMarginSetting;
}

/** Unit price of a product row from its cost and internal list price, by the lot's price type. */
export const priceByType = (context: QuotePriceContext, cost: number, listPrice: number) => {
  switch (context.priceType) {
    case QuotePriceType.CostMarkUp:
      return round2(cost + (cost / 100) * context.chargePercentage);
    case QuotePriceType.Formula:
      return chargingValue(context.materialSetting, cost, context.chargePercentage);
    default:
      return round2(listPrice);
  }
};

/** Hour price proposed when the price type changes (Delphi SetRdGroupPriceType). */
export const hourPriceByType = (
  priceType: number,
  hourCost: number,
  subscriptionHourPrice: number,
  laborSetting: QuoteMarginSetting,
  decimals: number,
) => (priceType === QuotePriceType.Formula ? chargingValue(laborSetting, hourCost, decimals) : subscriptionHourPrice);

/** Bulk operation on price or quantity of every product and note with amount. */
export type QuoteBulkOperation = 'multiply' | 'add' | 'subtract' | 'divide';

export const applyBulkOperation = (value: number, operation: QuoteBulkOperation, operand: number) => {
  switch (operation) {
    case 'multiply':
      return round2(value * operand);
    case 'add':
      return round2(value + operand);
    case 'subtract':
      return round2(value - operand);
    case 'divide':
      return operand === 0 ? value : round2(value / operand);
  }
};

export interface MarginAnalysisColumn {
  cost: number;
  price: number;
  /** Price that would pay cost, agents, fixed costs and profit. */
  suggestedPrice: number;
  agents: number;
  profit: number;
  fixedCosts: number;
  /** Discount % of the actual price from the suggested one (negative: sold above it). */
  salePercentage: number;
  /** Agents % that the actual price leaves. */
  newAgentsPercentage: number;
  newAgents: number;
  finalCost: number;
  /** Profit that the actual price leaves after agents, cost and fixed costs. */
  finalProfit: number;
}

export const computeMarginColumn = (setting: QuoteMarginSetting, cost: number, price: number): MarginAnalysisColumn => {
  const share = valueOfMaterialAndLabor(setting);
  const constantReloading = share > 0 ? 100 / share : 0;
  const ratio = setting.secondFactor ? setting.firstFactor / setting.secondFactor : 0;
  const suggestedPrice = round2(cost * constantReloading);
  const salePercentage = suggestedPrice ? round2((suggestedPrice - price) / (suggestedPrice / 100)) : 0;

  let newAgentsPercentage: number;
  if (salePercentage >= 0) newAgentsPercentage = setting.agentsPercentage - salePercentage * ratio;
  else
    newAgentsPercentage = price
      ? (((price - suggestedPrice) * ratio + (suggestedPrice * setting.agentsPercentage) / 100) / price) * 100
      : 0;
  newAgentsPercentage = round2(newAgentsPercentage);
  const newAgents = (newAgentsPercentage / 100) * price;

  return {
    cost: round2(cost),
    price: round2(price),
    suggestedPrice,
    agents: round2((suggestedPrice * setting.agentsPercentage) / 100),
    profit: round2((suggestedPrice * setting.profitPercentage) / 100),
    fixedCosts: round2((suggestedPrice * setting.fixedCostsPercentage) / 100),
    salePercentage,
    newAgentsPercentage,
    newAgents: round2(newAgents),
    finalCost: round2((suggestedPrice * share) / 100),
    finalProfit: round2(
      price - newAgents - (suggestedPrice * share) / 100 - (suggestedPrice * setting.fixedCostsPercentage) / 100,
    ),
  };
};

/** Sum of the labour and material columns (the percentages are recomputed on the totals). */
export const sumMarginColumns = (a: MarginAnalysisColumn, b: MarginAnalysisColumn): MarginAnalysisColumn => {
  const suggestedPrice = round2(a.suggestedPrice + b.suggestedPrice);
  const price = round2(a.price + b.price);
  const newAgents = round2(a.newAgents + b.newAgents);
  return {
    cost: round2(a.cost + b.cost),
    price,
    suggestedPrice,
    agents: round2(a.agents + b.agents),
    profit: round2(a.profit + b.profit),
    fixedCosts: round2(a.fixedCosts + b.fixedCosts),
    salePercentage: suggestedPrice ? round2((suggestedPrice - price) / (suggestedPrice / 100)) : 0,
    newAgentsPercentage: price ? round2((newAgents / price) * 100) : 0,
    newAgents,
    finalCost: round2(a.finalCost + b.finalCost),
    finalProfit: round2(a.finalProfit + b.finalProfit),
  };
};

/** "12 h 30 min" from minutes. */
export const formatMinutes = (minutes: number) => {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

/** Amounts of a saved row. */
export const amountsFromItem = (item: QuoteItem): QuoteRowAmounts => ({
  type: (item.type ?? '').trim().toUpperCase() || QuoteItemType.Product,
  quantity: item.quantity ?? 0,
  price: item.price ?? 0,
  cost: item.cost ?? 0,
  installationTime: item.installationTime ?? 0,
  hourPrice: item.hourPrice ?? 0,
  hourCost: item.hourCost ?? 0,
  mounted: item.mounted,
  discount: item.discount ?? 0,
  laborDiscount: item.laborDiscount,
  rowDiscount: item.rowDiscount,
});

/** Totals of saved rows (revision editor, list panel). */
export const computeItemsTotals = (items: QuoteItem[] | undefined) =>
  computeLotTotals((items ?? []).map(amountsFromItem));
