import { describe, expect, it } from 'vitest';
import { formatAssistantChartTick, formatAssistantChartValue, parseAssistantChart } from './assistantChartSpec';

describe('parseAssistantChart', () => {
  it('reads a valid chart with defaults', () => {
    const chart = parseAssistantChart(
      JSON.stringify({ type: 'bar', labels: ['2024', 2025], series: [{ name: 'Fatturato', values: [10, null] }] }),
    );

    expect(chart).toEqual({
      type: 'bar',
      labels: ['2024', '2025'],
      series: [{ name: 'Fatturato', values: [10, null] }],
      unit: 'number',
      stacked: false,
    });
  });

  it('refuses incomplete JSON, unknown types and series of the wrong length', () => {
    expect(parseAssistantChart('{"type":"bar","labels":["a"')).toBeNull();
    expect(
      parseAssistantChart(JSON.stringify({ type: 'radar', labels: ['a'], series: [{ name: 'x', values: [1] }] })),
    ).toBeNull();
    expect(
      parseAssistantChart(JSON.stringify({ type: 'line', labels: ['a', 'b'], series: [{ name: 'x', values: [1] }] })),
    ).toBeNull();
    expect(
      parseAssistantChart(
        JSON.stringify({
          type: 'pie',
          labels: ['a'],
          series: [
            { name: 'x', values: [1] },
            { name: 'y', values: [2] },
          ],
        }),
      ),
    ).toBeNull();
  });

  it('folds the smallest pie slices into "Altri"', () => {
    const labels = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    const chart = parseAssistantChart(
      JSON.stringify({ type: 'pie', labels, series: [{ name: 'x', values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }] }),
    );

    expect(chart?.labels).toEqual(['j', 'i', 'h', 'g', 'f', 'e', 'd', 'Altri']);
    expect(chart?.series[0]?.values).toEqual([10, 9, 8, 7, 6, 5, 4, 6]);
  });
});

describe('formatAssistantChartValue', () => {
  it('formats by unit', () => {
    expect(formatAssistantChartValue(1234.5, 'eur')).toBe('1234,50 €');
    expect(formatAssistantChartValue(12.5, 'percent')).toBe('12,5%');
    expect(formatAssistantChartValue(30, 'days')).toBe('30 gg');
    expect(formatAssistantChartValue(null, 'eur')).toBe('–');
    expect(formatAssistantChartTick(56673, 'eur')).toBe('56.673 €');
    expect(formatAssistantChartTick(1234567, 'eur')).toBe('1,2 Mln €');
  });
});
