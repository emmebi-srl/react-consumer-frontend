import { describe, expect, it } from 'vitest';
import { createAppTheme } from './createAppTheme';

describe('createAppTheme', () => {
  it('keeps the small text readable (16px root)', () => {
    const { typography } = createAppTheme();
    expect(typography.caption.fontSize).toBe('0.75rem'); // 12px
    expect(typography.overline.fontSize).toBe('0.75rem');
    expect(typography.body2.fontSize).toBe('0.8125rem'); // 13px
    expect(typography.fontSize).toBe(12); // base size unchanged: dense screens
  });
});
