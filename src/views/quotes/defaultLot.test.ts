import { describe, expect, it } from 'vitest';
import { QuoteDefaultLot, QuoteProductInfo } from '~/types/aries-proxy/quotes';
import { buildLotFromDefault, composeSubject, computeAbsorption, defaultLotProductCodes } from './defaultLot';
import { LotHeader } from './lot-edit/lotEditorState';

const header: LotHeader = {
  lotName: '',
  optional: false,
  system: null,
  subscriptionId: 3,
  discount: '5',
  hourPrice: '40',
  hourCost: '25',
  vatRate: '22',
  priceType: 1,
  chargePercentage: '50',
  note: '',
  exclusionIds: [1],
};

const info: QuoteProductInfo = {
  productCode: 'ART1',
  description: 'Sensore',
  quantity: 1,
  installationTime: 10,
  internalPrice: 30,
  internalCost: 20,
  standbyAbsorption: 10,
  activeAbsorption: 25,
};

const lot: QuoteDefaultLot = {
  id: 7,
  name: 'Antifurto base',
  locked: false,
  rowCount: 4,
  exclusionIds: [],
  items: [
    { type: 'A', articleId: 'ART1', quantity: 3, price: 1, cost: 1, installationTime: 15, mounted: true },
    { type: 'A', articleId: 'GONE', quantity: 1, price: 12, cost: 8, mounted: false },
    { type: 'AL', quantity: 1, price: 99, cost: 50, mounted: true },
    { type: 'N', mounted: false },
  ],
};

const materialSetting = {
  categoryId: 1,
  fixedCostsPercentage: 0,
  profitPercentage: 0,
  agentsPercentage: 0,
  salePercentage: 0,
  firstFactor: 1,
  secondFactor: 1,
};

describe('buildLotFromDefault', () => {
  const build = (source = lot) =>
    buildLotFromDefault(source, { header, infos: new Map([['ART1', info]]), materialSetting });

  it('reprices products from the current cost with the price type of the lot', () => {
    const [row] = build().rows;
    expect(row).toMatchObject({ cost: '20', price: '30', quantity: '3', installationTime: '15', mounted: true });
    expect(row).toMatchObject({ hourPrice: '40', hourCost: '25', rowDiscount: '5', description: 'Sensore' });
  });

  it('keeps the saved amounts of missing products and notes with amount', () => {
    const { rows } = build();
    expect(rows[1]).toMatchObject({ price: '12', cost: '8', rowDiscount: '5' });
    expect(rows[2]).toMatchObject({ type: 'AL', price: '99', cost: '50', hourPrice: '40' });
    expect(rows[3]).toMatchObject({ type: 'N', rowDiscount: '0' });
  });

  it('takes the name, and its exclusions only when it has some', () => {
    expect(build().header).toMatchObject({ lotName: 'Antifurto base', exclusionIds: [1], subscriptionId: 3 });
    expect(build({ ...lot, exclusionIds: [4, 5] }).header.exclusionIds).toEqual([4, 5]);
  });

  it('lists the product codes to read', () => {
    expect(defaultLotProductCodes(lot)).toEqual(['ART1', 'GONE']);
    expect(defaultLotProductCodes(null)).toEqual([]);
  });
});

describe('composeSubject', () => {
  it('joins the systems like Delphi', () => {
    expect(composeSubject('NUOVO IMPIANTO', ['ANTIFURTO'])).toBe('NUOVO IMPIANTO ANTIFURTO');
    expect(composeSubject('NUOVO IMPIANTO', ['ANTIFURTO', 'TVCC', 'INCENDIO'])).toBe(
      'NUOVO IMPIANTO ANTIFURTO, TVCC E INCENDIO',
    );
  });

  it('replaces the placeholder of the type', () => {
    expect(composeSubject('AMPLIAMENTO %I ESISTENTE', ['TVCC'])).toBe('AMPLIAMENTO TVCC ESISTENTE');
    expect(composeSubject(null, [])).toBe('');
  });
});

describe('computeAbsorption', () => {
  it('multiplies by the quantity and skips unknown products', () => {
    const rows = [
      { type: 'A', articleId: 'ART1', quantity: '2,5' },
      { type: 'A', articleId: 'GONE', quantity: '1' },
      { type: 'N', articleId: '', quantity: '0' },
    ];
    expect(computeAbsorption(rows, new Map([['ART1', info]]))).toEqual({ standby: 25, active: 62.5 });
  });
});
