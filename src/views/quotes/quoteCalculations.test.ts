import { describe, expect, it } from 'vitest';
import { QuoteMarginSetting, QuotePriceType } from '~/types/aries-proxy/quotes';
import {
  applyBulkOperation,
  chargingValue,
  computeLotTotals,
  computeMarginColumn,
  computeRow,
  formatMinutes,
  getRowWarnings,
  priceByType,
  QuoteRowAmounts,
  roundTo,
  sumMarginColumns,
} from './quoteCalculations';

const row = (overrides: Partial<QuoteRowAmounts> = {}): QuoteRowAmounts => ({
  type: 'A',
  quantity: 2,
  price: 100,
  cost: 60,
  installationTime: 30,
  hourPrice: 40,
  hourCost: 25,
  mounted: true,
  discount: 10,
  laborDiscount: 0,
  rowDiscount: 5,
  ...overrides,
});

const setting = (overrides: Partial<QuoteMarginSetting> = {}): QuoteMarginSetting => ({
  categoryId: 1,
  fixedCostsPercentage: 20,
  profitPercentage: 10,
  agentsPercentage: 10,
  salePercentage: 0,
  firstFactor: 1,
  secondFactor: 1,
  ...overrides,
});

describe('roundTo', () => {
  it('rounds half away from zero, binary fractions included', () => {
    expect(roundTo(1.005)).toBe(1.01);
    expect(roundTo(-1.005)).toBe(-1.01);
    expect(roundTo(2.344)).toBe(2.34);
    expect(roundTo(Number.NaN)).toBe(0);
  });
});

describe('computeRow', () => {
  it('applies product, labour and row discounts like Delphi', () => {
    const totals = computeRow(row());
    expect(totals.unitWorkPrice).toBe(20);
    expect(totals.unitWorkCost).toBe(12.5);
    expect(totals.unitProductNet).toBe(85.5);
    expect(totals.unitWorkNet).toBe(19);
    expect(totals.unitTotal).toBe(104.5);
    expect(totals.productTotal).toBe(171);
    expect(totals.workTotal).toBe(38);
    expect(totals.total).toBe(209);
    expect(totals.productTotalCost).toBe(120);
    expect(totals.workTotalCost).toBe(25);
    expect(totals.totalCost).toBe(145);
    expect(totals.profit).toBe(64);
    expect(totals.installationMinutes).toBe(60);
    expect(totals.totalWithoutDiscount).toBe(240);
    expect(totals.totalDiscount).toBe(31);
  });

  it('has no labour when the row is not mounted', () => {
    const totals = computeRow(row({ mounted: false }));
    expect(totals.workTotal).toBe(0);
    expect(totals.workTotalCost).toBe(0);
    expect(totals.installationMinutes).toBe(0);
    expect(totals.total).toBe(171);
  });

  it('has no amounts on plain notes', () => {
    expect(computeRow(row({ type: 'N' })).total).toBe(0);
  });
});

describe('getRowWarnings', () => {
  it('flags rows sold below cost and labour without time', () => {
    const amounts = row({ price: 10, cost: 60, installationTime: 0 });
    const warnings = getRowWarnings(amounts, computeRow(amounts));
    expect(warnings.priceBelowCost).toBe(true);
    expect(warnings.soldBelowCost).toBe(true);
    expect(warnings.mountedWithoutTime).toBe(true);
    expect(warnings.hourCostNotBelowPrice).toBe(false);
  });

  it('flags rows sold at cost', () => {
    const amounts = row({ price: 60, discount: 0, rowDiscount: 0, mounted: false });
    expect(getRowWarnings(amounts, computeRow(amounts)).soldAtCost).toBe(true);
  });
});

describe('computeLotTotals', () => {
  it('splits material and labour', () => {
    const totals = computeLotTotals([row(), row({ type: 'N' }), row({ mounted: false, quantity: 1 })]);
    expect(totals.material).toEqual({ price: 256.5, cost: 180, profit: 76.5 });
    expect(totals.labor).toEqual({ price: 38, cost: 25, profit: 13 });
    expect(totals.total).toEqual({ price: 294.5, cost: 205, profit: 89.5 });
    expect(totals.installationMinutes).toBe(60);
  });
});

describe('chargingValue', () => {
  it('re-charges the cost and rounds up to the decimals', () => {
    expect(chargingValue(setting(), 60)).toBe(100);
    expect(chargingValue(setting(), 10, 2)).toBe(16.67);
    expect(chargingValue(setting(), 10, 0)).toBe(17);
    expect(chargingValue(setting(), 61.11, 2)).toBe(101.85);
  });
});

describe('priceByType', () => {
  const context = { chargePercentage: 25, materialSetting: setting() };
  it('uses the list price, the mark-up or the formula', () => {
    expect(priceByType({ ...context, priceType: QuotePriceType.PriceList }, 60, 99.9)).toBe(99.9);
    expect(priceByType({ ...context, priceType: QuotePriceType.CostMarkUp }, 60, 99.9)).toBe(75);
    expect(priceByType({ ...context, priceType: QuotePriceType.Formula, chargePercentage: 2 }, 60, 99.9)).toBe(100);
  });
});

describe('applyBulkOperation', () => {
  it('computes and ignores divisions by zero', () => {
    expect(applyBulkOperation(10, 'multiply', 1.1)).toBe(11);
    expect(applyBulkOperation(10, 'add', 2.5)).toBe(12.5);
    expect(applyBulkOperation(10, 'subtract', 2.5)).toBe(7.5);
    expect(applyBulkOperation(10, 'divide', 4)).toBe(2.5);
    expect(applyBulkOperation(10, 'divide', 0)).toBe(10);
  });
});

describe('computeMarginColumn', () => {
  it('lowers the agents share when the price is below the suggested one', () => {
    const column = computeMarginColumn(setting(), 60, 90);
    expect(column.suggestedPrice).toBe(100);
    expect(column.agents).toBe(10);
    expect(column.profit).toBe(10);
    expect(column.fixedCosts).toBe(20);
    expect(column.salePercentage).toBe(10);
    expect(column.newAgentsPercentage).toBe(0);
    expect(column.finalCost).toBe(60);
    expect(column.finalProfit).toBe(10);
  });

  it('raises the agents share when the price is above the suggested one', () => {
    const column = computeMarginColumn(setting(), 60, 120);
    expect(column.salePercentage).toBe(-20);
    expect(column.newAgentsPercentage).toBe(25);
    expect(column.newAgents).toBe(30);
    expect(column.finalProfit).toBe(10);
  });

  it('sums labour and material', () => {
    const total = sumMarginColumns(computeMarginColumn(setting(), 60, 90), computeMarginColumn(setting(), 60, 120));
    expect(total.price).toBe(210);
    expect(total.suggestedPrice).toBe(200);
    expect(total.finalProfit).toBe(20);
  });
});

describe('formatMinutes', () => {
  it('formats hours and minutes', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(150)).toBe('2 h 30 min');
  });
});
