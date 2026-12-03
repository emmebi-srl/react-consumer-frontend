import { describe, expect, it } from 'vitest';
import { apiObjToJsonObj, jsonObjToApiObj } from '.';

describe('obj-mapper', () => {
  it('maps the objects inside arrays to snake case', () => {
    expect(jsonObjToApiObj({ rows: [{ productCode: 'A', vatRate: 22 }], vehicleIds: [1] })).toEqual({
      rows: [{ product_code: 'A', vat_rate: 22 }],
      vehicle_ids: [1],
    });
  });

  it('maps back to camel case', () => {
    expect(apiObjToJsonObj({ rows: [{ product_code: 'A' }] })).toEqual({ rows: [{ productCode: 'A' }] });
  });
});
